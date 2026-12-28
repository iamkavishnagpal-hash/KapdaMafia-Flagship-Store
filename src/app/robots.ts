import type { MetadataRoute } from 'next';
import { previewEnvironment, siteOrigin } from '@/lib/commerce/seo';

export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots {
  if (previewEnvironment()) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/os', '/account', '/cart', '/checkout',
    '/track-order', '/wishlist', '/gateway', '/design-preview', '/try-on', '/ai-fit'] },
    sitemap: siteOrigin() + '/sitemap.xml' };
}
