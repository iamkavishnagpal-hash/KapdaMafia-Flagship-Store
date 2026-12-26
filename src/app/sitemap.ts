import type { MetadataRoute } from 'next';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import { previewEnvironment, productCanonical, siteOrigin } from '@/lib/commerce/seo';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (previewEnvironment()) return [];
  const origin = siteOrigin();
  const { products } = await readPublishedCatalog();
  return ['/', '/store/clothing', '/store/shoes', '/collection?world=clothing', '/collection?world=shoes']
    .map(path => ({ url: origin + path })).concat(products.map(product => ({ url: productCanonical(product, origin) })));
}
