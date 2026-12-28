import StudyStore from '@/components/study/StudyStore';
import { getLiveStorefrontData } from '@/lib/os-db/storefront-data';

export const dynamic = 'force-dynamic';

export default async function TrackOrderPage() {
  const { products, cms } = await getLiveStorefrontData();
  return <StudyStore page="tracking" initialCatalog={products} initialCms={cms} />;
}
