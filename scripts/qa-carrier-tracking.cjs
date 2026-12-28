const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const { createHmac } = require('node:crypto');
require.extensions['.ts'] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, filename);
};
const { carrierSecret, verifyCarrierSignature, parseCarrierEvent } = require('../src/lib/commerce/carrier-tracking.ts');
const secret = 'a'.repeat(32), timestamp = '1798300000', now = Number(timestamp) * 1000;
const event = { reference: 'QA-AWB', eventId: 'evt_1', status: 'in_transit', occurredAt: '2026-12-26T12:00:00Z' };
const raw = Buffer.from(JSON.stringify(event));
const signature = createHmac('sha256', secret).update('qa-carrier.' + timestamp + '.').update(raw).digest('hex');
assert.equal(verifyCarrierSignature('qa-carrier', raw, timestamp, signature, secret, now), true);
assert.equal(verifyCarrierSignature('other', raw, timestamp, signature, secret, now), false);
assert.equal(verifyCarrierSignature('qa-carrier', raw, timestamp, signature, secret, now + 300001), false);
assert.equal(verifyCarrierSignature('qa-carrier', Buffer.from('{}'), timestamp, signature, secret, now), false);
assert.equal(parseCarrierEvent(event).occurredAt, '2026-12-26T12:00:00.000Z');
assert.equal(parseCarrierEvent({ ...event, occurredAt: '2026-02-30T12:00:00Z' }), null);
assert.equal(parseCarrierEvent({ ...event, status: 'invented' }), null);
process.env.COMMERCE_CARRIER_WEBHOOK_SECRETS = JSON.stringify({ 'qa-carrier': secret });
assert.equal(carrierSecret('qa-carrier'), secret);
assert.equal(carrierSecret('constructor'), null);
console.log('PASS carrier signature, replay window, input validation and secret lookup');
