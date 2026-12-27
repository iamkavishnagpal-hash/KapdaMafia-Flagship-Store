import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import type { Metadata } from 'next';
import { productCanonical, productStructuredData, safeJsonLd, siteOrigin } from '@/lib/commerce/seo';
import Link from 'next/link';
import { readPublishedProduct } from '@/lib/commerce/published-catalog';
import ProductDetail from '@/components/ProductDetail';
import ProductDiscovery from '@/components/ProductDiscovery';
import ProductReviewsSection from '@/components/ProductReviewsSection';
import { Suspense } from 'react';

export const dynamic = 'force-dynamic';
const readProduct = cache(async (slug: string) => {
  return readPublishedProduct(slug);
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await readProduct(slug);
  if (!product) return { title: 'Product | Kapda Mafia', robots: { index: false, follow: false } };
  const url = productCanonical(product, siteOrigin());
  const image = product.variants[0]?.images.find(i => i.view === 'front') || product.variants[0]?.images[0];
  const title = product.name + ' | ' + (product.storeWorld === 'shoes' ? 'Shoes Mafia' : 'Kapda Mafia');
  return { title, description: product.description.slice(0, 160), alternates: { canonical: url },
    openGraph: { title, description: product.description.slice(0, 160), url, type: 'website',
      ...(image ? { images: [{ url: image.url, alt: image.alt }] } : {}) } };
}


export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ world?: string }> }) {
  const { slug } = await params;
  const { status, product } = await readProduct(slug);
  if (status !== 'ready') return <main className="min-h-screen bg-[#080808] p-8 pt-32 text-white"><h1 className="text-2xl">Catalog temporarily unavailable</h1><Link href="/collection" className="underline">Return to shop</Link></main>;
  if (!product) notFound();
  const { world } = await searchParams;
  if (product.storeWorld === 'shoes' && world !== 'shoes') redirect('/product/' + slug + '?world=shoes');
  if (product.storeWorld !== 'shoes' && world === 'shoes') redirect('/product/' + slug);
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{
    __html: safeJsonLd(productStructuredData(product, siteOrigin()))
  }} /><ProductDetail product={product} />
    <Suspense fallback={null}><ProductReviewsSection productId={product.id} /></Suspense>
    <Suspense fallback={null}><ProductDiscovery product={product} /></Suspense>
  </>;
}
