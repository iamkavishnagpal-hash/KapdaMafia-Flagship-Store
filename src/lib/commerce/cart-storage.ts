import type { CartItem } from '@/context/CartContext';

export const MAX_CART_QUANTITY = 20;
export function parseStoredCart(raw: string | null, world: CartItem['storeWorld']): CartItem[] {
  try {
    const value: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    return value.filter((entry): entry is CartItem => {
      if (!entry || typeof entry !== 'object') return false;
      const item = entry as Partial<CartItem>;
      const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 2048;
      if (!text(item.id) || !text(item.productId) || !text(item.name) || !text(item.size) ||
          !text(item.category) || !text(item.image) || !/^(https:\/\/[^/]|\/(?!\/))/.test(item.image) || !Number.isFinite(item.price) || Number(item.price) < 0 ||
          !Number.isInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > MAX_CART_QUANTITY ||
          item.storeWorld !== world || (item.variantId !== undefined && !text(item.variantId)) || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    }).slice(0, 50);
  } catch { return []; }
}
