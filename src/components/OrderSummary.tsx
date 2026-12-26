import Link from 'next/link';
import type { CartItem } from '@/context/CartContext';
import styles from './OrderSummary.module.css';

const rupees = (value: number) => '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export default function OrderSummary({ items, shippingPaise }: { items: CartItem[]; shippingPaise?: number }) {
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  return <aside className={styles.summary} aria-labelledby="order-summary-title">
    <div className={styles.heading}><h2 id="order-summary-title">Order summary</h2><Link href="/cart">Edit bag</Link></div>
    {items.length ? <ul className={styles.items}>{items.map(item => <li key={item.id}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.image} alt="" />
      <div><strong>{item.name}</strong><span>Size {item.size} · Qty {item.quantity}</span></div>
      <span className={styles.amount}>{rupees(item.price * item.quantity)}</span>
    </li>)}</ul> : <p className={styles.note}>Your bag is empty.</p>}
    {items.length > 0 && <dl className={styles.totals}>
      <div><dt>Estimated subtotal</dt><dd>{rupees(subtotal / 100)}</dd></div>
      <div><dt>Shipping</dt><dd>{shippingPaise === undefined ? 'To be confirmed' : rupees(shippingPaise / 100)}</dd></div>
      {shippingPaise !== undefined && <div className={styles.total}><dt>Estimated total</dt><dd>{rupees((subtotal + shippingPaise) / 100)}</dd></div>}
    </dl>}
    <p className={styles.note}>Final pricing and availability are confirmed by the store at checkout.</p>
  </aside>;
}
