import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import EditorialHome from '@/components/EditorialHome';
import { readHomeCampaign } from '@/lib/commerce/home-campaign';
import { readSocialFeatures } from '@/lib/commerce/social-features';

export default async function HomePage() {
  const [catalog, campaign, social] = await Promise.all([readPublishedCatalog(), readHomeCampaign(), readSocialFeatures('clothing')]);
  const products = catalog.products.filter(p => p.storeWorld === 'clothing');
  const publishedCampaign = campaign && products.some(p => p.slug === campaign.productSlug) ? campaign : null;
  return <EditorialHome products={products} social={social.filter(feature => products.some(p => p.slug === feature.productSlug))} campaign={publishedCampaign} unavailable={catalog.status === 'unavailable'} />;
}
