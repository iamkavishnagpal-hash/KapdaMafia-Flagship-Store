import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { mock } from 'node:test';
import { NextRequest } from 'next/server';
import { createSession, SESSION_COOKIE_NAME } from '../src/lib/bella-os/auth';
import { bootstrapFirstOwner } from '../src/lib/bella-os/bootstrap';
import { ensureBellaSchema, resetBellaDbConnection } from '../src/lib/bella-os/db';
import { DEFAULT_ACCOUNTS } from '../src/lib/bella-os/seed';

function loadRoute(): typeof import('../src/app/api/business/v1/businesses/route') {
  // The standalone test runner uses Node's resolver, outside Next's alias mapping.
  const moduleLoader = require('node:module');
  const resolveFilename = moduleLoader._resolveFilename;
  moduleLoader._resolveFilename = function (request: string, ...args: unknown[]) {
    const resolvedRequest = request.startsWith('@/') ? path.resolve(__dirname, '../src', request.slice(2)) : request;
    return resolveFilename.call(this, resolvedRequest, ...args);
  };
  try {
    return require('../src/app/api/business/v1/businesses/route');
  } finally {
    moduleLoader._resolveFilename = resolveFilename;
  }
}

function request() {
  return new NextRequest('http://localhost/api/business/v1/businesses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Fixture Coffee Counter', industryPack: 'coffee_qsr', city: 'Faridabad', stateCode: '06' }),
  });
}

const testDirectory = mkdtempSync(path.join(tmpdir(), 'bella-business-test-'));
process.env.BELLA_OS_DB_PATH = path.join(testDirectory, 'workspace.db');

async function test() {
  const { POST } = loadRoute();
  const db = await ensureBellaSchema();
  const first = await bootstrapFirstOwner({
    ownerEmail: 'owner@example.test',
    ownerName: 'Fixture Owner',
    password: randomBytes(24).toString('hex'),
    businessName: 'Fixture Retail',
    locationName: 'Fixture Retail Counter',
    city: 'Faridabad',
    stateCode: '06',
  });
  const { token } = await createSession(first.ownerId, first.businessId, first.locationId);
  let signedIn = false;
  mock.method(require('next/headers'), 'cookies', async () => ({
    get: (name: string) => signedIn && name === SESSION_COOKIE_NAME ? { value: token } : undefined,
  }));

  async function counts() {
    const { rows } = await db.execute(`SELECT
      (SELECT COUNT(*) FROM businesses) AS businesses,
      (SELECT COUNT(*) FROM locations) AS locations,
      (SELECT COUNT(*) FROM memberships) AS memberships,
      (SELECT COUNT(*) FROM accounts) AS accounts,
      (SELECT COUNT(*) FROM audit_events) AS audit_events`);
    return rows[0];
  }

  const baseline = await counts();
  assert.equal((await POST(request())).status, 401);
  assert.deepEqual(await counts(), baseline);
  signedIn = true;

  await db.execute(`CREATE TRIGGER fail_test_business_audit BEFORE INSERT ON audit_events
    WHEN NEW.action = 'business.created' BEGIN SELECT RAISE(ABORT, 'synthetic late business audit failure'); END`);
  const errorLog = mock.method(console, 'error', () => {});
  let failed: Response;
  try {
    failed = await POST(request());
  } finally {
    errorLog.mock.restore();
  }
  assert.equal(failed.status, 500);
  assert.equal((await failed.json()).code, 'INTERNAL_ERROR');
  assert.equal(errorLog.mock.callCount(), 1);
  assert.match(String(errorLog.mock.calls[0].arguments[1]), /synthetic late business audit failure/);
  assert.deepEqual(await counts(), baseline);
  await db.execute('DROP TRIGGER fail_test_business_audit');

  const created = await POST(request());
  assert.equal(created.status, 201);
  const { businessId, locationId, slug } = await created.json();
  assert.match(slug, /^fixture-coffee-counter-/);
  const { rows } = await db.execute({
    sql: `SELECT b.name, b.slug, b.industry_pack, b.is_demo, l.id AS location_id, l.is_default, m.role,
          (SELECT COUNT(*) FROM accounts a WHERE a.business_id = b.id) AS account_count,
          (SELECT COUNT(*) FROM audit_events ae WHERE ae.business_id = b.id AND ae.actor_user_id = m.user_id
           AND ae.action = 'business.created' AND ae.target_id = b.id) AS audit_count
          FROM businesses b JOIN memberships m ON m.business_id = b.id
          JOIN locations l ON l.id = m.default_location_id AND l.business_id = b.id
          WHERE b.id = ? AND m.user_id = ?`,
    args: [businessId, first.ownerId],
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'Fixture Coffee Counter');
  assert.equal(rows[0].slug, slug);
  assert.equal(rows[0].industry_pack, 'coffee_qsr');
  assert.equal(rows[0].is_demo, 0);
  assert.equal(rows[0].location_id, locationId);
  assert.equal(rows[0].is_default, 1);
  assert.equal(rows[0].role, 'owner');
  assert.equal(rows[0].account_count, DEFAULT_ACCOUNTS.length);
  assert.equal(rows[0].audit_count, 1);
  console.log('PASS: business route rejects anonymous requests, rolls back a late write failure, and commits a complete workspace');
}

test().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  mock.restoreAll();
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
