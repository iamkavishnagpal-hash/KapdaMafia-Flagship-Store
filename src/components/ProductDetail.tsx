'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/lib/commerce/wishlist';
import styles from './ProductDetail.module.css';
export default function ProductDetail({ product, preview = false }: { product: Product; preview?: boolean }) {
  const { addToCart } = useCart();
  const { ids, toggle } = useWishlist();
  const [colorIndex, setColorIndex] = useState(0);
  const [size, setSize] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const [added, setAdded] = useState(false);
  const variant = product.variants[colorIndex];
  const selected = variant.sizes.find(s => s.size === size);
  const image = variant.images[imageIndex] || variant.images[0];
  const price = selected?.price ?? product.price;
  const add = () => {
    if (!selected?.variantId || selected.stock < 1) return;
    if (preview) { setAdded(true); return; }
    addToCart({ productId: product.id, variantId: selected.variantId, name: product.name, price,
      image: image.url, size, category: product.category, storeWorld: product.storeWorld || 'clothing' });
    setAdded(true);
  };
  return <div className={styles.wrap}>
    <nav aria-label="Breadcrumb" className={styles.crumb}><Link href="/">Home</Link> / <Link href="/collection">Collection</Link> / {product.name}</nav>
    <div className={styles.layout}>
      <section aria-label="Product photographs"><div className={styles.photo}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt={image.alt} />
      </div><div className={styles.thumbs}>{variant.images.map((m,i) => <button key={m.id} type="button" aria-label={'Show ' + m.view + ' photograph'} aria-pressed={i === imageIndex} onClick={() => setImageIndex(i)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.url} alt="" /></button>)}</div></section>
      <section className={styles.details}>
        <p className={styles.kicker}>KAPDA MAFIA / {product.category.toUpperCase()}</p>
        <h1>{product.name}</h1><p className={styles.price}>₹{price.toLocaleString('en-IN')}{!selected && product.variants.some(v => v.sizes.some(s => s.price !== product.price)) ? ' onwards' : ''}</p>
        <p>{product.description}</p>
        <fieldset><legend>Colour · {variant.colorName}</legend><div className={styles.options}>{product.variants.map((v,i) => <button key={v.id} aria-pressed={i === colorIndex} onClick={() => { setColorIndex(i); setSize(''); setImageIndex(0); setAdded(false); }}>{v.colorName}</button>)}</div></fieldset>
        <fieldset><legend>Select size</legend><div className={styles.options}>{variant.sizes.map(s => <button key={s.variantId || s.size} disabled={s.stock < 1} aria-pressed={size === s.size} onClick={() => { setSize(s.size); setAdded(false); }}>{s.size}</button>)}</div></fieldset>
        <button className={styles.save} aria-pressed={ids.includes(product.id)} onClick={() => toggle(product.id)}>{ids.includes(product.id) ? 'Saved to wishlist' : 'Save to wishlist'}</button>
        <button className={styles.add} disabled={!selected?.variantId || selected.stock < 1} onClick={add}>Add to bag</button>
        {added && <p role="status">{preview ? 'Design interaction verified.' : <>Added to your bag. <Link href="/cart">View bag ↗</Link></>}</p>}
        <div className={styles.spec}><h2>Fit & care</h2><p>Fit · {product.fit}</p>{product.gsm && <p>Fabric weight · {product.gsm} GSM</p>}{[...product.fabricDetails, ...product.careInstructions].map((d,i) => <p key={i}>{d}</p>)}</div>
      </section>
    </div>
  </div>;
}
