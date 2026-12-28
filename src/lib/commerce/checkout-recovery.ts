export type CheckoutRecovery = {
  mode?: 'buy';
  method?: 'cod' | 'razorpay-test' | 'razorpay-live'; key: string; trackingToken: string; items: { variantId: string; quantity: number }[]; expectedPaise: number;
};
const storageKey = 'km_checkout_recovery';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function readCheckoutRecovery(): CheckoutRecovery | null {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<CheckoutRecovery>;
    if (typeof v.key !== 'string' || !uuid.test(v.key) || typeof v.trackingToken !== 'string' ||
      !/^[0-9a-f]{64}$/i.test(v.trackingToken) || !Number.isSafeInteger(v.expectedPaise) || Number(v.expectedPaise) < 0 ||
      !Array.isArray(v.items) || !v.items.length || v.items.length > 50 ||
      !v.items.every(i => i && typeof i.variantId === 'string' && uuid.test(i.variantId) &&
        Number.isInteger(i.quantity) && i.quantity >= 1 && i.quantity <= 20)) return null;
    if (v.method && v.method !== 'cod' && v.method !== 'razorpay-test' && v.method !== 'razorpay-live') return null;
    if (v.mode && v.mode !== 'buy') return null;
    return v as CheckoutRecovery;
  } catch { return null; }
}
export function saveCheckoutRecovery(value: CheckoutRecovery): boolean {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ ...(value.mode ? { mode: value.mode } : {}), method: value.method || 'cod', key: value.key, trackingToken: value.trackingToken,
      items: value.items, expectedPaise: value.expectedPaise }));
    return true;
  } catch { return false; }
}
export function clearCheckoutRecovery() { try { sessionStorage.removeItem(storageKey); } catch {} }
export function sameCheckoutItems(a: CheckoutRecovery['items'], b: { variantId?: string; quantity: number }[]) {
  const signature = (items: { variantId?: string; quantity: number }[]) =>
    items.map(i => String(i.variantId) + ':' + i.quantity).sort().join('|');
  return signature(a) === signature(b);
}
