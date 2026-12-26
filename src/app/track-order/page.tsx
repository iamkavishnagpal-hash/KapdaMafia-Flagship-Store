'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from '@/components/Journey.module.css';
import JourneyHeader from '@/components/JourneyHeader';
import OrderProgress from '@/components/OrderProgress';
import CustomerRequest from '@/components/CustomerRequest';
import { isTracking, type Tracking } from '@/lib/commerce/tracking-result';
export default function TrackOrderPage() {
  const [orderId, setOrderId] = useState('');
  const [trackingToken, setTrackingToken] = useState('');
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    queueMicrotask(() => { try {
      const last = JSON.parse(sessionStorage.getItem('km_last_order') || 'null');
      if (last?.orderId && last?.trackingToken) { setOrderId(last.orderId); setTrackingToken(last.trackingToken); }
    } catch {} });
  }, []);
  async function search(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setData(null);
    try {
      const response = await fetch('/api/commerce/track', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: orderId.trim(), trackingToken: trackingToken.trim() }) });
      const result = await response.json();
      if (!response.ok) { setError(response.status === 404 ? 'Order reference not found.' : 'Tracking is unavailable. Check your reference and try again.'); return; }
      if (!isTracking(result.data)) { setError('Tracking details are unavailable. Please try again.'); return; }
      setData(result.data);
    } catch { setError('Unable to connect. Please try again.'); } finally { setBusy(false); }
  }
  return <div className={styles.wrap}><JourneyHeader stage="tracking" title="Track your order" />
    <div className={styles.columns}><form className={styles.form} onSubmit={search}><h2>Order reference</h2>
      <p>Enter the order ID and private tracking reference supplied at checkout.</p>
      <label>Order ID<input required value={orderId} onChange={e => { setOrderId(e.target.value); setData(null); setError(''); }} /></label>
      <label>Private tracking reference<input required type="password" autoComplete="off" value={trackingToken} onChange={e => { setTrackingToken(e.target.value); setData(null); setError(''); }} /></label>
      {error && <p role="alert">{error}</p>}<button className={styles.button} disabled={busy}>{busy ? 'Searching…' : 'Find order'}</button>
      {trackingToken && <button type="button" className={styles.secondary} onClick={() => { setTrackingToken(''); setData(null); try { sessionStorage.removeItem('km_last_order'); } catch {} }}>Clear private reference</button>}
      {trackingToken && <details><summary>View private reference to save securely</summary><p className={styles.secret}>{trackingToken}</p></details>}
    </form>{data && <aside className={styles.trackingPanel} aria-label="Order status" aria-live="polite"><h2>Order status</h2>
      <p className={styles.orderReference}>Order {data.orderId}</p>
      <p>Placed {new Date(data.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
      <OrderProgress status={data.status} />
      {data.shipment && <div className={styles.trackingItems}><h3>Shipment</h3><p>Reference: {data.shipment.reference}</p>
        {data.shipment.carrierUpdate && <p>Carrier update · {({
          in_transit: 'In transit', out_for_delivery: 'Out for delivery', delivered: 'Carrier reports delivery', exception: 'Delivery exception'
        })[data.shipment.carrierUpdate.status]} · {new Date(data.shipment.carrierUpdate.occurredAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>}
        {data.shipment.deliveredAt && <p>Delivered {new Date(data.shipment.deliveredAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>}
      </div>}
      <div className={styles.trackingItems}><h3>Order details</h3>
      {data.items.map((i,n) => <p key={n}>{i.title} × {i.quantity}</p>)}<strong>Total ₹{(data.total / 100).toLocaleString('en-IN')}</strong></div>
    </aside>}</div>{data && <CustomerRequest key={data.orderId} orderId={orderId.trim()} trackingToken={trackingToken.trim()} />}<Link className={styles.secondary} href="/collection">Return to collection</Link>
  </div>;
}
