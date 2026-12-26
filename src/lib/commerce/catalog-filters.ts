import type { Product } from '@/types/ecommerce';

export type CatalogFilters = { size?: string; color?: string; fit?: string; available?: string };

const clean = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 80) : '';

export function catalogFilterValues(input: CatalogFilters): CatalogFilters {
  return { size: clean(input.size), color: clean(input.color), fit: clean(input.fit),
    available: input.available === '1' ? '1' : '' };
}

export function matchesCatalogFilters(product: Product, filters: CatalogFilters): boolean {
  if (filters.fit && product.fit !== filters.fit) return false;
  if (!filters.size && !filters.color && !filters.available) return true;
  return product.variants.some(variant =>
    (!filters.color || variant.colorName === filters.color) &&
    variant.sizes.some(size => (!filters.size || size.size === filters.size) &&
      (!filters.available || size.stock > 0)));
}

export function catalogFilterOptions(products: Product[]) {
  const sorted = (values: string[]) => Array.from(new Set(values)).sort((a,b) =>
    a.localeCompare(b, 'en-IN', { numeric: true }));
  return {
    sizes: sorted(products.flatMap(p => p.variants.flatMap(v => v.sizes.map(s => s.size)))),
    colors: sorted(products.flatMap(p => p.variants.map(v => v.colorName))),
    fits: sorted(products.map(p => p.fit))
  };
}
