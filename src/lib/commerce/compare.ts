'use client';
import { useSyncExternalStore } from 'react';

const key = 'km_compare';
const event = 'km_compare_changed';
const empty = '[]';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const snapshot = () => { try { return localStorage.getItem(key) || empty; } catch { return empty; } };
const subscribe = (notify: () => void) => {
  window.addEventListener('storage', notify);
  window.addEventListener(event, notify);
  return () => { window.removeEventListener('storage', notify); window.removeEventListener(event, notify); };
};
export function compareIds(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && uuid.test(id)))].slice(0, 3) : [];
  } catch { return []; }
}
export function useCompare() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => empty);
  const ids = compareIds(raw);
  const update = (id?: string) => {
    const current = compareIds(snapshot());
    const next = !id ? [] : !uuid.test(id) ? current : current.includes(id)
      ? current.filter(item => item !== id) : [...current, id].slice(0, 3);
    try { localStorage.setItem(key, JSON.stringify(next)); window.dispatchEvent(new Event(event)); } catch {}
  };
  return { ids, toggle: (id: string) => update(id), clear: () => update() };
}
