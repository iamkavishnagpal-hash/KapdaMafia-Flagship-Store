import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import EditorialHome from '@/components/EditorialHome';

export default async function HomePage() {
  const catalog = await readPublishedCatalog();
  return <EditorialHome products={catalog.products} unavailable={catalog.status === 'unavailable'} />;
}
