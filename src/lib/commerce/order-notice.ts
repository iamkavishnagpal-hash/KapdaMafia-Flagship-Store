import { createCipheriv, createHmac, randomBytes } from 'node:crypto';
import { record, token, uuid } from './checkout-server';

export function validNoticeEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 &&
    /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,63}$/.test(value) &&
    !value.includes('..');
}
function noticeKey() {
  const raw = process.env.COMMERCE_NOTICE_ENCRYPTION_KEY || '';
  if (!/^[A-Za-z0-9+/]{43}=$/.test(raw)) return null;
  const key = Buffer.from(raw, 'base64');
  return key.length === 32 ? key : null;
}
export function orderNoticeEnabled() {
  return process.env.COMMERCE_ORDER_EMAIL_ENABLED === 'true' && !!noticeKey();
}
export function prepareOrderNotice(body: unknown) {
  if (!record(body)) return { ok: false as const, status: 400 };
  if (body.notificationEmail === undefined || body.notificationEmail === '') return { ok: true as const };
  const email = typeof body.notificationEmail === 'string' ? body.notificationEmail.trim() : '';
  if (!validNoticeEmail(email) || !uuid(body.key) || !token(body.trackingToken)) return { ok: false as const, status: 400 };
  const key = noticeKey();
  if (!orderNoticeEnabled() || !key) return { ok: false as const, status: 503 };
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(body.key.toLowerCase()));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify({ email, trackingToken: body.trackingToken }), 'utf8'), cipher.final()]);
  const ciphertext = ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
  const fingerprint = createHmac('sha256', key).update('order-notice:' + email).digest('hex');
  return { ok: true as const, ciphertext, fingerprint };
}
