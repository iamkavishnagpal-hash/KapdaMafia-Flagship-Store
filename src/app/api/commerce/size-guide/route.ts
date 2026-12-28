import { NextResponse } from 'next/server';
import { record, rpc, uuid } from '@/lib/commerce/checkout-server';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('productId');
  if (!uuid(id)) return NextResponse.json({ error: 'Invalid product' }, { status: 400 });
  const result = await rpc('commerce_size_guide_v1', { p_product: id });
  if (!result.ok || !Array.isArray(result.data)) return NextResponse.json({ error: 'Size guide unavailable' }, { status: 503 });
  const measurements = result.data.filter(v => record(v) && typeof v.size === 'string' &&
    typeof v.chestWidthCm === 'number' && v.chestWidthCm > 0 && typeof v.lengthCm === 'number' && v.lengthCm > 0);
  return NextResponse.json({ measurements }, { headers: { 'Cache-Control': 'no-store' } });
}
