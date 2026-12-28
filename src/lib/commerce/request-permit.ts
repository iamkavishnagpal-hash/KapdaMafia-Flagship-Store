import { createHmac } from 'node:crypto';
import { rpc } from './checkout-server';

type BudgetKind = 'login' | 'signup' | 'track' | 'checkout' | 'session';

// Production fails closed until the server secret and migration are configured.
export async function requestPermit(kind: BudgetKind, subject: string): Promise<'allow' | 'limited' | 'unavailable'> {
  if (process.env.NODE_ENV !== 'production' && process.env.COMMERCE_ABUSE_GUARD_ENABLED !== 'true') return 'allow';
  const secret = process.env.COMMERCE_ABUSE_HMAC_SECRET;
  if (!secret || secret.length < 32) return 'unavailable';
  const digest = createHmac('sha256', secret).update(kind + ':' + subject.trim().toLowerCase()).digest('hex');
  const result = await rpc('commerce_request_permit_v1', { p_kind: kind, p_subject: digest });
  if (!result.ok || typeof result.data !== 'boolean') return 'unavailable';
  return result.data ? 'allow' : 'limited';
}

export function permitFailure(permit: 'limited' | 'unavailable') {
  return Response.json({ error: permit === 'limited' ? 'Too many requests. Please try again shortly.' : 'Service temporarily unavailable' },
    { status: permit === 'limited' ? 429 : 503, headers: { 'Cache-Control': 'no-store', ...(permit === 'limited' ? { 'Retry-After': '60' } : {}) } });
}
