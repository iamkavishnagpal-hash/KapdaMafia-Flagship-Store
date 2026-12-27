import { createHmac, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { readRawBody } from '@/lib/commerce/checkout-server';

export async function POST(request: Request) {
  const secret = process.env.COMMERCE_REVALIDATION_SECRET;
  const timestamp = request.headers.get('x-commerce-timestamp') || '';
  const signature = request.headers.get('x-commerce-signature') || '';
  const reply = (status: number) => Response.json({ ok: status === 200 }, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!secret || secret.length < 32) return reply(503);
  if (!/^\d{10}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
    !/^[a-f0-9]{64}$/.test(signature)) return reply(403);
  let body: Buffer;
  try { body = await readRawBody(request, 1024); } catch { return reply(400); }
  const expected = createHmac('sha256', secret).update(timestamp + '.').update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return reply(403);
  revalidateTag('commerce-public-catalog', { expire: 0 });
  return reply(200);
}
