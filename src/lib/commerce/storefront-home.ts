import { unstable_cache } from 'next/cache';
import { rpc, record } from './checkout-server';
import { parsePublishedCatalog } from './published-catalog';
import { parseHomeCampaign } from './home-campaign';
import { parseSocialFeatures } from './social-projection';

async function readStorefrontHomeUncached(world: 'clothing' | 'shoes') {
  const empty = { products: [], campaign: null, social: [] };
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    return { ...empty, unavailable: false };
  const result = await rpc('commerce_storefront_home_v1', { p_world: world });
  if (result.ok && record(result.data)) {
    try {
      const products = parsePublishedCatalog(result.data.products).filter(p => p.storeWorld === world);
      const hasProduct = (slug: string) => products.some(p => p.slug === slug);
      const campaign = parseHomeCampaign(result.data.campaign);
      return { products, campaign: campaign && hasProduct(campaign.productSlug) ? campaign : null,
        social: parseSocialFeatures(result.data.social).filter(feature => hasProduct(feature.productSlug)), unavailable: false };
    } catch {}
  }
  return { ...empty, unavailable: true };
}

// Cache only the public, approved projection. Failures are never cached.
const cachedHome = unstable_cache(async (world: 'clothing' | 'shoes', _project: string) => {
  if (!_project) throw new Error('Missing catalog project');
  const result = await readStorefrontHomeUncached(world);
  if (result.unavailable) throw new Error('Storefront unavailable');
  return { result, cachedAt: Date.now() };
}, ['public-storefront-v1'], { revalidate: 15, tags: ['commerce-public-catalog'] });

export async function readStorefrontHome(world: 'clothing' | 'shoes') {
  const project = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (process.env.NODE_ENV !== 'production' || !project || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    return readStorefrontHomeUncached(world);
  try {
    const cached = await cachedHome(world, project);
    return Date.now() - cached.cachedAt <= 15000 ? cached.result : await readStorefrontHomeUncached(world);
  }
  catch { return { products: [], campaign: null, social: [], unavailable: true }; }
}
