import { notFound, redirect } from 'next/navigation';
import { catalogCategories } from '@/lib/commerce/catalog-categories';
export default async function CategoryRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!catalogCategories.some(([id]) => id === slug)) notFound();
  redirect('/collection?category=' + encodeURIComponent(slug));
}
