'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { addRecent, parseRecent } from '@/lib/commerce/recent-items';
import styles from './Collection.module.css';

const key = 'km_recent_products';
const event = 'km_recent_changed';
const snapshot = () => { try { return localStorage.getItem(key) || '[]'; } catch { return '[]'; } };
const subscribe = (fn: () => void) => {
  window.addEventListener('storage', fn); window.addEventListener(event, fn);
  return () => { window.removeEventListener('storage', fn); window.removeEventListener(event, fn); };
};
function write(ids: string[]) {
  try { localStorage.setItem(key, JSON.stringify(ids)); window.dispatchEvent(new Event(event)); } catch {}
}
export function RecordProductView({ id }: { id: string }) {
  useEffect(() => { write(addRecent(parseRecent(snapshot()), id)); }, [id]);
  return null;
}
type Piece = { id: string; slug: string; name: string; price: number; image?: { url: string; alt: string } };
export default function RecentlyViewed() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => '[]');
  const [loaded, setLoaded] = useState<{ key: string; products: Piece[] }>({ key: '', products: [] });
  useEffect(() => {
    const ids = parseRecent(raw);
    if (!ids.length) return;
    const controller = new AbortController();
    fetch('/api/commerce/catalog-items?ids=' + encodeURIComponent(ids.join(',')), { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!data || !Array.isArray(data.products)) return;
        const products: Piece[] = data.products.map((p: import('@/types/ecommerce').Product) => ({
          id: p.id, slug: p.slug, name: p.name, price: p.price,
          image: p.variants[0]?.images.find(i => i.view === 'front') || p.variants[0]?.images[0]
        }));
        setLoaded({ key: raw, products });
      }).catch(() => {});
    return () => controller.abort();
  }, [raw]);
  const products = loaded.key === raw ? loaded.products : [];
  const pieces = parseRecent(raw).flatMap(id => { const p = products.find(product => product.id === id); return p ? [p] : []; });
  if (!pieces.length) return null;
  return <section className={styles.recent} aria-labelledby="recent-title">
    <div className={styles.recentHeading}><h2 id="recent-title">Recently viewed</h2>
      <button type="button" onClick={() => write([])}>Clear history</button></div>
    <div className={styles.grid}>{pieces.map(p => <Link key={p.id} className={styles.card} href={'/product/' + p.slug}>
      <div className={styles.photo}>{p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image.url} alt={p.image.alt} loading="lazy" />
      )}</div><div className={styles.info}><h3>{p.name}</h3><span>₹{p.price.toLocaleString('en-IN')}</span></div>
    </Link>)}</div>
  </section>;
}
