import { record, token, uuid } from './checkout-server';

export function parseCheckoutInput(body: unknown) {
  if (!record(body) || !uuid(body.key) || !token(body.trackingToken) || !Array.isArray(body.items) ||
    body.items.length < 1 || body.items.length > 50 || !record(body.address) ||
    !Number.isSafeInteger(body.expectedPaise) || (body.expectedPaise as number) < 0) return null;
  const items: { variantId: string; quantity: number }[] = [];
  for (const item of body.items) {
    if (!record(item) || !uuid(item.variantId) || !Number.isInteger(item.quantity) ||
      (item.quantity as number) < 1 || (item.quantity as number) > 20) return null;
    items.push({ variantId: item.variantId, quantity: item.quantity as number });
  }
  items.sort((a,b) => a.variantId.localeCompare(b.variantId));
  if (new Set(items.map(i => i.variantId)).size !== items.length) return null;
  const address: Record<string,string> = {};
  for (const field of ['name','phone','line1','city','state','pincode']) {
    const value = body.address[field];
    if (typeof value !== 'string' || !value.trim() || value.length > 200) return null;
    address[field] = value.trim();
  }
  if (!/^[1-9][0-9]{5}$/.test(address.pincode) || !/^[+]?[0-9 ()-]{10,18}$/.test(address.phone)) return null;
  return { key: body.key, trackingToken: body.trackingToken, items, address, expectedPaise: body.expectedPaise as number };
}
