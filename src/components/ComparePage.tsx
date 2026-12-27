'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import { useCompare } from '@/lib/commerce/compare';
import ProductThumbnail from './ProductThumbnail';
import styles from './Compare.module.css';

export default function ComparePage() {
  const { ids, toggle, clear } = useCompare();
  const key = ids.join(',');
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ key: string; products: Product[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch('/api/commerce/catalog-items?ids=' + encodeURIComponent(key), { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error('Unavailable');
        const data = await response.json();
        if (!Array.isArray(data.products)) throw Error('Invalid response');
        setResult({ key, products: data.products, error: false });
      }).catch(() => { if (!controller.signal.aborted) setResult({ key, products: [], error: true }); });
    return () => controller.abort();
  }, [key, attempt]);
  const current = result?.key === key ? result : null;
  return <section className={styles.page}>
    <p>SHOP / COMPARISON</p><h1>Compare pieces</h1>
    <p>Review the details of up to three pieces side by side.</p>
    <Link href="/collection">Back to collection</Link>
    {!key ? <p>No pieces selected. Choose Compare on a collection card to begin.</p> :
      !current ? <p role="status">Loading pieces…</p> :
      current.error ? <div role="status"><p>Comparison is temporarily unavailable.</p>
        <button type="button" onClick={() => { setResult(null); retry(n => n + 1); }}>Try again</button></div> :
      <div className={styles.grid} role="region" aria-label="Compare product details" tabIndex={0}>{ids.map(id => {
        const p = current.products.find(product => product.id === id);
        const image = p?.variants[0]?.images.find(i => i.view === 'front') || p?.variants[0]?.images[0];
        const sizes = p?.variants.flatMap(v => v.sizes);
        const available = sizes?.filter(s => s.stock > 0).map(s => s.size) || [];
        const prices = sizes?.map(s => s.price ?? p!.price) || [];
        const price = (n: number) => '₹' + n.toLocaleString('en-IN');
        return <article className={styles.piece} key={id}>
          {image ? <ProductThumbnail src={image.url} className={styles.placeholder} /> : <div className={styles.placeholder}>No image</div>}
          <h2>{p ? <Link href={'/product/' + p.slug + (p.storeWorld === 'shoes' ? '?world=shoes' : '')}>{p.name}</Link> : 'Piece unavailable'}</h2>
          {p && <dl>
            <div><dt>Price</dt><dd>{prices.length && Math.min(...prices) !== Math.max(...prices) ? 'From ' : ''}{price(prices.length ? Math.min(...prices) : p.price)}</dd></div>
            <div><dt>Fit</dt><dd>{p.fit || 'Not listed'}</dd></div>
            <div><dt>Colours</dt><dd>{p.variants.map(v => v.colorName).join(', ') || 'Not listed'}</dd></div>
            <div><dt>Available sizes</dt><dd>{[...new Set(available)].join(', ') || 'Out of stock'}</dd></div>
            <div><dt>Materials</dt><dd>{p.fabricDetails.join(' · ') || 'Not listed'}</dd></div>
          </dl>}
          <button type="button" onClick={() => toggle(id)} aria-label={'Remove ' + (p?.name || 'unavailable piece')}>Remove</button>
        </article>;
      })}</div>}
    {!!key && <button type="button" onClick={clear}>Clear comparison</button>}
  </section>;
}
