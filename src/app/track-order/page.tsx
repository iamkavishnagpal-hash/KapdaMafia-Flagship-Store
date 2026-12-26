'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from '@/components/Journey.module.css';
import JourneyHeader from '@/components/JourneyHeader';
import OrderProgress from '@/components/OrderProgress';
type Tracking = { orderId: string; status: string; createdAt: string; total: number; items: { title: string; quantity: number }[] };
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
      setData(result.data);
    } catch { setError('Unable to connect. Please try again.'); } finally { setBusy(false); }
  }
  return <div className={styles.wrap}><JourneyHeader stage="tracking" title="Track your order" />
    <div className={styles.columns}><form className={styles.form} onSubmit={search}><h2>Order reference</h2>
      <p>Enter the order ID and private tracking reference supplied at checkout.</p>
      <label>Order ID<input required value={orderId} onChange={e => setOrderId(e.target.value)} /></label>
      <label>Private tracking reference<input required type="password" autoComplete="off" value={trackingToken} onChange={e => setTrackingToken(e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}<button className={styles.button} disabled={busy}>{busy ? 'Searching…' : 'Find order'}</button>
      {trackingToken && <button type="button" className={styles.secondary} onClick={() => setTrackingToken('')}>Clear private reference</button>}
      {trackingToken && <details><summary>View private reference to save securely</summary><p className={styles.secret}>{trackingToken}</p></details>}
    </form>{data && <aside className={styles.panel} role="status"><h2>Order status</h2><OrderProgress status={data.status} /><p>Order {data.orderId}</p>
      <p>Placed {new Date(data.createdAt).toLocaleDateString('en-IN')}</p>
      {data.items.map((i,n) => <p key={n}>{i.title} × {i.quantity}</p>)}<strong>₹{(data.total / 100).toLocaleString('en-IN')}</strong>
    </aside>}</div><Link className={styles.secondary} href="/collection">Return to collection</Link>
  </div>;
}
