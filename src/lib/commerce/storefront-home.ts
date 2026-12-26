import { rpc, record } from './checkout-server';
import { parsePublishedCatalog } from './published-catalog';
import { parseHomeCampaign } from './home-campaign';
import { parseSocialFeatures } from './social-projection';

export async function readStorefrontHome(world: 'clothing' | 'shoes') {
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
