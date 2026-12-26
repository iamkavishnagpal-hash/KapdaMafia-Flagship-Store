'use client';
import { useSyncExternalStore } from 'react';

// Each consumer keeps the server snapshot through its own hydration boundary.
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
export function useHydrated() {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}
