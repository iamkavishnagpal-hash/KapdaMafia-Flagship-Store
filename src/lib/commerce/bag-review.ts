import type { CartItem } from '@/context/CartContext';
import type { Product } from '@/types/ecommerce';

export function reviewBag(items: CartItem[], products: Product[]) {
  const prices: Record<string, number> = {};
  const unavailable: string[] = [];
  const changed: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const product = products.find(p => p.id === item.productId && p.storeWorld === item.storeWorld);
    const size = product?.variants.flatMap(v => v.sizes).find(s => s.variantId === item.variantId && !!item.variantId);
    if (!size || !item.variantId || seen.has(item.variantId) || size.size !== item.size ||
      size.stock < item.quantity || typeof size.price !== 'number' || !Number.isFinite(size.price)) {
      unavailable.push(item.id);
      continue;
    }
    seen.add(item.variantId);
    prices[item.id] = size.price;
    if (Math.round(size.price * 100) !== Math.round(item.price * 100)) changed.push(item.id);
  }
  return { prices, unavailable, changed };
}
