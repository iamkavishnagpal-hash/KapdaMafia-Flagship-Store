import { rpc } from './checkout-server';
import { parsePublishedCatalog } from './published-catalog';
import type { Product } from '@/types/ecommerce';

export const COLLECTION_PAGE_SIZE = 24;
const strings = (value: unknown): string[] => Array.isArray(value) && value.every(v => typeof v === 'string') ? value : [];
export function collectionPageNumber(value: unknown): number {
  return typeof value === 'string' && /^\d{1,5}$/.test(value) ? Math.max(1, Math.min(10000, Number(value))) : 1;
}
export async function readCollectionPage(query: Record<string, string>) {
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
