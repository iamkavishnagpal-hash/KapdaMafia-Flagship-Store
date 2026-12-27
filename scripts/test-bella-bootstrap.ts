import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { verifyPassword } from '../src/lib/bella-os/auth';
import { ensureBellaSchema, resetBellaDbConnection } from '../src/lib/bella-os/db';
import { DEFAULT_ACCOUNTS } from '../src/lib/bella-os/seed';

const testDirectory = mkdtempSync(path.join(tmpdir(), 'bella-bootstrap-test-'));
process.env.BELLA_OS_DB_PATH = path.join(testDirectory, 'workspace.db');
const password = randomBytes(24).toString('hex');

function runCli() {
  const env = { ...process.env };
  delete env.BELLA_OS_BOOTSTRAP_PASSWORD;
  return spawnSync(process.execPath, [
    'scripts/run-bella-ts.cjs', 'scripts/bootstrap-bella-os.ts',
    '--owner-email', 'OWNER@example.test', '--owner-name', 'Fixture Owner',
    '--business-name', 'Fixture Retail', '--location-name', 'Fixture Counter',
    '--city', 'Faridabad', '--state-code', '06',
  ], { input: `${password}\r\n`, encoding: 'utf8', env, timeout: 45_000 });
}

async function test() {
  const db = await ensureBellaSchema();
  const count = async (table: string) => Number((await db.execute(`SELECT COUNT(*) AS count FROM ${table}`)).rows[0].count);

  // Fail late in the transaction and check that no partial workspace survives.
  await db.execute(`CREATE TRIGGER fail_test_accounts BEFORE INSERT ON accounts BEGIN SELECT RAISE(ABORT, 'test'); END`);
  const failed = runCli();
  assert.ifError(failed.error);
  assert.equal(failed.status, 1);
  assert.equal(await count('users'), 0);
  assert.equal(await count('businesses'), 0);
  assert.equal(await count('locations'), 0);
  assert.equal(await count('memberships'), 0);
  await db.execute('DROP TRIGGER fail_test_accounts');

  const created = runCli();
  assert.ifError(created.error);
  assert.equal(created.status, 0, created.stderr);
  assert.doesNotMatch(created.stdout, new RegExp(password));
  assert.doesNotMatch(created.stderr, new RegExp(password));
  const { rows } = await db.execute(`SELECT u.email, u.password_hash, b.is_demo, m.role, l.is_default
    FROM users u JOIN memberships m ON m.user_id = u.id JOIN businesses b ON b.id = m.business_id
    JOIN locations l ON l.id = m.default_location_id AND l.business_id = b.id`);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].email, 'owner@example.test');
  assert.equal(rows[0].is_demo, 0);
  assert.equal(rows[0].role, 'owner');
  assert.equal(rows[0].is_default, 1);
  assert.equal(verifyPassword(password, String(rows[0].password_hash)), true);
  assert.equal(await count('accounts'), DEFAULT_ACCOUNTS.length);
  assert.equal(await count('items'), 0);
  assert.equal(await count('stock_movements'), 0);
  assert.equal(await count('journal_lines'), 0);
  assert.equal(await count('audit_events'), 1);

  const repeated = runCli();
  assert.ifError(repeated.error);
  assert.equal(repeated.status, 1);
  assert.match(repeated.stderr, /already contains users or businesses/);
  assert.equal(await count('users'), 1);
  assert.equal(await count('businesses'), 1);
  assert.equal(await count('audit_events'), 1);
  console.log('PASS: first-owner bootstrap rollback, empty workspace, password verification, and repeat protection');
}

test().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  resetBellaDbConnection();
  try {
    rmSync(testDirectory, { recursive: true, force: true, maxRetries: 3 });
  } catch (error) {
    if (process.platform !== 'win32' || !['EPERM', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '')) {
      throw error;
    }
    console.warn('Windows retained the temporary synthetic test directory.');
  }
});
