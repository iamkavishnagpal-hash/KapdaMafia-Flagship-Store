import { NextResponse } from 'next/server';
import { record, rpc, uuid } from '@/lib/commerce/checkout-server';
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('productId');
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers:{'Cache-Control':'no-store'} });
  if (!uuid(id)) return reply({error:'Invalid product'},400);
  const result = await rpc('commerce_footwear_guide_v1',{p_product:id});
  if (!result.ok || !Array.isArray(result.data)) return reply({error:'Guide unavailable'},503);
  const measurements = result.data.filter(v => record(v) && typeof v.size === 'string' &&
    typeof v.footLengthCm === 'number' && v.footLengthCm >= 10 && v.footLengthCm <= 40);
  return reply({measurements});
}
