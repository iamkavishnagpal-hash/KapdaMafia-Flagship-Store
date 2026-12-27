'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ProductThumbnail from '@/components/ProductThumbnail';
import { useCart } from '@/context/CartContext';
import styles from '@/components/CartJourney.module.css';
import JourneyHeader from '@/components/JourneyHeader';
import { MAX_CART_QUANTITY } from '@/lib/commerce/cart-storage';
import { useSavedCart, saveCartItem, removeSavedItem } from '@/lib/commerce/saved-cart';
import type { CartItem } from '@/context/CartContext';
import type { Product } from '@/types/ecommerce';
import { useBagReview } from '@/components/useBagReview';

const money = (paise: number) => '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export default function CartPage() {
  const { clothingItems, shoeItems, removeFromCart, updateQuantity, updateCartPrices, addToCart } = useCart();
  const saved = useSavedCart();
  const items = [...clothingItems, ...shoeItems];
  const { status: reviewStatus, review, retry } = useBagReview(items);
  const canCheckout = reviewStatus === 'ready' && items.length <= 50 && !review.unavailable.length && !review.changed.length;
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [restoring, setRestoring] = useState(false);
  const restoreLock = useRef(false);
  const restoreRequest = useRef<AbortController | null>(null);
  useEffect(() => () => restoreRequest.current?.abort(), []);
  const heading = useRef<HTMLHeadingElement>(null);
  function remove(id: string, name: string) {
    removeFromCart(id); setRemoving(null); setMessage(name + ' removed from your bag.');
    requestAnimationFrame(() => heading.current?.focus());
  }
  function save(item: CartItem) {
    const quantity = saveCartItem(item);
    if (!quantity) { setMessage('Could not save this piece. Your bag is unchanged.'); return; }
    updateQuantity(item.id, -quantity);
    setMessage(quantity === item.quantity ? item.name + ' saved for later.' : 'Some pieces were saved. The remainder stays in your bag.');
    requestAnimationFrame(() => heading.current?.focus());
  }
  async function restore(item: CartItem) {
    if (restoreLock.current || !item.variantId) return;
    restoreLock.current = true; setRestoring(true);
    const controller = new AbortController();
    restoreRequest.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('/api/commerce/catalog-items?ids=' + encodeURIComponent(item.productId), { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw Error('Catalogue unavailable');
      const data = await response.json() as { products: Product[] };
      const product = Array.isArray(data.products) ? data.products.find(p => p.id === item.productId && p.storeWorld === item.storeWorld) : undefined;
      const variant = product?.variants.find(v => v.sizes.some(s => s.variantId === item.variantId));
      const size = variant?.sizes.find(s => s.variantId === item.variantId);
      const image = variant?.images.find(i => i.view === 'front') || variant?.images[0];
      const existing = items.find(i => i.variantId === item.variantId)?.quantity || 0;
      const quantity = size ? Math.min(item.quantity, MAX_CART_QUANTITY - existing, size.stock - existing) : 0;
      if (!product || !size || !image || !Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(size.price)) {
        setMessage('This size is currently unavailable to add. Your saved item is unchanged.'); return;
      }
      if (!removeSavedItem(item.id, quantity)) { setMessage('Could not move this piece to your bag.'); return; }
      addToCart({ productId: product.id, variantId: item.variantId, name: product.name, price: size.price!,
        image: image.url, size: size.size, category: product.category, storeWorld: item.storeWorld }, quantity);
      setMessage(quantity < item.quantity ? 'Available pieces moved to your bag. The remainder stays saved.' : product.name + ' moved to your bag.');
    } catch { setMessage('Could not check current availability. Your saved item is unchanged.'); }
    finally { window.clearTimeout(timeout); restoreRequest.current = null; restoreLock.current = false; setRestoring(false); }
  }
  return <div className={styles.wrap}>
    <JourneyHeader stage="bag" title="Your bag" />
    <h2 ref={heading} tabIndex={-1} className={styles.srOnly}>Bag contents</h2>
    {message && <p className={styles.notice} role="status">{message}</p>}
    {!!items.length && <section className={styles.review} aria-label="Bag availability">
      {reviewStatus === 'loading' ? <p role="status">Checking current prices and availability…</p> :
        reviewStatus === 'failed' ? <><p role="status">Unable to check your bag. Please try again.</p><button onClick={retry}>Check again</button></> :
        items.length > 50 ? <p role="status">Checkout supports up to 50 different pieces. Remove some items to continue.</p> :
        <>
          {!!review.unavailable.length && <p role="status">Some sizes are unavailable in the requested quantity. Update or remove them to continue.</p>}
          {!!review.changed.length && <><p role="status">Prices have changed. Review the updated prices before continuing.</p>
            <ul>{items.filter(item => review.changed.includes(item.id)).map(item =>
              <li key={item.id}>{item.name} · {money(Math.round(item.price * 100))} → {money(Math.round(review.prices[item.id] * 100))}</li>)}</ul>
            <button onClick={() => { updateCartPrices(review.prices); setMessage('Current prices accepted.'); }}>Accept current prices</button></>}
          {review.unavailable.map(id => <p key={id}>{items.find(item => item.id === id)?.name} · Quantity unavailable</p>)}
        </>}
    </section>}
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
                <ProductThumbnail src={item.image} className={styles.thumbnail} lazy />
                <div className={styles.details}>
                  <h3>{item.name}</h3><p>Size {item.size}</p>
                  <p>{money(Math.round(item.price * 100))} each</p>
                  <div className={styles.controls}>
                    <div className={styles.stepper} aria-label={'Quantity for ' + item.name}>
                      <button type="button" aria-label={'Decrease quantity for ' + item.name} disabled={restoring || item.quantity <= 1}
                        onClick={() => { updateQuantity(item.id,-1); setMessage('Quantity updated for ' + item.name); }}>−</button>
                      <span aria-live="off">{item.quantity}</span>
                      <button type="button" aria-label={'Increase quantity for ' + item.name} disabled={restoring || item.quantity >= MAX_CART_QUANTITY}
                        onClick={() => { updateQuantity(item.id,1); setMessage('Quantity updated for ' + item.name); }}>+</button>
                    </div>
                    {removing === item.id ? <div className={styles.confirm}>
                      <button type="button" disabled={restoring} onClick={() => remove(item.id,item.name)}>Confirm remove</button>
                      <button type="button" disabled={restoring} onClick={() => setRemoving(null)}>Cancel</button>
                    </div> : <><button type="button" className={styles.remove} disabled={restoring} onClick={() => save(item)}>Save for later</button>
                      <button type="button" className={styles.remove} disabled={restoring} onClick={() => setRemoving(item.id)}>Remove</button></>}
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
          {canCheckout ? <Link className={styles.checkout} href="/checkout">Continue to checkout ↗</Link> :
            <span className={styles.blocked}>Checkout unavailable</span>}
        </aside>
      </div>
      <div className={styles.dock} data-cart-dock aria-label="Checkout summary">
        <div><small>Estimated subtotal</small><strong>{money(subtotal)}</strong></div>
        {canCheckout ? <Link href="/checkout">Continue to checkout ↗</Link> : <span className={styles.blocked}>Checkout unavailable</span>}
      </div>
    </>}
    {saved.length > 0 && <section className={styles.saved} aria-labelledby="saved-title">
      <p className={styles.eyebrow}>YOUR SELECTION</p><h2 id="saved-title">Saved for later</h2>
      <p>Prices and availability are confirmed at checkout.</p>
      {saved.map(item => <article key={item.id} className={styles.line}>
        <ProductThumbnail src={item.image} className={styles.thumbnail} lazy />
        <div className={styles.details}><h3>{item.name}</h3><p>Size {item.size} · Qty {item.quantity}</p>
          <p>{money(Math.round(item.price * 100))} each</p>
          <div className={styles.controls}>
            <button type="button" className={styles.remove} disabled={restoring || !item.variantId || items.some(i => i.variantId === item.variantId && i.quantity >= MAX_CART_QUANTITY)}
              onClick={() => void restore(item)}>{restoring ? 'Checking availability…' : 'Move to bag'}</button>
            {removing === 'saved-' + item.id ? <div className={styles.confirm}>
              <button type="button" disabled={restoring} onClick={() => { if (removeSavedItem(item.id)) setMessage(item.name + ' removed from saved items.'); setRemoving(null); }}>Confirm remove</button>
              <button type="button" disabled={restoring} onClick={() => setRemoving(null)}>Cancel</button>
            </div> : <button type="button" className={styles.remove} disabled={restoring} onClick={() => setRemoving('saved-' + item.id)}>Remove</button>}
          </div>
          {!item.variantId && <p>Visit the collection to select this size again.</p>}
        </div>
      </article>)}
    </section>}
  </div>;
}
