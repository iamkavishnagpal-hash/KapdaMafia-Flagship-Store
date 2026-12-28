import { NextResponse } from 'next/server';
import { readRawBody, rpc } from '@/lib/commerce/checkout-server';
import { carrierSecret, parseCarrierEvent, verifyCarrierSignature } from '@/lib/commerce/carrier-tracking';

export const dynamic = 'force-dynamic';
const reply = (status: number) => NextResponse.json({ received: status === 200 }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request, { params }: { params: Promise<{ carrier: string }> }) {
  const { carrier } = await params;
  const secret = carrierSecret(carrier);
  if (!secret) return reply(404);
  let raw: Buffer;
  try { raw = await readRawBody(request, 8192); } catch { return reply(400); }
  if (!verifyCarrierSignature(carrier, raw, request.headers.get('x-km-timestamp') || '',
    request.headers.get('x-km-signature') || '', secret)) return reply(401);
  let body: unknown;
  try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); } catch { return reply(400); }
  const event = parseCarrierEvent(body);
  if (!event) return reply(400);
  const result = await rpc('commerce_carrier_event_v1', { p_carrier: carrier, p_reference: event.reference,
    p_external: event.eventId, p_status: event.status, p_occurred: event.occurredAt });
  if (!result.ok) return reply(/INVALID_CARRIER_EVENT|CARRIER_EVENT_CONFLICT/.test(result.error) ? 409 : 503);
  return reply(200);
}
