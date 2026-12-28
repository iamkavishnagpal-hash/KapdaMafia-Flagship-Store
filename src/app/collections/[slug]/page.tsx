import StudyStore from '@/components/study/StudyStore';
import { getLiveStorefrontData } from '@/lib/os-db/storefront-data';

export const dynamic = 'force-dynamic';

export default async function CollectionStudy({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products, cms } = await getLiveStorefrontData();
  return <StudyStore page="collection" slug={slug} initialCatalog={products} initialCms={cms} />;
}
