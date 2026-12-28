import StudyStore from '@/components/study/StudyStore';
import { getLiveStorefrontData } from '@/lib/os-db/storefront-data';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ProductStudy({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products, cms } = await getLiveStorefrontData();
  if (!products.some((p) => p.id === slug)) notFound();
  return <StudyStore page="product" slug={slug} initialCatalog={products} initialCms={cms} />;
}
