import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import EditorialHome from '@/components/EditorialHome';
import { readHomeCampaign } from '@/lib/commerce/home-campaign';

export default async function HomePage() {
  const [catalog, campaign] = await Promise.all([readPublishedCatalog(), readHomeCampaign()]);
  const publishedCampaign = campaign && catalog.products.some(p => p.slug === campaign.productSlug) ? campaign : null;
  return <EditorialHome products={catalog.products} campaign={publishedCampaign} unavailable={catalog.status === 'unavailable'} />;
}
