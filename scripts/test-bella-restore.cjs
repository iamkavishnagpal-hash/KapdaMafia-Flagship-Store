const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { pathToFileURL } = require('node:url');
const { createClient } = require('@libsql/client');
const { restoreBackup } = require('./restore-bella-backup.cjs');

test('offline backup restore verifies content and never clobbers a database', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bella-restore-test-'));
  t.after(async () => {
    const resolvedDir = path.resolve(dir);
    assert.equal(path.dirname(resolvedDir), path.resolve(os.tmpdir()));
    assert.match(path.basename(resolvedDir), /^bella-restore-test-/);
    await fs.rm(resolvedDir, { recursive: true, force: true });
  });

  const source = path.join(dir, 'fixture.db');
  const destination = path.join(dir, 'restored copy.db');
  const client = createClient({ url: pathToFileURL(source).href, concurrency: 1 });
  const counts = { businesses: 1, users: 0, items: 0, variants: 0, sales: 0, invoices: 0, journals: 1 };
  try {
    for (const table of Object.keys(counts).filter((name) => name !== 'journals')) {
      await client.execute(`CREATE TABLE ${table} (id TEXT PRIMARY KEY)`);
    }
    await client.execute("INSERT INTO businesses VALUES ('fixture-business')");
    await client.execute(`CREATE TABLE journals (
      id TEXT PRIMARY KEY, business_id TEXT REFERENCES businesses(id),
      total_debit_paise INTEGER, total_credit_paise INTEGER
    )`);
    await client.execute(`CREATE TABLE journal_lines (
      journal_id TEXT REFERENCES journals(id), business_id TEXT REFERENCES businesses(id),
      debit_paise INTEGER, credit_paise INTEGER
    )`);
    await client.execute("INSERT INTO journals VALUES ('fixture-journal', 'fixture-business', 12345, 12345)");
    await client.execute(`INSERT INTO journal_lines VALUES
      ('fixture-journal', 'fixture-business', 12345, 0),
      ('fixture-journal', 'fixture-business', 0, 12345)`);
  } finally {
    client.close();
  }

  const manifestFile = `${source}.manifest.json`;
  const originalBytes = await fs.readFile(source);
  const manifest = {
    fileName: path.basename(source),
    filePath: 'a prior location may differ',
    sizeBytes: originalBytes.length,
    sha256: createHash('sha256').update(originalBytes).digest('hex'),
    counts,
  };
  await fs.writeFile(manifestFile, JSON.stringify(manifest));

  const results = await Promise.allSettled([
    restoreBackup(source, destination),
    restoreBackup(source, destination),
  ]);
  assert.equal(
    results.filter((result) => result.status === 'fulfilled').length,
    1,
    results.filter((result) => result.status === 'rejected').map((result) => result.reason.stack).join('\n'),
  );
  assert.deepEqual(await fs.readFile(destination), originalBytes);
  await assert.rejects(restoreBackup(source, destination), /already exists/);
  await assert.rejects(restoreBackup(source, source), /already exists/);
  assert.deepEqual(await fs.readFile(source), originalBytes);

  const runtimePath = path.join(dir, 'in-use.db');
  const priorRuntime = process.env.BELLA_OS_DB_PATH;
  process.env.BELLA_OS_DB_PATH = runtimePath;
  try {
    await assert.rejects(restoreBackup(source, runtimePath), /active BELLA database path/);
  } finally {
    if (priorRuntime === undefined) delete process.env.BELLA_OS_DB_PATH;
    else process.env.BELLA_OS_DB_PATH = priorRuntime;
  }

  const rejected = path.join(dir, 'rejected.db');
  await fs.writeFile(`${rejected}-wal`, 'sidecar placeholder');
  await assert.rejects(restoreBackup(source, rejected), /sidecar already exists/);
  await fs.rm(`${rejected}-wal`);

  await fs.writeFile(manifestFile, JSON.stringify({ ...manifest, sha256: '0'.repeat(64) }));
  await assert.rejects(restoreBackup(source, rejected), /checksum/);
  await fs.writeFile(manifestFile, JSON.stringify({ ...manifest, counts: { ...counts, items: 1 } }));
  await assert.rejects(restoreBackup(source, rejected), /row count/);

  const invalidClient = createClient({ url: pathToFileURL(source).href });
  try {
    await invalidClient.execute('UPDATE journal_lines SET credit_paise = 1 WHERE credit_paise > 0');
  } finally {
    invalidClient.close();
  }
  const invalidBytes = await fs.readFile(source);
  await fs.writeFile(manifestFile, JSON.stringify({
    ...manifest,
    sizeBytes: invalidBytes.length,
    sha256: createHash('sha256').update(invalidBytes).digest('hex'),
  }));
  await assert.rejects(restoreBackup(source, rejected), /journal/);
  await assert.rejects(fs.lstat(rejected), { code: 'ENOENT' });
});
