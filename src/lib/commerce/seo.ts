import type { Product } from '@/types/ecommerce';

export function siteOrigin(raw = process.env.NEXT_PUBLIC_SITE_URL) {
  try {
    const url = new URL(raw || 'https://kapdamafia.vercel.app');
    if (url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) return url.origin;
  } catch {}
  return 'https://kapdamafia.vercel.app';
}

export function productCanonical(product: Pick<Product, 'slug' | 'storeWorld'>, origin: string) {
  return origin + '/product/' + encodeURIComponent(product.slug) + (product.storeWorld === 'shoes' ? '?world=shoes' : '');
}

export function organizationStructuredData(origin: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': origin + '/#organization',
    name: 'Kapda Mafia',
    url: origin,
    logo: origin + '/brand/kapda-mafia-crest.jpg',
    subOrganization: { '@type': 'Organization', name: 'Shoes Mafia', url: origin + '/store/shoes' }
  };
}

export function productStructuredData(product: Product, origin: string) {
  const url = productCanonical(product, origin);
  const images = [...new Set(product.variants.flatMap(v => v.images.map(i => i.url)))];
  const offers = product.variants.flatMap(v => v.sizes.map(s => ({
    '@type': 'Offer', url, priceCurrency: 'INR', price: s.price ?? product.price,
    availability: 'https://schema.org/' + (s.stock > 0 ? 'InStock' : 'OutOfStock'),
    itemOffered: { '@type': 'Product', name: product.name + ' / ' + v.colorName + ' / ' + s.size }
  })));
  return { '@context': 'https://schema.org', '@type': 'Product', name: product.name,
    description: product.description, image: images, url,
    brand: { '@type': 'Brand', name: product.storeWorld === 'shoes' ? 'Shoes Mafia' : 'Kapda Mafia' }, offers };
}

export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function previewEnvironment() {
  return process.env.VERCEL_ENV === 'preview' || process.env.VERCEL_ENV === 'development' || process.env.NODE_ENV === 'development';
}
