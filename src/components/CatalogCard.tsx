'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import styles from './CatalogCard.module.css';

export default function CatalogCard({ product, heading = 'h2' }: { product: Product; heading?: 'h2' | 'h3' }) {
  const Heading = heading;
  const [back, setBack] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const images = product.variants.flatMap(v => v.images);
  const front = images.find(i => i.view === 'front') || images[0];
  const reverse = images.find(i => i.view === 'back' && i.id !== front?.id);
  const sizes = product.variants.flatMap(v => v.sizes);
  const prices = sizes.flatMap(s => typeof s.price === 'number' ? [s.price] : []);
  const from = prices.some(p => p !== product.price);
  const available = sizes.some(s => s.stock > 0);
  const href = '/product/' + product.slug + (product.storeWorld === 'shoes' ? '?world=shoes' : '');
  return <article className={styles.card} data-world={product.storeWorld} data-back={back}>
    <Link href={href} aria-label={product.name} className={styles.link}>
      <div className={styles.photo}
        onTouchStart={e => { const t=e.touches[0]; touch.current={x:t.clientX,y:t.clientY}; }}
        onTouchEnd={e => {
          const start=touch.current; touch.current=null;
          if (!start || !reverse) return;
          const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
          if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) setBack(dx<0);
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {front && <img src={front.url} alt="" loading="lazy" className={styles.front} />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {reverse && <img src={reverse.url} alt="" loading="lazy" className={styles.reverse} />}
      </div>
      <div className={styles.info}><Heading>{product.name}</Heading><span>{from ? 'From ' : ''}₹{product.price.toLocaleString('en-IN')}</span></div>
      <p className={styles.meta}>{product.variants.length > 1 ? product.variants.length + ' colours' : product.variants[0]?.colorName}
        {!available && <span> · Out of stock</span>}</p>
    </Link>
    {reverse && <button type="button" className={styles.view} aria-pressed={back}
      aria-label={'Back view of ' + product.name} onClick={() => setBack(v => !v)}>{back ? 'Front view' : 'Back view'}</button>}
  </article>;
}
