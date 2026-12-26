'use client';
import { useSyncExternalStore } from 'react';
const key = 'km_wishlist', ownerKey = 'km_wishlist_owner', event = 'km_wishlist_changed';
let syncQueue: Promise<unknown> = Promise.resolve();
const pendingKey = 'km_wishlist_pending';
type PendingChange = { key: string; owner: string; id: string; saved: boolean };
function pendingChanges(): PendingChange[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(pendingKey) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; }
}
function writePending(changes: PendingChange[]) { localStorage.setItem(pendingKey, JSON.stringify(changes)); }
export async function flushWishlist(owner: string) {
  for (const change of pendingChanges().filter(c => c.owner === owner)) {
    await accountRequest('wishlist_set', { id: change.id, saved: change.saved }, owner);
    writePending(pendingChanges().filter(c => c.key !== change.key));
  }
}

let syncError = false;
const snapshot = () => { try { return localStorage.getItem(key) || '[]'; } catch { return '[]'; } };
const subscribe = (fn: () => void) => { window.addEventListener('storage',fn); window.addEventListener(event,fn); return () => { window.removeEventListener('storage',fn); window.removeEventListener(event,fn); }; };
const notify = () => window.dispatchEvent(new Event(event));
export function wishlistIds(): string[] {
  try { const value: unknown = JSON.parse(snapshot()); return Array.isArray(value) ? value.filter(v => typeof v === 'string') : []; } catch { return []; }
}
export function wishlistOwner() { try { return localStorage.getItem(ownerKey); } catch { return null; } }
export function replaceWishlist(ids: string[], owner: string | null) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(new Set(ids)).slice(0,200)));
    if (owner) localStorage.setItem(ownerKey,owner); else localStorage.removeItem(ownerKey);
    syncError = false; notify();
  } catch {}
}
export async function accountRequest(action: string, data: unknown = {}, userId?: string) {
  const response = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, data, userId }) });
  const result = await response.json();
  if (!response.ok) throw Error('Account unavailable');
  return result.data;
}
export function useWishlist() {
  const raw = useSyncExternalStore(subscribe,snapshot,() => '[]');
  const error = useSyncExternalStore(subscribe,() => syncError,() => false);
  let ids: string[] = [];
  try { const value = JSON.parse(raw); if (Array.isArray(value)) ids = value.filter(v => typeof v === 'string'); } catch {}
  const toggle = (id: string) => {
    const current = wishlistIds(), saved = !current.includes(id), owner = wishlistOwner();
    const next = saved ? [...current,id].slice(0,200) : current.filter(v => v !== id);
    try { localStorage.setItem(key,JSON.stringify(next)); notify(); } catch { return; }
    if (owner) {
      try {
        const changes = pendingChanges().filter(c => !(c.owner === owner && c.id === id));
        writePending([...changes, { key: crypto.randomUUID(), owner, id, saved }]);
      } catch { syncError = true; notify(); return; }
      syncQueue = syncQueue.catch(() => {}).then(() => flushWishlist(owner))
        .then(() => { syncError = false; notify(); }, () => { syncError = true; notify(); });
    }
  };
  return { ids, toggle, syncError: error };
}
