import { notFound } from 'next/navigation';
import Link from 'next/link';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import ProductDetail from '@/components/ProductDetail';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalog = await readPublishedCatalog();
  if (catalog.status !== 'ready') return <main className="min-h-screen bg-[#080808] p-8 pt-32 text-white"><h1 className="text-2xl">Catalog temporarily unavailable</h1><Link href="/shop" className="underline">Return to shop</Link></main>;
  const product = catalog.products.find(p => p.slug === slug);
  if (!product) notFound();
  return <ProductDetail product={product} />;
}
