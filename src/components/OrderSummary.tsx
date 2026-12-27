import Link from 'next/link';
import type { CartItem } from '@/context/CartContext';
import styles from './OrderSummary.module.css';
import ProductThumbnail from './ProductThumbnail';

const rupees = (value: number) => '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export default function OrderSummary({ items, shippingPaise, buyMode = false }: { items: CartItem[]; shippingPaise?: number; buyMode?: boolean }) {
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  const count = items.reduce((n, item) => n + item.quantity, 0);
  const content = <>
    <div className={styles.heading}><h2>Order summary</h2><Link href={buyMode ? '/collection' : '/cart'}>{buyMode ? 'Continue shopping' : 'Edit bag'}</Link></div>
    {items.length ? <ul className={styles.items}>{items.map(item => <li key={item.id}>
      <ProductThumbnail src={item.image} className={styles.thumbnail} />
      <div><strong>{item.name}</strong><span>Size {item.size} · Qty {item.quantity}</span></div>
      <span className={styles.amount}>{rupees(item.price * item.quantity)}</span>
    </li>)}</ul> : <p className={styles.note}>Your bag is empty.</p>}
    {items.length > 0 && <dl className={styles.totals}>
      <div><dt>Estimated subtotal</dt><dd>{rupees(subtotal / 100)}</dd></div>
      <div><dt>Shipping</dt><dd>{shippingPaise === undefined ? 'To be confirmed' : rupees(shippingPaise / 100)}</dd></div>
      {shippingPaise !== undefined && <div className={styles.total}><dt>Estimated total</dt><dd>{rupees((subtotal + shippingPaise) / 100)}</dd></div>}
    </dl>}
    <p className={styles.note}>Final pricing and availability are confirmed by the store at checkout.</p>
  </>;
  return <aside className={styles.summary} aria-label="Order summary">
    <div className={styles.desktop}>{content}</div>
    <details className={styles.mobile}>
      <summary><span>Order summary <small>· {count} {count === 1 ? 'piece' : 'pieces'}</small></span>
        <strong aria-label={shippingPaise === undefined ? 'Estimated subtotal' : 'Estimated total'}>{rupees((subtotal + (shippingPaise ?? 0)) / 100)}</strong></summary>
      {content}
    </details>
  </aside>;
}
