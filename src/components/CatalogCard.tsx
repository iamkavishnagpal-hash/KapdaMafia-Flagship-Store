'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import { useWishlist } from '@/lib/commerce/wishlist';
import { useCart } from '@/context/CartContext';
import { MAX_CART_QUANTITY } from '@/lib/commerce/cart-storage';
import { CompareToggle } from './CompareControls';
import styles from './CatalogCard.module.css';
import { responsiveMedia } from '@/lib/commerce/responsive-media';

export default function CatalogCard({ product, heading = 'h2', preview = false, compare = false }: { product: Product; heading?: 'h2' | 'h3'; preview?: boolean; compare?: boolean }) {
  const Heading = heading;
  const [back, setBack] = useState(false);
  const [added, setAdded] = useState(false);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const { ids, toggle } = useWishlist();
  const { addToCart, clothingItems, shoeItems } = useCart();
  const saved = ids.includes(product.id);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const frontImage = useRef<HTMLImageElement>(null);
  const reverseImage = useRef<HTMLImageElement>(null);
  const images = product.variants.flatMap(v => v.images);
  const front = images.find(i => i.view === 'front') || images[0];
  const reverse = images.find(i => i.view === 'back' && i.id !== front?.id);
  const frontReady = !!front && !failedImages.includes(front.url);
  const reverseReady = !!reverse && !failedImages.includes(reverse.url);
  const markFailed = (url: string) => setFailedImages(current => current.includes(url) ? current : [...current, url]);
  useEffect(() => {
    // An SSR image can fail before React attaches its error handler.
    const failed = [frontImage.current, reverseImage.current]
      .filter((image): image is HTMLImageElement => !!image && image.complete && image.naturalWidth === 0)
      .map(image => image.getAttribute('src'))
      .filter((url): url is string => !!url);
    if (failed.length) {
      setFailedImages(current => [...new Set([...current, ...failed])]);
      setBack(false);
    }
  }, [front?.url, reverse?.url]);
  const sizes = product.variants.flatMap(v => v.sizes);
  const prices = sizes.flatMap(s => typeof s.price === 'number' ? [s.price] : []);
  const from = prices.some(p => p !== product.price);
  const available = sizes.some(s => s.stock > 0);
  const choices = product.variants.flatMap(variant => variant.sizes.filter(s => s.stock > 0 && s.variantId)
    .map(size => ({ variant, size })));
  const quick = choices.length === 1 ? choices[0] : null;
  const inBag = quick ? [...clothingItems, ...shoeItems].find(item => item.variantId === quick.size.variantId)?.quantity || 0 : 0;
  const atLimit = !!quick && inBag >= Math.min(quick.size.stock, MAX_CART_QUANTITY);
  const quickAdd = () => {
    const image = quick?.variant.images.find(i => i.view === 'front') || quick?.variant.images[0];
    if (!quick?.size.variantId || !image || atLimit) return;
    addToCart({ productId: product.id, variantId: quick.size.variantId, name: product.name,
      price: quick.size.price ?? product.price, image: image.url, size: quick.size.size,
      category: product.category, storeWorld: product.storeWorld || 'clothing' });
    setAdded(true);
  };
  const href = '/product/' + product.slug + (product.storeWorld === 'shoes' ? '?world=shoes' : '');
  return <article className={styles.card} data-world={product.storeWorld} data-back={back}>
    <Link href={href} aria-label={product.name} className={styles.link}>
      <div className={styles.photo}
        onTouchStart={e => { const t=e.touches[0]; touch.current={x:t.clientX,y:t.clientY}; }}
        onTouchEnd={e => {
          const start=touch.current; touch.current=null;
          if (!start || !reverseReady) return;
          const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
          if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) setBack(dx<0);
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {frontReady && <img ref={frontImage} src={front.url} {...responsiveMedia(front.url, "(max-width: 760px) 48vw, 25vw")} decoding="async" alt="" loading="lazy" className={styles.front} onError={() => { markFailed(front.url); setBack(false); }} />}
        {!frontReady && <span className={styles.mediaFallback} aria-hidden="true">Image unavailable</span>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {frontReady && reverseReady && <img ref={reverseImage} src={reverse.url} {...responsiveMedia(reverse.url, "(max-width: 760px) 48vw, 25vw")} decoding="async" alt="" loading="lazy" className={styles.reverse} onError={() => { markFailed(reverse.url); setBack(false); }} />}
      </div>
      <div className={styles.info}><Heading>{product.name}</Heading><span>{from ? 'From ' : ''}₹{product.price.toLocaleString('en-IN')}</span></div>
      <p className={styles.meta}>{product.variants.length > 1 ? product.variants.length + ' colours' : product.variants[0]?.colorName}
        {!available && <span> · Out of stock</span>}</p>
    </Link>
    {!preview && <button type="button" className={styles.wish} aria-pressed={saved}
      aria-label={(saved ? 'Remove ' : 'Save ') + product.name + (saved ? ' from wishlist' : ' to wishlist')}
      onClick={() => toggle(product.id)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6">
        <path d="M20.5 8.5c0 4.4-5 7.8-8.5 11-3.5-3.2-8.5-6.6-8.5-11A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 8.5 2.5Z" />
      </svg>
    </button>}
    {frontReady && reverseReady && <button type="button" className={styles.view} aria-pressed={back}
      aria-label={'Back view of ' + product.name} onClick={() => setBack(v => !v)}>{back ? 'Front view' : 'Back view'}</button>}
    {compare && !preview && <CompareToggle id={product.id} name={product.name} />}
    {!preview && quick && <div className={styles.quick}>
      {atLimit ? <Link href="/cart">Available quantity in bag</Link> : added ? <span role="status">Added · <Link href="/cart">View bag</Link></span> :
        <button type="button" onClick={quickAdd} aria-label={'Quick add ' + product.name + ', ' + quick.variant.colorName + ', size ' + quick.size.size}>Quick add · {quick.variant.colorName} / {quick.size.size} ↗</button>}
    </div>}
  </article>;
}
