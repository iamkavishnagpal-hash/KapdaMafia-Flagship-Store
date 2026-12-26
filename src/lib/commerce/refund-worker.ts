import { record, rpc, uuid } from './checkout-server';
import { fetchRazorpayTestRefund, submitRazorpayTestRefund, type RefundClaim } from './razorpay-refund-test';

// Trusted server worker only. No public route or scheduler is enabled.
export async function processTestRefund(refundId: string, mode: 'claim' | 'resume' | 'poll') {
  const keyId = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (process.env.COMMERCE_RAZORPAY_REFUNDS_TEST_ENABLED !== 'true' ||
    !keyId || !/^rzp_test_[A-Za-z0-9]+$/.test(keyId) || !secret || !uuid(refundId)) throw Error('TEST_REFUNDS_DISABLED');
  const name = mode === 'claim' ? 'commerce_refund_claim_v1' :
    mode === 'resume' ? 'commerce_refund_resume_v1' : mode === 'poll' ? 'commerce_refund_pending_v1' : null;
  if (!name) throw Error('INVALID_MODE');
  const result = await rpc(name, { p_refund: refundId });
  if (!result.ok || !record(result.data)) throw Error('REFUND_CLAIM_UNAVAILABLE');
  const data = result.data;
  if (data.refundId !== refundId || typeof data.paymentId !== 'string' ||
    !Number.isSafeInteger(data.amount) || data.currency !== 'INR') throw Error('INVALID_REFUND_CLAIM');
  const claim: RefundClaim = { refundId, paymentId: data.paymentId, amount: Number(data.amount), currency: 'INR' };
  const credentials = { keyId, secret };
  const provider = mode === 'poll'
    ? await fetchRazorpayTestRefund(typeof data.providerId === 'string' ? data.providerId : '', claim, credentials)
    : await submitRazorpayTestRefund(claim, credentials);
  const saved = await rpc('commerce_refund_reconcile_v1', { p_refund: refundId, p_provider: provider.id,
    p_payment: provider.paymentId, p_amount: provider.amount, p_currency: provider.currency, p_status: provider.status });
  if (!saved.ok) throw Error('REFUND_RECONCILIATION_PENDING');
  return saved.data;
}
