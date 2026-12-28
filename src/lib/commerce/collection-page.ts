import { unstable_cache } from 'next/cache';
import { rpc } from './checkout-server';
import { parsePublishedCatalog } from './published-catalog';
import type { Product } from '@/types/ecommerce';

export const COLLECTION_PAGE_SIZE = 24;
const strings = (value: unknown): string[] => Array.isArray(value) && value.every(v => typeof v === 'string') ? value : [];
export function collectionPageNumber(value: unknown): number {
  return typeof value === 'string' && /^\d{1,5}$/.test(value) ? Math.max(1, Math.min(10000, Number(value))) : 1;
}
async function readCollectionPageUncached(query: Record<string, string>) {
  const empty = { products: [] as Product[], total: 0, categories: [] as string[], sizes: [] as string[],
    colors: [] as string[], fits: [] as string[] };
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    return { ...empty, status: 'unconfigured' as const };
  const result = await rpc('commerce_collection_v1', { p_query: query });
  if (result.ok && result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
    const data = result.data as Record<string, unknown>;
    try {
      if (!Number.isSafeInteger(data.total) || Number(data.total) < 0) throw Error('Invalid total');
      return { products: parsePublishedCatalog(data.products), total: Number(data.total),
        categories: strings(data.categories), sizes: strings(data.sizes), colors: strings(data.colors),
        fits: strings(data.fits), status: 'ready' as const };
    } catch {}
  }
  return { ...empty, status: 'unavailable' as const };
}

// Restrict cache keys to the two unfiltered public first pages.
const cachedCollection = unstable_cache(async (world: string, _project: string) => {
  if (!_project) throw new Error('Missing catalog project');
  const result = await readCollectionPageUncached({ world, category: 'all', q: '', sort: '', page: '1',
    size: '', color: '', fit: '', available: '' });
  if (result.status !== 'ready') throw new Error('Collection unavailable');
  return { result, cachedAt: Date.now() };
}, ['public-collection-v1'], { revalidate: 15, tags: ['commerce-public-catalog'] });

export async function readCollectionPage(query: Record<string, string>) {
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const allowed = new Set(['world','category','q','sort','page','size','color','fit','available']);
  const isDefault = (query.world === 'clothing' || query.world === 'shoes') &&
    Object.entries(query).every(([key,value]) => allowed.has(key) &&
      (key === 'world' || (key === 'category' ? value === 'all' : key === 'page' ? value === '1' : value === '')));
  if (process.env.NODE_ENV !== 'production' || !project || !process.env.SUPABASE_SERVICE_ROLE_KEY || !isDefault)
    return readCollectionPageUncached(query);
  try {
    const cached = await cachedCollection(query.world, project);
    return Date.now() - cached.cachedAt <= 15000 ? cached.result : await readCollectionPageUncached(query);
  }
  catch { return readCollectionPageUncached(query); }
}
