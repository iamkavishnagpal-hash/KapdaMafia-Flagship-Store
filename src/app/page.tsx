import { readStorefrontHome } from '@/lib/commerce/storefront-home';
import EditorialHome from '@/components/EditorialHome';

export const dynamic = 'force-dynamic';
export default async function HomePage() {
  const home = await readStorefrontHome('clothing');
  return <EditorialHome {...home} />;
}
