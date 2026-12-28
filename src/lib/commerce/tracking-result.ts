export type Tracking = {
  orderId: string; status: string; createdAt: string; total: number;
  items: { title: string; quantity: number }[];
  shipment?: { reference: string; deliveredAt: string | null;
    carrierUpdate?: { status: 'in_transit' | 'out_for_delivery' | 'delivered' | 'exception'; occurredAt: string } | null } | null;
};

export function isTracking(value: unknown): value is Tracking {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<Tracking>;
  return typeof v.orderId === 'string' && typeof v.status === 'string' &&
    typeof v.createdAt === 'string' && Number.isFinite(Date.parse(v.createdAt)) &&
    Number.isSafeInteger(v.total) && Number(v.total) >= 0 && Array.isArray(v.items) &&
    v.items.every(i => !!i && typeof i.title === 'string' && Number.isSafeInteger(i.quantity) && i.quantity > 0) &&
    (v.shipment == null || typeof v.shipment.reference === 'string' &&
      (v.shipment.deliveredAt === null || typeof v.shipment.deliveredAt === 'string' && Number.isFinite(Date.parse(v.shipment.deliveredAt))) &&
      (v.shipment.carrierUpdate == null || ['in_transit','out_for_delivery','delivered','exception'].includes(v.shipment.carrierUpdate.status) &&
        typeof v.shipment.carrierUpdate.occurredAt === 'string' && Number.isFinite(Date.parse(v.shipment.carrierUpdate.occurredAt))));
}
