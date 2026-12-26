import { NextResponse } from 'next/server';
import { rpc, uuid } from '@/lib/commerce/checkout-server';
import { parsePublishedCatalog } from '@/lib/commerce/published-catalog';

export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.get('ids')?.split(',') || [];
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
  if (!ids.length || ids.length > 8 || !ids.every(uuid)) return reply({ error: 'Invalid product IDs' }, 400);
  const result = await rpc('commerce_recent_v1', { p_ids: [...new Set(ids)] });
  if (!result.ok) return reply({ error: 'Products unavailable' }, 503);
  try { return reply({ products: parsePublishedCatalog(result.data) }); }
  catch { return reply({ error: 'Products unavailable' }, 503); }
}
