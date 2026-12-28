import { NextResponse } from 'next/server';
import { readRawBody, record, rpc } from '@/lib/commerce/checkout-server';
import { verifyRazorpayWebhook, fetchRazorpayPayment } from '@/lib/commerce/razorpay-provider';
import { razorpayConfig } from '@/lib/commerce/razorpay-lifecycle';
const reply = (status: number) => NextResponse.json({ received: status === 200 }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  const config = razorpayConfig();
  if (!config) return reply(503);
  let raw: Buffer;
  try { raw = await readRawBody(request, 256000); } catch { return reply(400); }
  if (!verifyRazorpayWebhook(raw, request.headers.get('x-razorpay-signature') || '', config.webhookSecret)) return reply(401);
  let body: unknown;
  try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); } catch { return reply(400); }
  if (!record(body) || typeof body.event !== 'string') return reply(400);
  if (body.event !== 'payment.captured') return reply(200);
  const payload = record(body.payload) && record(body.payload.payment) && record(body.payload.payment.entity)
    ? body.payload.payment.entity : null;
  if (!payload || typeof payload.id !== 'string') return reply(400);
  try {
    const payment = await fetchRazorpayPayment(payload.id, config);
    const result = await rpc('commerce_prepaid_capture_v2', { p_provider: payment.orderId, p_payment: payment.id,
      p_amount: payment.amount, p_currency: payment.currency, p_actor: config.actor, p_mode: config.mode });
    return reply(result.ok ? 200 : 503);
  } catch { return reply(503); }
}
