import { createHmac, timingSafeEqual } from 'node:crypto';
import { record } from './checkout-server';

const carrierPattern = /^[a-z0-9][a-z0-9-]{0,39}$/;
export function carrierSecret(carrier: string): string | null {
  if (!carrierPattern.test(carrier)) return null;
  try {
    const config: unknown = JSON.parse(process.env.COMMERCE_CARRIER_WEBHOOK_SECRETS || '{}');
    if (!record(config) || !Object.hasOwn(config, carrier)) return null;
    const secret = config[carrier];
    return typeof secret === 'string' && secret.length >= 32 ? secret : null;
  } catch { return null; }
}

export function verifyCarrierSignature(carrier: string, raw: Buffer, timestamp: string, signature: string, secret: string, now = Date.now()) {
  if (!carrierPattern.test(carrier) || secret.length < 32 || !/^[0-9]{10}$/.test(timestamp) || !/^[a-f0-9]{64}$/i.test(signature) ||
    Math.abs(now - Number(timestamp) * 1000) > 300000) return false;
  const expected = createHmac('sha256', secret).update(carrier + '.' + timestamp + '.').update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

export function parseCarrierEvent(value: unknown) {
  if (!record(value) || typeof value.reference !== 'string' || value.reference.length < 1 || value.reference.length > 200 ||
    value.reference.trim() !== value.reference || /[\x00-\x1f\x7f]/.test(value.reference) ||
    typeof value.eventId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value.eventId) ||
    typeof value.status !== 'string' || !['in_transit','out_for_delivery','delivered','exception'].includes(value.status) ||
    typeof value.occurredAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value.occurredAt)) return null;
  const date = new Date(value.occurredAt);
  const normalized = value.occurredAt.includes('.') ? value.occurredAt : value.occurredAt.replace('Z', '.000Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== normalized) return null;
  return { reference: value.reference, eventId: value.eventId, status: value.status, occurredAt: normalized };
}
