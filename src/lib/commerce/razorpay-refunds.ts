type Credentials = { keyId: string; secret: string };
type ProviderCredentials = Credentials & { mode: 'test' | 'live' };
export type RefundClaim = { refundId: string; paymentId: string; amount: number; currency: 'INR' };
export type VerifiedRefund = { id: string; paymentId: string; amount: number; currency: 'INR'; status: 'processing' | 'processed' | 'failed' };

function validate(claim: RefundClaim, credentials: ProviderCredentials) {
  const validKey = credentials.mode === 'test' ? /^rzp_test_[A-Za-z0-9]+$/.test(credentials.keyId) : credentials.mode === 'live' && /^rzp_live_[A-Za-z0-9]+$/.test(credentials.keyId);
  if (!validKey || !credentials.secret ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(claim.refundId) ||
    !/^pay_[A-Za-z0-9]+$/.test(claim.paymentId) || !Number.isSafeInteger(claim.amount) ||
    claim.amount < 100 || claim.currency !== 'INR') throw Error('INVALID_REFUND_CREDENTIALS');
}
function headers(c: Credentials) {
  return { Authorization: 'Basic ' + Buffer.from(c.keyId + ':' + c.secret).toString('base64'), 'Content-Type': 'application/json' };
}
function parse(data: unknown, claim: RefundClaim, expectedId?: string): VerifiedRefund {
  if (!data || typeof data !== 'object') throw Error('INVALID_PROVIDER_REFUND');
  const p = data as Record<string, unknown>;
  if (typeof p.id !== 'string' || !/^rfnd_[A-Za-z0-9]+$/.test(p.id) || (expectedId && p.id !== expectedId) ||
    p.payment_id !== claim.paymentId || p.amount !== claim.amount || p.currency !== claim.currency || p.receipt !== claim.refundId ||
    !['pending','processed','failed'].includes(String(p.status))) throw Error('INVALID_PROVIDER_REFUND');
  return { id: p.id, paymentId: claim.paymentId, amount: claim.amount, currency: 'INR',
    status: p.status === 'pending' ? 'processing' : p.status as 'processed' | 'failed' };
}

// Invoke only with a claim from the authorized server-side refund workflow.
export async function submitRazorpayRefund(claim: RefundClaim, credentials: ProviderCredentials, request: typeof fetch = fetch) {
  validate(claim, credentials);
  const response = await request('https://api.razorpay.com/v1/payments/' + claim.paymentId + '/refund', {
    redirect: 'error',
    method: 'POST', headers: { ...headers(credentials), 'X-Refund-Idempotency': claim.refundId },
    body: JSON.stringify({ amount: claim.amount, speed: 'normal', receipt: claim.refundId }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('REFUND_SUBMISSION_UNCERTAIN');
  return parse(await response.json(), claim);
}

export async function fetchRazorpayRefund(id: string, claim: RefundClaim, credentials: ProviderCredentials, request: typeof fetch = fetch) {
  validate(claim, credentials);
  if (!/^rfnd_[A-Za-z0-9]+$/.test(id)) throw Error('INVALID_REFUND_ID');
  const response = await request('https://api.razorpay.com/v1/refunds/' + id, {
    redirect: 'error',
    headers: headers(credentials), signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('REFUND_FETCH_FAILED');
  return parse(await response.json(), claim, id);
}

export function submitRazorpayTestRefund(claim: RefundClaim, credentials: Credentials, request: typeof fetch = fetch) {
  return submitRazorpayRefund(claim, { ...credentials, mode: 'test' }, request);
}
export function fetchRazorpayTestRefund(id: string, claim: RefundClaim, credentials: Credentials, request: typeof fetch = fetch) {
  return fetchRazorpayRefund(id, claim, { ...credentials, mode: 'test' }, request);
}
