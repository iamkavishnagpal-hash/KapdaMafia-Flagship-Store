import { requestPermit } from './request-permit';
import { record } from './checkout-server';
export function customerAuthConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (process.env.COMMERCE_CUSTOMER_AUTH_ENABLED !== 'true' || !url || !key) return null;
  try { if (new URL(url).protocol !== 'https:') return null; } catch { return null; }
  try {
    const origin = new URL(process.env.COMMERCE_PUBLIC_ORIGIN || '');
    if (origin.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && ['localhost','127.0.0.1'].includes(origin.hostname))) return null;
  } catch { return null; }
  return { url: url.replace(/\/$/, ''), key, signup: process.env.COMMERCE_CUSTOMER_SIGNUP_ENABLED === 'true' };
}
export async function authRequest(path: string, body?: unknown, access?: string) {
  const config = customerAuthConfig();
  if (!config) return null;
  try {
    const response = await fetch(config.url + '/auth/v1/' + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { apikey: config.key, 'Content-Type': 'application/json', ...(access ? { Authorization: 'Bearer ' + access } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!response.ok) return null;
    const data: unknown = await response.json().catch(() => null);
    return record(data) ? data : null;
  } catch { return null; }
}
export function cookieValue(request: Request, name: string) {
  const part = request.headers.get('cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith(name + '='));
  if (!part) return '';
  try { return decodeURIComponent(part.slice(name.length + 1)); } catch { return ''; }
}
export async function verifiedCustomer(request: Request) {
  const access = cookieValue(request, 'km_customer_access');
  if (!access || access.length > 8192 || await requestPermit('session', access) !== 'allow') return null;
  const user = await authRequest('user', undefined, access);
  return user && typeof user.id === 'string' && typeof user.email === 'string' && user.email_confirmed_at
    ? { id: user.id, email: user.email } : null;
}
