import { backendOrigin, privateFetch } from './private-fetch';
import type { CategorySlug, FitType, Product, ProductMedia } from '@/types/ecommerce';
import { catalogCategories } from './catalog-categories';

type CatalogResult = { status: 'ready' | 'unconfigured' | 'unavailable'; products: Product[] };
const categories = new Set<string>(catalogCategories.filter(([id]) => id !== 'all').map(([id]) => id));
const fits = new Set(['OVERSIZED', 'BAGGY', 'RELAXED', 'REGULAR', 'BOXY', 'STANDARD FIT']);
const views = new Set(['hero', 'front', 'back', 'model', 'detail', 'texture']);
const isText = (v: unknown): v is string => typeof v === 'string';
const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// Validate the database projection before it reaches customer pages.
export function parsePublishedCatalog(value: unknown): Product[] {
  if (!Array.isArray(value)) throw new Error('Invalid catalog');
  return value.map(row => {
    if (!isRecord(row) || !isText(row.id) || !isText(row.slug) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) ||
      !isText(row.name) || !isText(row.description) || !isText(row.tagline) || !isText(row.category) || !categories.has(row.category) ||
      !isText(row.fit) || !fits.has(row.fit) || (row.storeWorld !== 'clothing' && row.storeWorld !== 'shoes') ||
      !Array.isArray(row.variants) || !row.variants.length || !Array.isArray(row.media) || !row.media.length) throw new Error('Invalid product');
    const images: (ProductMedia & { colorName?: string })[] = row.media.map(m => {
      if (!isRecord(m) || !isText(m.id) || !isText(m.url) || !isText(m.alt) || !isText(m.view) || !views.has(m.view) ||
        (m.colorName != null && (!isText(m.colorName) || !m.colorName.trim())) ||
        (m.provenance !== 'OWNED' && m.provenance !== 'LICENSED') || new URL(m.url).protocol !== 'https:') throw new Error('Invalid media');
      return { id: m.id, url: m.url, alt: m.alt, view: m.view as ProductMedia['view'], provenance: m.provenance, type: 'image', ...(isText(m.colorName) ? { colorName: m.colorName } : {}) };
    });
    const colors = new Set(row.variants.map(v => isRecord(v) && isText(v.color) ? v.color : ''));
    const grouped = new Map<string, Product['variants'][number]>();
    const prices: number[] = [];
    for (const v of row.variants) {
      if (!isRecord(v) || !isText(v.id) || !isText(v.size) || !isText(v.color) || !isText(v.colorHex) ||
        !Number.isSafeInteger(v.pricePaise) || Number(v.pricePaise) < 0 || !Number.isSafeInteger(v.available) || Number(v.available) < 0) throw new Error('Invalid variant');
      const price = Number(v.pricePaise) / 100;
      prices.push(price);
      let group = grouped.get(v.color);
      if (!group) {
        const colorImages = images.filter(image => image.colorName === v.color ||
          (!image.colorName && (colors.size === 1 || !['front','back'].includes(image.view))));
        if (!colorImages.some(image => image.view === 'front')) throw new Error('Missing colour front media');
        group = { id: v.id, colorName: v.color, colorHex: v.colorHex, sizes: [], images: colorImages };
        grouped.set(v.color, group);
      }
      group.sizes.push({ size: v.size, stock: Number(v.available), variantId: v.id, price });
    }
    const strings = (v: unknown) => Array.isArray(v) && v.every(isText) ? v : [];
    return { id: row.id, slug: row.slug, name: row.name, description: row.description, tagline: row.tagline,
      category: row.category as CategorySlug, fit: row.fit as FitType, storeWorld: row.storeWorld,
      price: Math.min(...prices), gsm: typeof row.gsm === 'number' ? row.gsm : undefined,
      fabricDetails: strings(row.fabricDetails), careInstructions: strings(row.careInstructions),
      variants: [...grouped.values()], rating: 0, reviewCount: 0 };
  });
}

async function readCatalog(slug?: string): Promise<CatalogResult> {
  const base = backendOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return { status: 'unconfigured', products: [] };
  try {
    const response = await privateFetch(`${base.replace(/\/$/, '')}/rest/v1/rpc/${slug === undefined ? 'commerce_catalog_v1' : 'commerce_product_v1'}`, {
      method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(slug === undefined ? {} : { p_slug: slug }), cache: 'no-store', signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return { status: 'unavailable', products: [] };
    return { status: 'ready', products: parsePublishedCatalog(await response.json()) };
  } catch {
    return { status: 'unavailable', products: [] };
  }
}

export function readPublishedCatalog(): Promise<CatalogResult> {
  return readCatalog();
}

export async function readPublishedProduct(slug: string): Promise<{ status: CatalogResult['status']; product?: Product }> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 200) return { status: 'ready' };
  const catalog = await readCatalog(slug);
  return { status: catalog.status, product: catalog.products.find(p => p.slug === slug) };
}
