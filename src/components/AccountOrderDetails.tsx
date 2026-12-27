'use client';
import { useEffect, useRef, useState } from 'react';
import { isTracking, type Tracking } from '@/lib/commerce/tracking-result';
import OrderStatusDetails from './OrderStatusDetails';
import styles from './Journey.module.css';

export default function AccountOrderDetails({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function load() {
    if (data || busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/account/order', { method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId }) });
      const result = await response.json();
      if (!response.ok || !isTracking(result.data) || result.data.orderId !== orderId) throw Error('Unavailable');
      if (!controller.signal.aborted) setData(result.data);
    } catch { if (!controller.signal.aborted) setError('Unable to load this order. Please try again.'); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  function toggle() {
    setOpen(!open);
    if (!open) void load();
  }
  return <>
    <button type="button" className={styles.secondary} aria-expanded={open}
      aria-label={(open ? 'Hide tracking for order ' : 'View tracking for order ') + orderId} onClick={toggle}>
      {open ? 'Hide tracking' : 'View tracking'}
    </button>
    {open && <section className={styles.trackingItems} aria-label="Linked order tracking">
      {busy && <p role="status">Loading tracking…</p>}
      {error && <><p role="alert">{error}</p><button type="button" className={styles.secondary}
        onClick={() => void load()}>Retry tracking</button></>}
      {data && <OrderStatusDetails data={data} />}
    </section>}
  </>;
}
