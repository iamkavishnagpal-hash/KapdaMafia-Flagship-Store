import { createHash } from 'node:crypto';
import { approvedServiceablePins } from './shipping-coverage';
export const hash = (text: string) => createHash('sha256').update(text).digest('hex');
export const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const token = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{64}$/i.test(v);
export const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function checkoutConfig() {
  const location = process.env.COMMERCE_WEBSITE_LOCATION_ID;
  const shippingRaw = process.env.COMMERCE_SHIPPING_PAISE || '';
  const minutesRaw = process.env.COMMERCE_RESERVATION_MINUTES || '';
  const shipping = /^(0|[1-9][0-9]*)$/.test(shippingRaw) ? Number(shippingRaw) : NaN;
  const minutes = /^[1-9][0-9]*$/.test(minutesRaw) ? Number(minutesRaw) : NaN;
  const serviceablePins = approvedServiceablePins(process.env.COMMERCE_SERVICEABLE_PINCODES, process.env.COMMERCE_SHIPPING_APPROVED);
  if (process.env.COMMERCE_CHECKOUT_ENABLED !== 'true' || process.env.COMMERCE_TAX_INCLUSIVE_APPROVED !== 'true' ||
    process.env.COMMERCE_LEGAL_POLICIES_APPROVED !== 'true' || !process.env.COMMERCE_PRIVACY_POLICY?.trim() ||
    !process.env.COMMERCE_TERMS_OF_SALE?.trim() ||
    !serviceablePins || !uuid(location) || !Number.isSafeInteger(shipping) || shipping < 0 || shipping > 10000000 ||
    !Number.isInteger(minutes) || minutes < 5 || minutes > 1440 || !rpcConfig()) return null;
  return { location, shipping, minutes, serviceablePins };
}
function rpcConfig() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return null;
  try {
    const url = new URL(base);
    const localDevelopment = process.env.NODE_ENV === 'development' && url.protocol === 'http:' &&
      ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !localDevelopment) return null;
  } catch { return null; }
  return { base: base.replace(/\/$/, ''), key };
}
export async function rpc(name: string, args: Record<string, unknown>) {
  const config = rpcConfig();
  if (!config) return { ok: false as const, error: 'UNAVAILABLE' };
  try {
    const res = await fetch(config.base + '/rest/v1/rpc/' + name, {
      method: 'POST', headers: { apikey: config.key, Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), cache: 'no-store', signal: AbortSignal.timeout(10000)
    });
    const raw = await res.text();
    const body: unknown = raw ? JSON.parse(raw) : null;
    if (!res.ok) return { ok: false as const, error: record(body) && typeof body.message === 'string' ? body.message : 'UNAVAILABLE' };
    return { ok: true as const, data: body };
  } catch { return { ok: false as const, error: 'UNAVAILABLE' }; }
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  // Production must use an explicitly trusted origin, never a forwarded request host.
  if (process.env.NODE_ENV === 'production' && !process.env.COMMERCE_PUBLIC_ORIGIN) return false;
  try {
    return !!origin && origin === new URL(process.env.COMMERCE_PUBLIC_ORIGIN || request.url).origin;
  } catch { return false; }
}
export async function readRawBody(request: Request, limit = 16000): Promise<Buffer> {
  const length = Number(request.headers.get('content-length') || 0);
  if (!Number.isSafeInteger(length) || length < 0 || length > limit || !request.body) throw new Error('Invalid body');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) { await reader.cancel(); throw new Error('Invalid body'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
export async function readBody(request: Request): Promise<unknown> {
  const body = new TextDecoder('utf-8', { fatal: true }).decode(await readRawBody(request));
  return JSON.parse(body);
}
