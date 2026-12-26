'use client';
import { useSyncExternalStore } from 'react';
import type { CartItem } from '@/context/CartContext';
import { MAX_CART_QUANTITY, parseStoredCart } from './cart-storage';

const key = 'km_saved_cart';
const event = 'km_saved_cart_changed';
const snapshot = () => { try { return localStorage.getItem(key) || '[]'; } catch { return '[]'; } };
const subscribe = (fn: () => void) => {
  window.addEventListener('storage', fn); window.addEventListener(event, fn);
  return () => { window.removeEventListener('storage', fn); window.removeEventListener(event, fn); };
};
function parse(raw: string): CartItem[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return (['clothing','shoes'] as const).flatMap(world => parseStoredCart(JSON.stringify(value.filter(item => item?.storeWorld === world)), world));
  } catch { return []; }
}
function write(items: CartItem[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(items)); window.dispatchEvent(new Event(event)); return true; }
  catch { return false; }
}
export function saveCartItem(item: CartItem): number {
  const items = parse(snapshot());
  const index = items.findIndex(i => i.storeWorld === item.storeWorld && (item.variantId ? i.variantId === item.variantId : i.id === item.id));
  if (index < 0 && items.length >= 50) return 0;
  const quantity = Math.min(item.quantity, MAX_CART_QUANTITY - (index < 0 ? 0 : items[index].quantity));
  if (quantity < 1) return 0;
  if (index < 0) items.push({ ...item, quantity });
  else items[index] = { ...items[index], quantity: items[index].quantity + quantity };
  return write(items) ? quantity : 0;
}
export function removeSavedItem(id: string, quantity = Infinity): boolean {
  const items = parse(snapshot());
  if (!items.some(i => i.id === id)) return false;
  return write(items.flatMap(i => i.id !== id ? [i] : i.quantity > quantity ? [{ ...i, quantity: i.quantity - quantity }] : []));
}
export function useSavedCart() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => '[]');
  return parse(raw);
}
