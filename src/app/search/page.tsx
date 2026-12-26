import { redirect } from 'next/navigation';
import { normalizeCatalogQuery } from '@/lib/commerce/catalog-search';
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; world?: string }> }) {
  const { q,world } = await searchParams;
  const params = new URLSearchParams();
  const query = normalizeCatalogQuery(q);
  if (query) params.set('q',query);
  if (world === 'clothing' || world === 'shoes') params.set('world',world);
  redirect('/collection' + (params.size ? '?' + params.toString() : '') + '#catalog-search');
}
