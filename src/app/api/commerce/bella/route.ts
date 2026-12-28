import { interpretBella } from '@/lib/commerce/bella-inference';
import { searchBella } from '@/lib/commerce/bella-search';
import { readRawBody, sameOrigin, record, rpc } from '@/lib/commerce/checkout-server';

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: 'Origin denied' }, { status: 403 });
  if (!request.headers.get('content-type')?.includes('application/json')) return Response.json({ error: 'JSON required' }, { status: 415 });
  try {
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await readRawBody(request, 1024)));
    if (!record(data) || typeof data.query !== 'string' || !data.query.trim() || data.query.length > 300 ||
      (data.mode !== 'search' && data.mode !== 'outfit')) return Response.json({ error: 'Invalid request' }, { status: 400 });
    const permit = await rpc('commerce_bella_permit_v1', { p_kind: 'search' });
    if (!permit.ok) return Response.json({ error: 'Search unavailable' }, { status: 503 });
    if (permit.data !== true) return Response.json({ error: 'Search temporarily limited' }, { status: 429 });
    const interpretation = await interpretBella(data.query);
    return Response.json(await searchBella(data.query, data.mode === 'outfit', interpretation), { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ error: 'Search unavailable' }, { status: 503 }); }
}
