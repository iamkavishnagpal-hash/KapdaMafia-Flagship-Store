import type { CartItem } from '@/context/CartContext';
import { parseStoredCart } from './cart-storage';

const key = 'km_buy_now';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function saveBuyNow(item: Omit<CartItem, 'id' | 'quantity'>): boolean {
  if (!item.variantId || !uuid.test(item.variantId)) return false;
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...item, id: item.variantId, quantity: 1 }));
    return true;
  } catch { return false; }
}

export function readBuyNow(): CartItem | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<CartItem>;
    if (value.storeWorld !== 'clothing' && value.storeWorld !== 'shoes') return null;
    const item = parseStoredCart(JSON.stringify([value]), value.storeWorld)[0];
    return item?.variantId && uuid.test(item.variantId) && item.quantity === 1 ? item : null;
  } catch { return null; }
}

export function clearBuyNow() { try { sessionStorage.removeItem(key); } catch {} }
