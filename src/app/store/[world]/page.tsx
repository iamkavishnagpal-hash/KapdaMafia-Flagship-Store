import { notFound } from 'next/navigation';
import { readStorefrontHome } from '@/lib/commerce/storefront-home';
import EditorialHome from '@/components/EditorialHome';
import type { Metadata } from 'next';

export async function generateMetadata({ params }: { params: Promise<{ world: string }> }): Promise<Metadata> {
  const { world } = await params;
  if (world !== 'clothing' && world !== 'shoes') return {};
  return {
    title: world === 'clothing' ? 'Kapda Mafia | Indian Menswear Streetwear' : 'Shoes Mafia | Men’s Footwear',
    description: world === 'clothing'
      ? 'Explore Kapda Mafia, an Indian menswear streetwear label. Discover clothing, fits and available pieces in the collection.'
      : 'Explore Shoes Mafia men’s footwear. Browse sneakers and other available styles, colours and sizes.',
    alternates: { canonical: '/store/' + world }
  };
}

export const dynamic = 'force-dynamic';
export default async function StorePage({ params }: { params: Promise<{ world: string }> }) {
  const { world } = await params;
  if (world !== 'clothing' && world !== 'shoes') notFound();
  const home = await readStorefrontHome(world);
  return <EditorialHome world={world} {...home} />;
}
