import { record, rpc, uuid } from './checkout-server';
import { fetchRazorpayRefund, submitRazorpayRefund, type RefundClaim } from './razorpay-refunds';

// Trusted server worker only. No public route or scheduler is enabled.
export async function processTestRefund(refundId: string, mode: 'claim' | 'resume' | 'poll') {
  return processRefund(refundId, mode, 'test');
}

export async function processLiveRefund(refundId: string, mode: 'claim' | 'resume' | 'poll') {
  return processRefund(refundId, mode, 'live');
}

async function processRefund(refundId: string, mode: 'claim' | 'resume' | 'poll', environment: 'test' | 'live') {
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  const enabled = environment === 'test' ? process.env.COMMERCE_RAZORPAY_REFUNDS_TEST_ENABLED === 'true' :
    process.env.COMMERCE_RAZORPAY_REFUNDS_LIVE_APPROVED === 'true' && process.env.COMMERCE_PAYMENT_MODE === 'live';
  const validKey = keyId && (environment === 'test' ? /^rzp_test_[A-Za-z0-9]+$/.test(keyId) : /^rzp_live_[A-Za-z0-9]+$/.test(keyId));
  if (!enabled || !validKey || !keyId || !secret || !uuid(refundId)) throw Error('REFUNDS_DISABLED');
  const paymentMode = await rpc('commerce_refund_payment_mode_v1', { p_refund: refundId });
  if (!paymentMode.ok || paymentMode.data !== environment) throw Error('REFUND_MODE_MISMATCH');
  const name = mode === 'claim' ? 'commerce_refund_claim_v1' :
    mode === 'resume' ? 'commerce_refund_resume_v1' : mode === 'poll' ? 'commerce_refund_pending_v1' : null;
  if (!name) throw Error('INVALID_MODE');
  const result = await rpc(name, { p_refund: refundId });
  if (!result.ok || !record(result.data)) throw Error('REFUND_CLAIM_UNAVAILABLE');
  const data = result.data;
  if (data.refundId !== refundId || typeof data.paymentId !== 'string' ||
    !Number.isSafeInteger(data.amount) || data.currency !== 'INR') throw Error('INVALID_REFUND_CLAIM');
  const claim: RefundClaim = { refundId, paymentId: data.paymentId, amount: Number(data.amount), currency: 'INR' };
  const credentials = { keyId, secret, mode: environment };
  const provider = mode === 'poll'
    ? await fetchRazorpayRefund(typeof data.providerId === 'string' ? data.providerId : '', claim, credentials)
    : await submitRazorpayRefund(claim, credentials);
  const saved = await rpc('commerce_refund_reconcile_v1', { p_refund: refundId, p_provider: provider.id,
    p_payment: provider.paymentId, p_amount: provider.amount, p_currency: provider.currency, p_status: provider.status });
  if (!saved.ok) throw Error('REFUND_RECONCILIATION_PENDING');
  return saved.data;
}
