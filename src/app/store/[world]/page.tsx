import StudyStore from '@/components/study/StudyStore';
import { studyEnabled } from '@/lib/commerce/study-catalog';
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
export default async function StorePage({ params, searchParams }: { params: Promise<{ world: string }>; searchParams: Promise<Record<string,string|string[]|undefined>> }) {
  const { world } = await params;
  if (world !== 'clothing' && world !== 'shoes') notFound();
  if (studyEnabled() && (await searchParams).study === "1") return <StudyStore page="home" world={world}/>;
  const home = await readStorefrontHome(world);
  return <EditorialHome world={world} {...home} />;
}
