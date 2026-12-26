'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import styles from '@/components/Journey.module.css';
type Config = { enabled: boolean; shippingPaise?: number };
type Pending = { key: string; trackingToken: string; items: { variantId: string; quantity: number }[]; address: Record<string,string>; expectedPaise: number };
function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
}
export default function CheckoutPage() {
  const { clothingItems, shoeItems, clothingTotal, shoeTotal, clearCart } = useCart();
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [privateReference, setPrivateReference] = useState('');
  const pending = useRef<Pending | null>(null);
  const items = [...clothingItems, ...shoeItems];
  const subtotal = Math.round((clothingTotal + shoeTotal) * 100);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/commerce/checkout', { signal: controller.signal }).then(r => r.json()).then(setConfig).catch(() => { if (!controller.signal.aborted) setConfig({ enabled: false }); });
    return () => controller.abort();
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config?.enabled || busy || !items.length) return;
    if (!pending.current) {
      if (items.some(i => !i.variantId)) { setError('Remove older bag items and select them again from the collection.'); return; }
      const form = new FormData(event.currentTarget);
      const address: Record<string,string> = {};
      for (const key of ['name','phone','line1','city','state','pincode']) address[key] = String(form.get(key) || '').trim();
      pending.current = { key: crypto.randomUUID(), trackingToken: newToken(),
        items: items.map(i => ({ variantId: i.variantId!, quantity: i.quantity })), address,
        expectedPaise: subtotal + (config.shippingPaise || 0) };
      setLocked(true);
    }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/commerce/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pending.current) });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409 || response.status === 400) { pending.current = null; setLocked(false); }
        setError(result.error === 'STOCK_UNAVAILABLE' ? 'A piece is no longer available. Please update your bag.' :
          result.error === 'PRICE_CHANGED' ? 'Pricing changed. Please refresh your bag before trying again.' :
          'Checkout could not be completed. Please try again.');
        return;
      }
      const id = result.data.orderId as string;
      if (!id) throw new Error('Invalid response');
      try { sessionStorage.setItem('km_last_order', JSON.stringify({ orderId: id, trackingToken: pending.current.trackingToken })); } catch {}
      setPrivateReference(pending.current.trackingToken);
      clearCart('clothing'); clearCart('shoes'); setOrderId(id);
    } catch { setError('Connection interrupted. Retry to check the same request without creating a duplicate.'); }
    finally { setBusy(false); }
  }
  if (orderId) return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA / ORDER</p><h1>Order received</h1>
    <div className={styles.panel}><h2>Reference</h2><p>{orderId}</p><p>Save this private tracking reference securely.</p><p className={styles.secret}>{privateReference}</p><Link className={styles.button} href="/track-order">Track order ↗</Link></div></div>;
  return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA / CHECKOUT</p><h1>Checkout</h1>
    {!config ? <p role="status">Checking checkout availability…</p> : !config.enabled ? <div className={styles.columns}>
      <section className={styles.form}><h2>Delivery details</h2><p role="status">Checkout is currently unavailable. Orders cannot be accepted until store services are connected.</p>
      <fieldset disabled>{['Full name','Phone number','Street address','City','State','PIN code'].map(label => <label key={label}>{label}<input disabled /></label>)}</fieldset>
      <button className={styles.button} disabled>Place order</button><Link className={styles.secondary} href="/cart">Return to bag</Link></section>
      <aside className={styles.panel}><h2>Order summary</h2>{items.length ? items.map(i => <p key={i.id}>{i.name} · {i.size} × {i.quantity}</p>) : <p>Your bag is empty.</p>}<p>Shipping and final total are confirmed when checkout is available.</p></aside>
    </div> :
    !items.length ? <section className={styles.panel}><h2>Your bag is empty</h2><Link className={styles.button} href="/collection">Explore collection ↗</Link></section> :
    <div className={styles.columns}><form onSubmit={submit} className={styles.form}>
      <h2>Delivery details</h2><fieldset disabled={locked}>
        {([['name','Full name','name'],['phone','Phone number','tel'],['line1','Street address','street-address'],['city','City','address-level2'],['state','State','address-level1'],['pincode','PIN code','postal-code']] as const).map(([key,label,auto]) =>
          <label key={key}>{label}<input name={key} autoComplete={auto} required maxLength={200} inputMode={key === 'pincode' ? 'numeric' : key === 'phone' ? 'tel' : 'text'} pattern={key === 'pincode' ? '[1-9][0-9]{5}' : undefined} /></label>)}
      </fieldset>
      <h2>Payment</h2><p>Cash on delivery</p>
      {error && <p role="alert">{error}</p>}
      <button className={styles.button} disabled={busy} type="submit">{busy ? 'Submitting…' : locked ? 'Retry same order' : 'Place order'}</button>
    </form><aside className={styles.panel}><h2>Order summary</h2>{items.map(i => <p key={i.id}>{i.name} · {i.size} × {i.quantity}</p>)}
      <p>Subtotal ₹{(subtotal / 100).toLocaleString('en-IN')}</p><p>Shipping ₹{((config.shippingPaise || 0) / 100).toLocaleString('en-IN')}</p>
      <strong>Total ₹{((subtotal + (config.shippingPaise || 0)) / 100).toLocaleString('en-IN')}</strong>
    </aside></div>}
  </div>;
}
