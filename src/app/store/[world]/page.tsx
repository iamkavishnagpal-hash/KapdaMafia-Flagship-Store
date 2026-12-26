import { notFound } from 'next/navigation';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import { readHomeCampaign } from '@/lib/commerce/home-campaign';
import EditorialHome from '@/components/EditorialHome';
import { readSocialFeatures } from '@/lib/commerce/social-features';

export const dynamic = 'force-dynamic';
export default async function StorePage({ params }: { params: Promise<{ world: string }> }) {
  const { world } = await params;
  if (world !== 'clothing' && world !== 'shoes') notFound();
  const [catalog, campaign, social] = await Promise.all([readPublishedCatalog(), readHomeCampaign(), readSocialFeatures(world)]);
  const products = catalog.products.filter(p => p.storeWorld === world);
  return <EditorialHome world={world} products={products} social={social.filter(feature => products.some(p => p.slug === feature.productSlug))} unavailable={catalog.status === 'unavailable'}
    campaign={campaign && products.some(p => p.slug === campaign.productSlug) ? campaign : null} />;
}
