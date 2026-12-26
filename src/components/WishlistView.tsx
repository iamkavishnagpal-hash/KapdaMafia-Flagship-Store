'use client';
import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import { useWishlist } from '@/lib/commerce/wishlist';
import styles from './Journey.module.css';
export default function WishlistView({ products }: { products: Product[] }) {
  const { ids, toggle, syncError } = useWishlist();
  const saved = products.filter(p => ids.includes(p.id));
  return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA / SAVED</p><h1>Your wishlist</h1>
    {syncError && <p role="status">Wishlist sync failed. <Link href="/account">Review your account</Link>.</p>}
    {saved.length ? saved.map(p => <article className={styles.item} key={p.id}><div><h2><Link href={'/product/' + p.slug}>{p.name}</Link></h2><button className={styles.secondary} onClick={() => toggle(p.id)}>Remove from wishlist</button></div></article>) :
    <div className={styles.panel}><h2>No saved pieces</h2><p>Save a piece from its product page to find it here.</p><Link className={styles.button} href="/collection">Explore collection ↗</Link></div>}
  </div>;
}
