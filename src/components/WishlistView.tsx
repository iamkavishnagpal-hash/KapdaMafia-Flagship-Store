'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import { useWishlist } from '@/lib/commerce/wishlist';
import styles from './Journey.module.css';
const PAGE_SIZE = 8;
const productId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default function WishlistView() {
  const { ids, toggle, syncError } = useWishlist();
  const validIds = [...new Set(ids.filter(id => productId.test(id)))].slice(0,200);
  const [requestedPage, setPage] = useState(0);
  const [attempt, retry] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; products: Product[]; error: boolean }>({ key:'', products:[], error:false });
  const pages = Math.max(1, Math.ceil(validIds.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pages - 1);
  const key = validIds.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).join(',');
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch('/api/commerce/catalog-items?ids=' + encodeURIComponent(key), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error('Unavailable');
        const data = await response.json();
        if (!Array.isArray(data.products)) throw Error('Invalid response');
        setLoaded({ key, products: data.products, error: false });
      }).catch(() => { if (!controller.signal.aborted) setLoaded({ key, products:[], error:true }); });
    return () => controller.abort();
  }, [key, attempt]);
  const current = loaded.key === key ? loaded : null;
  return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA / SAVED</p><h1>Your wishlist</h1>
    {syncError && <p role="status">Wishlist sync failed. <Link href="/account">Review your account</Link>.</p>}
    {!key ? <div className={styles.panel}><h2>No saved pieces</h2><p>Save a piece from its product page to find it here.</p><Link className={styles.button} href="/collection">Explore collection ↗</Link></div> :
      !current ? <p role="status">Loading saved pieces…</p> :
      current.error ? <div role="status"><p>Saved pieces are temporarily unavailable.</p><button className={styles.secondary} onClick={() => { setLoaded({key:'',products:[],error:false}); retry(n => n + 1); }}>Try again</button></div> :
      key.split(',').map(id => {
        const p = current.products.find(product => product.id === id);
        const image = p?.variants[0]?.images.find(i => i.view === 'front');
        return <article className={styles.item} key={id}>
          {p && image && <Link href={'/product/' + p.slug} aria-label={p.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt="" loading="lazy" /></Link>}
          <div><h2>{p ? <Link href={'/product/' + p.slug}>{p.name}</Link> : 'Piece unavailable'}</h2>
            {p && <p>₹{p.price.toLocaleString('en-IN')}</p>}
            <button className={styles.secondary} onClick={() => toggle(id)}>Remove from wishlist</button></div>
        </article>;
      })}
    {pages > 1 && <nav className={styles.controls} aria-label="Wishlist pages">
      <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
      <span>Page {page + 1} of {pages}</span>
      <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
    </nav>}
  </div>;
}
