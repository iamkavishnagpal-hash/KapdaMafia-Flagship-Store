const assert = require('node:assert/strict');

const base = process.env.BELLA_TEST_BASE || 'http://127.0.0.1:3107';

async function request(path, { method = 'GET', cookie = '', body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  return { status: response.status, json, cookie: response.headers.get('set-cookie')?.split(';')[0] || '' };
}

async function login(email, password) {
  const response = await request('/api/admin/auth', { method: 'POST', body: { email, password } });
  assert.equal(response.status, 200, `login failed: ${email}: ${JSON.stringify(response.json)}`);
  return response.cookie;
}

async function main() {
  const owner = await login('owner@kapdamafia.in', process.env.BELLA_TEST_OWNER_PASSWORD || 'SyntheticOwnerPass123!');
  // A seeded cashier with a known default cannot sign in in production mode.
  const cashierUser = await request('/api/admin/team', { method: 'POST', cookie: owner, body: {
    name: 'Synthetic cashier', email: `cashier-${Date.now()}@example.invalid`, role: 'cashier', password: 'SyntheticCashierPass123!',
  } });
  assert.equal(cashierUser.status, 201, JSON.stringify(cashierUser.json));
  const cashier = await login(cashierUser.json.user.email, 'SyntheticCashierPass123!');
  const cashierData = await request('/api/admin/bootstrap', { cookie: cashier });
  assert.equal(cashierData.status, 200);
  assert.equal(cashierData.json.permissions.includes('site.publish'), false);
  assert.deepEqual(cashierData.json.users, []);
  assert.equal((await request('/api/admin/site', { cookie: cashier })).status, 403);
  assert.equal((await request('/api/admin/settings', { method: 'POST', cookie: cashier, body: { businessProfile: { trade_name: 'Forbidden' } } })).status, 403);
  const email = `editor-${Date.now()}@example.invalid`;
  const staff = await request('/api/admin/team', { method: 'POST', cookie: owner, body: { name: 'Synthetic editor', email, role: 'website_editor', password: 'SyntheticPass123!' } });
  assert.equal(staff.status, 201, JSON.stringify(staff.json));
  const editor = await login(email, 'SyntheticPass123!');
  const before = await request('/api/admin/site', { cookie: editor });
  assert.equal(before.status, 200);
  const original = before.json.site.published.clothing_headline;
  const firstText = `BELLA test first ${Date.now()}`;
  const first = await request('/api/admin/site', { method: 'PUT', cookie: editor, body: { version: before.json.site.version, draft: { clothing_headline: firstText } } });
  assert.equal(first.status, 200, JSON.stringify(first.json));
  const stale = await request('/api/admin/site', { method: 'PUT', cookie: editor, body: { version: before.json.site.version, draft: { clothing_headline: 'stale' } } });
  assert.equal(stale.status, 409);
  assert.equal((await request('/api/admin/site', { method: 'POST', cookie: editor, body: { action: 'publish', version: first.json.site.version } })).status, 403);
  const publishedBefore = await request('/api/storefront/catalog?world=clothing', {});
  assert.equal(publishedBefore.json.cms.clothing_headline, original);
  const publishedOne = await request('/api/admin/site', { method: 'POST', cookie: owner, body: { action: 'publish', version: first.json.site.version } });
  assert.equal(publishedOne.status, 200, JSON.stringify(publishedOne.json));
  assert.equal((await request('/api/storefront/catalog?world=clothing')).json.cms.clothing_headline, firstText);
  const second = await request('/api/admin/site', { method: 'PUT', cookie: editor, body: { version: publishedOne.json.site.version, draft: { clothing_headline: 'BELLA test second' } } });
  assert.equal(second.status, 200);
  const publishedTwo = await request('/api/admin/site', { method: 'POST', cookie: owner, body: { action: 'publish', version: second.json.site.version } });
  assert.equal(publishedTwo.status, 200);
  const revisionId = publishedOne.json.site.history.at(-1).id;
  const restored = await request('/api/admin/site', { method: 'POST', cookie: owner, body: { action: 'rollback', revisionId, version: publishedTwo.json.site.version } });
  assert.equal(restored.status, 200);
  assert.equal((await request('/api/storefront/catalog?world=clothing')).json.cms.clothing_headline, firstText);
  const cleanup = await request('/api/admin/site', { method: 'PUT', cookie: owner, body: { version: restored.json.site.version, draft: { clothing_headline: original } } });
  assert.equal(cleanup.status, 200);
  const cleaned = await request('/api/admin/site', { method: 'POST', cookie: owner, body: { action: 'publish', version: cleanup.json.site.version } });
  assert.equal(cleaned.status, 200);
  assert.equal((await request('/api/storefront/catalog?world=clothing')).json.cms.clothing_headline, original);
  const importResult = await request('/api/admin/products/bulk', { method: 'POST', cookie: owner, body: {
    products: [{ name: `Synthetic import ${Date.now()}`, world: 'clothing', price: 100, stock: { M: 99 }, status: 'published' }],
  } });
  assert.equal(importResult.status, 200, JSON.stringify(importResult.json));
  assert.equal(importResult.json.products[0].status, 'draft');
  assert.deepEqual(importResult.json.products[0].stock, {});
  assert.equal((await request('/api/admin/products?id=' + encodeURIComponent(importResult.json.products[0].id), { method: 'DELETE', cookie: owner })).status, 200);
  const afterArchive = await request('/api/admin/bootstrap', { cookie: owner });
  assert.equal(afterArchive.json.products.find((product) => product.id === importResult.json.products[0].id).status, 'archived');
  const disabled = await request('/api/admin/team', { method: 'PATCH', cookie: owner, body: { id: staff.json.user.id, active: false } });
  assert.equal(disabled.status, 200);
  assert.equal((await request('/api/admin/site', { cookie: editor })).status, 401);
  console.log('PASS: role filtering, owner-only publishing, draft isolation, version conflict, rollback, archive, safe draft import, immediate revocation');
}

module.exports = { main };
if (require.main === module) main().catch((error) => { console.error(error); process.exitCode = 1; });
