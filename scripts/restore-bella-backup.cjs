const { createHash } = require('node:crypto');
const { execFile } = require('node:child_process');
const { constants } = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { promisify } = require('node:util');
const { createClient } = require('@libsql/client');

const countedTables = ['businesses', 'users', 'items', 'variants', 'sales', 'invoices', 'journals'];
const runFile = promisify(execFile);

async function checksum(filePath) {
  const hash = createHash('sha256');
  const handle = await fs.open(filePath, 'r');
  try {
    for await (const chunk of handle.createReadStream({ autoClose: false })) {
      hash.update(chunk);
    }
    return hash.digest('hex');
  } finally {
    await handle.close();
  }
}

async function requireAbsent(filePath) {
  try {
    await fs.lstat(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw new Error('Restore destination or a SQLite sidecar already exists.');
}

async function verifySnapshot(filePath, manifest) {
  if ((await fs.stat(filePath)).size !== manifest.sizeBytes || await checksum(filePath) !== manifest.sha256) {
    throw new Error('Backup size or checksum differs from its manifest.');
  }

  const client = createClient({ url: pathToFileURL(filePath).href, concurrency: 1, intMode: 'bigint' });
  try {
    await client.execute('PRAGMA query_only = ON');
    const integrity = await client.execute('PRAGMA integrity_check');
    if (integrity.rows.length !== 1 || integrity.rows[0][0] !== 'ok') {
      throw new Error('Backup failed SQLite integrity verification.');
    }

    const foreignKeys = await client.execute('PRAGMA foreign_key_check');
    if (foreignKeys.rows.length !== 0) throw new Error('Backup contains invalid foreign keys.');

    for (const table of countedTables) {
      const count = await client.execute(`SELECT COUNT(*) FROM ${table}`);
      if (count.rows[0][0] !== BigInt(manifest.counts[table])) {
        throw new Error(`Backup row count differs from its manifest for ${table}.`);
      }
    }

    const badJournal = await client.execute(`
      SELECT 1
      FROM journals AS journal
      LEFT JOIN journal_lines AS line ON line.journal_id = journal.id
      GROUP BY journal.id
      HAVING journal.total_debit_paise <> journal.total_credit_paise
         OR COALESCE(SUM(line.debit_paise), 0) <> journal.total_debit_paise
         OR COALESCE(SUM(line.credit_paise), 0) <> journal.total_credit_paise
         OR MAX(CASE WHEN line.business_id <> journal.business_id THEN 1 ELSE 0 END) = 1
      LIMIT 1
    `);
    if (badJournal.rows.length !== 0) throw new Error('Backup contains an unbalanced or incorrectly scoped journal.');
  } finally {
    client.close();
  }

  if (await checksum(filePath) !== manifest.sha256) throw new Error('Validation changed the backup copy.');
}

async function restoreBackup(sourceFile, destinationFile) {
  const source = path.resolve(sourceFile);
  const destinationInput = path.resolve(destinationFile);
  const destinationDir = await fs.realpath(path.dirname(destinationInput));
  const destination = path.join(destinationDir, path.basename(destinationInput));
  const protectedPaths = ['data/bella_os.db', 'data/bella_os_demo.db'];
  if (process.env.BELLA_OS_DB_PATH) protectedPaths.push(process.env.BELLA_OS_DB_PATH);
  for (const protectedPath of protectedPaths) {
    const runtime = path.resolve(protectedPath);
    const runtimeDir = await fs.realpath(path.dirname(runtime)).catch((error) => {
      if (error.code === 'ENOENT') return path.dirname(runtime);
      throw error;
    });
    if (path.relative(path.join(runtimeDir, path.basename(runtime)), destination) === '') {
      throw new Error('Choose a destination outside the active BELLA database path.');
    }
  }

  const suffixes = ['', '-journal', '-wal', '-shm'];
  for (const suffix of suffixes) await requireAbsent(destination + suffix);
  if (!(await fs.stat(source)).isFile()) throw new Error('Source must be a backup file.');

  const manifest = JSON.parse(await fs.readFile(`${source}.manifest.json`, 'utf8'));
  if (manifest?.fileName !== path.basename(source) ||
      !Number.isSafeInteger(manifest.sizeBytes) || manifest.sizeBytes <= 0 ||
      typeof manifest.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(manifest.sha256) ||
      !countedTables.every((table) => Number.isSafeInteger(manifest.counts?.[table]) && manifest.counts[table] >= 0)) {
    throw new Error('Backup manifest is invalid.');
  }

  const staging = await fs.mkdtemp(path.join(destinationDir, '.bella-restore-'));
  const candidate = path.join(staging, 'candidate.db');
  let restoreError;
  try {
    await fs.copyFile(source, candidate, constants.COPYFILE_EXCL);
    await fs.chmod(candidate, 0o600);
    // The verifier exits before publishing, releasing native SQLite handles on Windows.
    try {
      await runFile(process.execPath, [__filename, '--verify-staging', candidate, JSON.stringify(manifest)], {
        windowsHide: true,
      });
    } catch (error) {
      throw new Error(error.stderr?.trim() || error.message);
    }
    // A hard link publishes the verified copy atomically and fails if the target exists.
    await fs.link(candidate, destination);
  } catch (error) {
    restoreError = error;
    throw error;
  } finally {
    try {
      for (const suffix of suffixes) await fs.rm(candidate + suffix, { force: true });
      await fs.rmdir(staging);
    } catch (error) {
      if (!restoreError) throw error;
      restoreError.message += ` Staging cleanup failed: ${error.message}`;
    }
  }

  return { destination, sha256: manifest.sha256, counts: manifest.counts };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 3 && args[0] === '--verify-staging') {
    // The worker verifies an isolated snapshot passed by the restore process.
    Promise.resolve().then(() => verifySnapshot(args[1], JSON.parse(args[2]))).catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
  } else if (args.length !== 2) {
    console.error('Usage: node scripts/restore-bella-backup.cjs <backup.db> <isolated-target.db>');
    process.exitCode = 1;
  } else {
    restoreBackup(...args).then(
      (result) => console.log(JSON.stringify(result, null, 2)),
      (error) => {
        console.error(`Restore failed: ${error.message}`);
        process.exitCode = 1;
      }
    );
  }
}

module.exports = { restoreBackup };
