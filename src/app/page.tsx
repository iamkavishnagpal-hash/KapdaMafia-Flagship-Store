import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import EditorialHome from '@/components/EditorialHome';
import { readHomeCampaign } from '@/lib/commerce/home-campaign';

export default async function HomePage() {
  const [catalog, campaign] = await Promise.all([readPublishedCatalog(), readHomeCampaign()]);
  const products = catalog.products.filter(p => p.storeWorld === 'clothing');
  const publishedCampaign = campaign && products.some(p => p.slug === campaign.productSlug) ? campaign : null;
  return <EditorialHome products={products} campaign={publishedCampaign} unavailable={catalog.status === 'unavailable'} />;
}
