import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import WishlistView from '@/components/WishlistView';
export const dynamic = 'force-dynamic';
export default async function WishlistPage() {
  const catalog = await readPublishedCatalog();
  return <WishlistView products={catalog.products} />;
}
