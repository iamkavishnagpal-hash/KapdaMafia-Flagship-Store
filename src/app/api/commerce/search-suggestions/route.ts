import { normalizeCatalogQuery } from '@/lib/commerce/catalog-search';
import { readCollectionPage } from '@/lib/commerce/collection-page';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const world = params.get('world') || '';
  const raw = params.get('q') || '';
  const headers = { 'Cache-Control': 'no-store' };
  if ((world && world !== 'clothing' && world !== 'shoes') || raw.length > 100)
    return Response.json({ error: 'Invalid search' }, { status: 400, headers });
  const q = normalizeCatalogQuery(raw);
  if (q.length < 2) return Response.json({ suggestions: [] }, { headers });
  const catalog = await readCollectionPage({ world, q, category: 'all', sort: '', page: '1',
    size: '', color: '', fit: '', available: '' });
  if (catalog.status === 'unavailable') return Response.json({ error: 'Search unavailable' }, { status: 503, headers });
  return Response.json({ suggestions: catalog.products.slice(0, 6).map(product => ({
    name: product.name, slug: product.slug, world: product.storeWorld
  })) }, { headers });
}
