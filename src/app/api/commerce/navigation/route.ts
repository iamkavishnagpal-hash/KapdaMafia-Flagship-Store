import { readCollectionPage } from '@/lib/commerce/collection-page';

export async function GET(request: Request) {
  const world = new URL(request.url).searchParams.get('world');
  if (world !== 'clothing' && world !== 'shoes') return Response.json({ error: 'Invalid store' }, { status: 400 });
  const catalog = await readCollectionPage({ world, category: 'all', q: '', sort: '', page: '1',
    size: '', color: '', fit: '', available: '' });
  return Response.json({ categories: catalog.categories }, {
    status: catalog.status === 'unavailable' ? 503 : 200,
    headers: { 'Cache-Control': 'no-store' }
  });
}
