'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { readStudyOrders } from '@/lib/commerce/study-orders';
import { studyMoney as money } from '@/lib/commerce/study-orders';
import styles from './StudyJourney.module.css';
import store from './StudyStore.module.css';

interface TrackedOrder {
  id: string;
  invoice_no: string;
  customer_name: string;
  fulfillment_status: string;
  payment_status: string;
  payment_mode: string;
  courier_name: string;
  tracking_no: string;
  grand_total: number;
  created_at: string;
  items: Array<{ name: string; size: string; qty: number; line_total: number }>;
}

export default function StudyTracking() {
  const [id, setId] = useState('');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  async function lookup(orderId: string) {
    const q = orderId.trim();
    if (!q) return;
    setLoading(true);
    setSearched(false);
    try {
      const res = await fetch('/api/storefront/track?orderId=' + encodeURIComponent(q));
      if (res.ok) {
        const data = await res.json();
        setOrder(data.order);
      } else {
        const local = readStudyOrders().find((o) => o.id.toUpperCase() === q.toUpperCase());
        if (local) {
          setOrder({
            id: local.id,
            invoice_no: local.id,
            customer_name: 'Customer',
            fulfillment_status: 'confirmed',
            payment_status: 'unverified',
            payment_mode: local.method,
            courier_name: '',
            tracking_no: '',
            grand_total: local.total,
            created_at: local.createdAt,
            items: local.items.map((x) => ({ name: x.id, size: x.size, qty: x.quantity, line_total: 0 })),
          });
        } else {
          setOrder(null);
        }
      }
    } catch {
      setOrder(null);
    } finally {
      setLoading(false);
      setSearched(true);
    }
  }

  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('order');
    let active = true;
    if (ref) {
      queueMicrotask(() => {
        if (!active) return;
        setId(ref);
        void lookup(ref);
      });
    }
    return () => { active = false; };
  }, []);

  return (
    <main className={store.section}>
      <div className={styles.tracking}>
        <p className={styles.demo}>Live Order & Dispatch Tracking</p>
        <h1>Track your order</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(id);
          }}
        >
          <label>
            Order / Invoice ID
            <input
              required
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                setSearched(false);
              }}
              placeholder="KM/26-27/0101 or ord_..."
            />
          </label>
          <button className={store.primary} disabled={loading}>
            {loading ? 'Searching…' : 'Find order'}
          </button>
        </form>
        {searched &&
          (order ? (
            <section className={styles.receipt} aria-label="Order status">
              <h2>Status: {order.fulfillment_status.toUpperCase()}</h2>
              <p>
                {order.invoice_no} · {new Date(order.created_at).toLocaleDateString('en-IN')}
              </p>
              <p>
                Payment: {order.payment_mode.toUpperCase()} ({order.payment_status.toUpperCase()})
              </p>
              {order.courier_name && (
                <p>
                  Courier: {order.courier_name} · AWB: <strong>{order.tracking_no || 'Pending'}</strong>
                </p>
              )}
              <div style={{ marginTop: 12 }}>
                {order.items.map((item, idx) => (
                  <div className={styles.lineItem} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }} key={idx}>
                    <div style={{ flex: 1 }}>
                      <strong style={{ display: 'block' }}>{item.name}</strong>
                      <small>
                        Size {item.size} · Qty {item.qty}
                      </small>
                    </div>
                    <b>{item.line_total ? money(item.line_total) : ''}</b>
                  </div>
                ))}
                <div className={styles.total} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                  <strong>Total</strong>
                  <strong>{money(order.grand_total)}</strong>
                </div>
              </div>
            </section>
          ) : (
            <p role="status">No order found with that reference. Check your Invoice/Order ID and try again.</p>
          ))}
        <Link href="/store/clothing">Return to store ↗</Link>
      </div>
    </main>
  );
}
