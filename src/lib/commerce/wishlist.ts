'use client';
import { useSyncExternalStore } from 'react';
const key = 'km_wishlist';
const event = 'km_wishlist_changed';
const snapshot = () => { try { return localStorage.getItem(key) || '[]'; } catch { return '[]'; } };
const subscribe = (fn: () => void) => { window.addEventListener('storage',fn); window.addEventListener(event,fn); return () => { window.removeEventListener('storage',fn); window.removeEventListener(event,fn); }; };
export function useWishlist() {
  const raw = useSyncExternalStore(subscribe,snapshot,() => '[]');
  let ids: string[] = [];
  try { const value = JSON.parse(raw); if (Array.isArray(value)) ids = value.filter(v => typeof v === 'string'); } catch {}
  const toggle = (id: string) => {
    try {
      const value: unknown = JSON.parse(snapshot());
      const current: string[] = Array.isArray(value) ? value.filter(v => typeof v === 'string') : [];
      localStorage.setItem(key,JSON.stringify(current.includes(id) ? current.filter(v => v !== id) : [...current,id]));
      window.dispatchEvent(new Event(event));
    } catch {}
  };
  return { ids, toggle };
}
