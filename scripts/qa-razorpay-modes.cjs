const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const { createHmac } = require('node:crypto');
require.extensions['.ts'] = (module, filename) => {
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  module._compile(source, filename);
};
const { createRazorpayOrder, fetchRazorpayPayment, verifyRazorpayWebhook } = require('../src/lib/commerce/razorpay-provider.ts');
const { submitRazorpayRefund } = require('../src/lib/commerce/razorpay-refunds.ts');
const { razorpayConfig } = require('../src/lib/commerce/razorpay-lifecycle.ts');

async function main() {
  const test = { mode: 'test', keyId: 'rzp_test_QA', secret: 'test-only' };
  const live = { mode: 'live', keyId: 'rzp_live_QA', secret: 'test-only' };
  let calls = 0;
  const mock = async (_url, options) => {
    calls++;
    assert.match(options.headers.Authorization, /^Basic /);
    return Response.json({ id: 'order_QA', amount: 10000, currency: 'INR' });
  };
  await assert.rejects(createRazorpayOrder({ amountPaise: 10000, receipt: 'qa' }, { ...live, mode: 'test' }, mock));
  await assert.rejects(createRazorpayOrder({ amountPaise: 0, receipt: 'qa' }, live, mock));
  assert.equal(calls, 0);
  for (const credentials of [test, live]) {
    assert.equal((await createRazorpayOrder({ amountPaise: 10000, receipt: 'qa' }, credentials, mock)).id, 'order_QA');
  }
  await assert.rejects(createRazorpayOrder({ amountPaise: 1, receipt: 'qa' }, test, mock));
  await assert.rejects(fetchRazorpayPayment('pay_QA', live, async () =>
    Response.json({ id: 'pay_QA', order_id: 'order_QA', amount: 10000, currency: 'INR', status: 'authorized', captured: false })));
  const raw = Buffer.from('{"event":"payment.captured"}');
  const sig = createHmac('sha256', 'test-only').update(raw).digest('hex');
  assert.equal(verifyRazorpayWebhook(raw, sig, 'test-only'), true);
  assert.equal(verifyRazorpayWebhook(Buffer.from('changed'), sig, 'test-only'), false);
  const claim = { refundId: '00000000-0000-4000-8000-000000000001', paymentId: 'pay_QA', amount: 10000, currency: 'INR' };
  await assert.rejects(submitRazorpayRefund(claim, { ...live, mode: 'test' }, mock));
  const refund = await submitRazorpayRefund(claim, live, async (_url, options) => {
    assert.equal(options.headers['X-Refund-Idempotency'], claim.refundId);
    return Response.json({ id: 'rfnd_QA', payment_id: 'pay_QA', amount: 10000, currency: 'INR', receipt: claim.refundId, status: 'processed' });
  });
  assert.equal(refund.status, 'processed');
  process.env.COMMERCE_PAYMENT_MODE = 'live';
  delete process.env.COMMERCE_LIVE_PAYMENTS_APPROVED;
  assert.equal(razorpayConfig(), null);
  Object.assign(process.env, {
    COMMERCE_CHECKOUT_ENABLED: 'true', COMMERCE_TAX_INCLUSIVE_APPROVED: 'true',
    COMMERCE_LEGAL_POLICIES_APPROVED: 'true', COMMERCE_PRIVACY_POLICY: 'QA only',
    COMMERCE_TERMS_OF_SALE: 'QA only', COMMERCE_SHIPPING_APPROVED: 'true',
    COMMERCE_SERVICEABLE_PINCODES: '110001', COMMERCE_SHIPPING_PAISE: '0',
    COMMERCE_RESERVATION_MINUTES: '10', COMMERCE_WEBSITE_LOCATION_ID: claim.refundId,
    COMMERCE_PAYMENT_ACTOR_ID: claim.refundId, COMMERCE_PUBLIC_ORIGIN: 'https://example.com',
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.com', SUPABASE_SERVICE_ROLE_KEY: 'test-only',
    RAZORPAY_KEY_ID: live.keyId, RAZORPAY_KEY_SECRET: live.secret, RAZORPAY_WEBHOOK_SECRET: 'test-only',
  });
  assert.equal(razorpayConfig(), null);
  process.env.COMMERCE_LIVE_PAYMENTS_APPROVED = 'true';
  assert.equal(razorpayConfig()?.mode, 'live');
  process.env.RAZORPAY_KEY_ID = test.keyId;
  assert.equal(razorpayConfig(), null);
  process.env.RAZORPAY_KEY_ID = live.keyId;
  process.env.COMMERCE_PUBLIC_ORIGIN = 'http://example.com';
  assert.equal(razorpayConfig(), null);
  console.log('PASS payment modes, signatures, provider validation and refund boundaries without network calls');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
