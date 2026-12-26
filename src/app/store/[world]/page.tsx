import { notFound } from 'next/navigation';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import { readHomeCampaign } from '@/lib/commerce/home-campaign';
import EditorialHome from '@/components/EditorialHome';

export const dynamic = 'force-dynamic';
export default async function StorePage({ params }: { params: Promise<{ world: string }> }) {
  const { world } = await params;
  if (world !== 'clothing' && world !== 'shoes') notFound();
  const [catalog, campaign] = await Promise.all([readPublishedCatalog(), readHomeCampaign()]);
  const products = catalog.products.filter(p => p.storeWorld === world);
  return <EditorialHome world={world} products={products} unavailable={catalog.status === 'unavailable'}
    campaign={campaign && products.some(p => p.slug === campaign.productSlug) ? campaign : null} />;
}
