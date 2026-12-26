import { notFound } from 'next/navigation';
import { readStorefrontHome } from '@/lib/commerce/storefront-home';
import EditorialHome from '@/components/EditorialHome';

export const dynamic = 'force-dynamic';
export default async function StorePage({ params }: { params: Promise<{ world: string }> }) {
  const { world } = await params;
  if (world !== 'clothing' && world !== 'shoes') notFound();
  const home = await readStorefrontHome(world);
  return <EditorialHome world={world} {...home} showroomConcept={process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview'} />;
}
