'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import styles from '@/components/CartJourney.module.css';
import JourneyHeader from '@/components/JourneyHeader';
import { MAX_CART_QUANTITY } from '@/lib/commerce/cart-storage';

const money = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export default function CartPage() {
  const { clothingItems, shoeItems, removeFromCart, updateQuantity } = useCart();
  const items = [...clothingItems, ...shoeItems];
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  function remove(id: string, name: string) {
    removeFromCart(id); setRemoving(null); setMessage(name + ' removed from your bag.');
    requestAnimationFrame(() => heading.current?.focus());
  }
  return <div className={styles.wrap}>
    <JourneyHeader stage="bag" title="Your bag" />
    <h2 ref={heading} tabIndex={-1} className={styles.srOnly}>Bag contents</h2>
    <p className={styles.srOnly} role="status">{message}</p>
    {!items.length ? <section className={styles.empty}>
      <p className={styles.eyebrow}>YOUR BAG</p><h2>Nothing in your bag yet</h2>
      <p>Explore either collection and select a size to add a piece.</p>
      <div className={styles.actions}><Link href="/collection?world=clothing">Shop clothing ↗</Link>
        <Link href="/collection?world=shoes">Shop footwear ↗</Link></div>
    </section> : <>
      <div className={styles.columns}>
        <div className={styles.lines}>
          {(['clothing','shoes'] as const).map(world => {
            const group = world === 'clothing' ? clothingItems : shoeItems;
            if (!group.length) return null;
            return <section key={world} className={styles.group}>
              <h2>{world === 'clothing' ? 'Kapda Mafia' : 'Shoes Mafia'}</h2>
              {group.map(item => <article key={item.id} className={styles.line}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt="" loading="lazy" />
                <div className={styles.details}>
                  <h3>{item.name}</h3><p>Size {item.size}</p>
                  <p>{money(Math.round(item.price * 100))} each</p>
                  <div className={styles.controls}>
                    <div className={styles.stepper} aria-label={'Quantity for ' + item.name}>
                      <button type="button" aria-label={'Decrease quantity for ' + item.name} disabled={item.quantity <= 1}
                        onClick={() => { updateQuantity(item.id,-1); setMessage('Quantity updated for ' + item.name); }}>−</button>
                      <span aria-live="off">{item.quantity}</span>
                      <button type="button" aria-label={'Increase quantity for ' + item.name} disabled={item.quantity >= MAX_CART_QUANTITY}
                        onClick={() => { updateQuantity(item.id,1); setMessage('Quantity updated for ' + item.name); }}>+</button>
                    </div>
                    {removing === item.id ? <div className={styles.confirm}>
                      <button type="button" onClick={() => remove(item.id,item.name)}>Confirm remove</button>
                      <button type="button" onClick={() => setRemoving(null)}>Cancel</button>
                    </div> : <button type="button" className={styles.remove} onClick={() => setRemoving(item.id)}>Remove</button>}
                  </div>
                </div>
                <strong className={styles.price}>{money(Math.round(item.price * 100) * item.quantity)}</strong>
              </article>)}
            </section>;
          })}
          <Link className={styles.continue} href="/collection">Continue shopping ↗</Link>
        </div>
        <aside className={styles.summary} aria-labelledby="bag-summary">
          <p className={styles.eyebrow}>YOUR SELECTION</p><h2 id="bag-summary">Bag summary</h2>
          <dl><div><dt>Pieces</dt><dd>{count}</dd></div><div><dt>Estimated subtotal</dt><dd>{money(subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>At checkout</dd></div></dl>
          <p>Price and availability are confirmed by the store at checkout.</p>
          <Link className={styles.checkout} href="/checkout">Continue to checkout ↗</Link>
        </aside>
      </div>
      <div className={styles.dock} data-cart-dock aria-label="Checkout summary">
        <div><small>Estimated subtotal</small><strong>{money(subtotal)}</strong></div>
        <Link href="/checkout">Continue to checkout ↗</Link>
      </div>
    </>}
  </div>;
}
