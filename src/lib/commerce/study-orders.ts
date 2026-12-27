import { studyCatalog } from './study-catalog';

export type StudyItem = { id: string; size: string; quantity: number };
export type StudyOrder = {
  id: string; createdAt: string; items: StudyItem[]; subtotal: number;
  discount: number; coupon: string; total: number; method: 'prepaid' | 'cod';
};
const key = 'km-study-orders-v2';
export function readStudyOrders(): StudyOrder[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((o): o is StudyOrder =>
      !!o && typeof o.id === 'string' && o.id.startsWith('KM-DEMO-') &&
      Array.isArray(o.items) && Number.isFinite(o.total)) : [];
  } catch { return []; }
}
export function saveStudyOrder(order: StudyOrder) {
  // Only the simulated merchandise receipt is stored. Contact and address stay in memory.
  try { localStorage.setItem(key, JSON.stringify([order, ...readStudyOrders()].slice(0, 20))); } catch {}
}
export function studySubtotal(items: StudyItem[]) {
  return items.reduce((sum, item) => sum + (studyCatalog.find(p => p.id === item.id)?.price || 0) * item.quantity, 0);
}
export function studyDiscount(subtotal: number, coupon: string) {
  return coupon === 'MAFIA10' ? Math.round(subtotal * .1) : coupon === 'FLAT100' ? Math.min(100, subtotal) : 0;
}
export const studyMoney = (n: number) => '₹' + n.toLocaleString('en-IN');
