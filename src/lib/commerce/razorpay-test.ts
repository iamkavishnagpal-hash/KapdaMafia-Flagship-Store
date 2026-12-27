import { createHmac, timingSafeEqual } from 'node:crypto';

function matchesSignature(body: string | Buffer, signature: string, secret: string): boolean {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

export function verifyRazorpayCheckout(storedOrderId: string, paymentId: string, signature: string, secret: string): boolean {
  if (!/^order_[A-Za-z0-9]+$/.test(storedOrderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId)) return false;
  return matchesSignature(storedOrderId + '|' + paymentId, signature, secret);
}

export function verifyRazorpayWebhook(rawBody: Buffer, signature: string, webhookSecret: string): boolean {
  return matchesSignature(rawBody, signature, webhookSecret);
}

type TestOrderInput = { amountPaise: number; receipt: string };
type RazorpayOrder = { id: string; amount: number; currency: 'INR' };

// Test keys only. No live integration is enabled until the payment lifecycle is approved.
export async function createRazorpayTestOrder(
  input: TestOrderInput, credentials: { keyId: string; secret: string }, request: typeof fetch = fetch
): Promise<RazorpayOrder> {
  if (!/^rzp_test_[A-Za-z0-9]+$/.test(credentials.keyId) || !credentials.secret) throw Error('TEST_CREDENTIALS_REQUIRED');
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

export async function fetchRazorpayTestPayment(id: string, credentials: { keyId: string; secret: string }, request: typeof fetch = fetch) {
  if (!/^rzp_test_[A-Za-z0-9]+$/.test(credentials.keyId) || !credentials.secret || !/^pay_[A-Za-z0-9]+$/.test(id))
    throw Error('TEST_PAYMENT_REQUIRED');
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
