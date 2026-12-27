export { verifyRazorpayCheckout, verifyRazorpayWebhook } from './razorpay-test';

type ProviderOrderInput = { amountPaise: number; receipt: string };
type RazorpayOrder = { id: string; amount: number; currency: 'INR' };

function validCredentials(c: { keyId: string; secret: string; mode: 'test' | 'live' }) {
  return !!c.secret && (c.mode === 'test' ? /^rzp_test_[A-Za-z0-9]+$/.test(c.keyId) :
    c.mode === 'live' && /^rzp_live_[A-Za-z0-9]+$/.test(c.keyId));
}
export async function createRazorpayOrder(
  input: ProviderOrderInput, credentials: { keyId: string; secret: string; mode: 'test' | 'live' }, request: typeof fetch = fetch
): Promise<RazorpayOrder> {
  if (!validCredentials(credentials)) throw Error('INVALID_CREDENTIALS');
  if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise < 1 ||
      !/^[A-Za-z0-9_-]{1,40}$/.test(input.receipt)) throw Error('INVALID_ORDER');
  const response = await request('https://api.razorpay.com/v1/orders', {
    redirect: 'error',
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(credentials.keyId + ':' + credentials.secret).toString('base64'),
      'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: input.amountPaise, currency: 'INR', receipt: input.receipt }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('PROVIDER_ORDER_FAILED');
  const data = await response.json() as Partial<RazorpayOrder>;
  if (!data || typeof data.id !== 'string' || !/^order_[A-Za-z0-9]+$/.test(data.id) ||
      data.amount !== input.amountPaise || data.currency !== 'INR') throw Error('INVALID_PROVIDER_ORDER');
  return { id: data.id, amount: data.amount, currency: 'INR' };
}

export async function fetchRazorpayPayment(id: string, credentials: { keyId: string; secret: string; mode: 'test' | 'live' }, request: typeof fetch = fetch) {
  if (!validCredentials(credentials) || !/^pay_[A-Za-z0-9]+$/.test(id))
    throw Error('INVALID_PAYMENT_CREDENTIALS');
  const response = await request('https://api.razorpay.com/v1/payments/' + id, {
    redirect: 'error',
    headers: { Authorization: 'Basic ' + Buffer.from(credentials.keyId + ':' + credentials.secret).toString('base64') },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('PAYMENT_FETCH_FAILED');
  const p = await response.json() as Record<string, unknown>;
  if (!p || p.id !== id || typeof p.order_id !== 'string' || !/^order_[A-Za-z0-9]+$/.test(p.order_id) ||
    !Number.isSafeInteger(p.amount) || Number(p.amount) < 1 || p.currency !== 'INR' ||
    p.status !== 'captured' || p.captured !== true) throw Error('PAYMENT_NOT_CAPTURED');
  return { id, orderId: p.order_id, amount: Number(p.amount), currency: 'INR' };
}
