import { NextResponse } from 'next/server';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import { matchesCatalogQuery, normalizeCatalogQuery } from '@/lib/commerce/catalog-search';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const catalog = await readPublishedCatalog();
  if (catalog.status === 'unavailable') return NextResponse.json({ error: 'Catalog unavailable' }, { status: 503 });
  const world=params.get('world'), category=params.get('category')?.toLowerCase(), fit=params.get('fit')?.toUpperCase(), slug=params.get('slug');
  const products=catalog.products.filter(p => (!world || world === 'ALL' || p.storeWorld === world) &&
    (!category || category === 'all' || p.category === category) && (!fit || fit === 'ALL' || p.fit === fit) &&
    (!slug || p.slug === slug) && matchesCatalogQuery(p,normalizeCatalogQuery(params.get('q'))));
  return NextResponse.json({ source: 'published-catalog', count: products.length, products });
}
