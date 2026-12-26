'use client';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import styles from '@/components/Journey.module.css';
import JourneyHeader from '@/components/JourneyHeader';
import { MAX_CART_QUANTITY } from '@/lib/commerce/cart-storage';
export default function CartPage() {
  const { clothingItems, shoeItems, clothingTotal, shoeTotal, removeFromCart, updateQuantity } = useCart();
  const activeItems = [...clothingItems, ...shoeItems];
  const activeTotal = clothingTotal + shoeTotal;
  return <div className={styles.wrap}><JourneyHeader stage="bag" title="Your bag" />
    {!activeItems.length ? <div className={styles.panel}><h2>Your bag is empty</h2><p>Explore the collection to find your next piece.</p><Link className={styles.button} href="/collection">Explore collection ↗</Link></div> :
      <div className={styles.columns}><div>{activeItems.map(item => <article key={item.id} className={styles.item}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.image} alt="" /><div><h2>{item.name}</h2><p>Size {item.size} · ₹{item.price.toLocaleString('en-IN')}</p>
        <div className={styles.controls}><button aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => updateQuantity(item.id,-1)}>−</button><span>{item.quantity}</span><button aria-label="Increase quantity" disabled={item.quantity >= MAX_CART_QUANTITY} onClick={() => updateQuantity(item.id,1)}>+</button><button onClick={() => removeFromCart(item.id)}>Remove</button></div></div>
      </article>)}</div><aside className={styles.panel}><h2>Bag summary</h2><p>Estimated subtotal</p><strong>₹{activeTotal.toLocaleString('en-IN')}</strong><p>Final pricing and availability are confirmed at checkout.</p><Link className={styles.button} href="/checkout">Continue to checkout ↗</Link></aside></div>}
  </div>;
}
