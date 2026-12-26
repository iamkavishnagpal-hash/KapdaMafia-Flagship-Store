import type { Product } from '@/types/ecommerce';

export function normalizeCatalogQuery(value: unknown): string {
  return (typeof value === 'string' ? value : '').trim().replace(/\s+/g, ' ').slice(0, 100);
}

export function matchesCatalogQuery(product: Product, query: string): boolean {
  const terms = normalizeCatalogQuery(query).toLocaleLowerCase('en-IN').split(' ').filter(Boolean);
  const text = [product.name, product.category, product.fit, product.description,
    ...product.variants.map(variant => variant.colorName)].join(' ').toLocaleLowerCase('en-IN');
  return terms.every(term => text.includes(term));
}
