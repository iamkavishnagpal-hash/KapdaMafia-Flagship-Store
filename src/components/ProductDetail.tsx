'use client';
import { useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Product } from '@/types/ecommerce';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/lib/commerce/wishlist';
import styles from './ProductDetail.module.css';
import ProductGallery from './ProductGallery';
import AskBellaButton from './AskBellaButton';
import SizeGuide from './SizeGuide';
import FootwearSizeGuide from './FootwearSizeGuide';
import { RecordProductView } from './RecentlyViewed';
import type { Measurement } from '@/lib/commerce/size-guide';
import { MAX_CART_QUANTITY } from '@/lib/commerce/cart-storage';
import { saveBuyNow } from '@/lib/commerce/buy-now';
import { readCheckoutRecovery } from '@/lib/commerce/checkout-recovery';
const subscribeHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
export default function ProductDetail({ product, preview = false, onPreviewAdd, previewGuide }: { product: Product; preview?: boolean; onPreviewAdd?: (size: string, price: number) => void; previewGuide?: Measurement[] }) {
  const ready = useSyncExternalStore(subscribeHydration, clientReady, serverReady);
  const router = useRouter();
  const { addToCart, clothingItems, shoeItems } = useCart();
  const { ids, toggle, syncError } = useWishlist();
  const [colorIndex, setColorIndex] = useState(0);
  const [size, setSize] = useState('');
  const [imageIndex, setImageIndex] = useState(0);
  const [added, setAdded] = useState(false);
  const [previewSaved, setPreviewSaved] = useState(false);
  const [buyError, setBuyError] = useState(false);
  const sizePicker = useRef<HTMLFieldSetElement>(null);
  const variant = product.variants[colorIndex];
  const selected = variant.sizes.find(s => s.size === size);
  const image = variant.images[imageIndex] || variant.images[0];
  const price = selected?.price ?? product.price;
  const atLimit = !!selected?.variantId && [...clothingItems, ...shoeItems].some(
    item => item.variantId === selected.variantId && item.quantity >= Math.min(selected.stock, MAX_CART_QUANTITY)
  );
  const item = () => selected?.variantId && selected.stock > 0 ? ({
    productId: product.id, variantId: selected.variantId, name: product.name, price,
    image: image.url, size, category: product.category, storeWorld: product.storeWorld || 'clothing'
  } as const) : null;
  const add = () => {
    const chosen = item();
    if (!chosen) return;
    if (preview) { setAdded(true); onPreviewAdd?.(size, price); return; }
    addToCart(chosen);
    setAdded(true);
  };
  const buy = () => {
    const chosen = item();
    if (!chosen) return;
    const recovery = readCheckoutRecovery();
    if (recovery) { router.push(recovery.mode === 'buy' ? '/checkout?buy=1' : '/checkout'); return; }
    if (!saveBuyNow(chosen)) { setBuyError(true); return; }
    router.push('/checkout?buy=1');
  };
  return <div className={styles.wrap} aria-busy={!ready}>
    {!preview && <RecordProductView id={product.id} />}
    <nav aria-label="Breadcrumb" className={styles.crumb}><Link href={product.storeWorld === 'shoes' ? '/store/shoes' : '/store/clothing'}>Home</Link> / <Link href={'/collection?world=' + (product.storeWorld === 'shoes' ? 'shoes' : 'clothing')}>Collection</Link> / {product.name}</nav>
    <div className={styles.layout}>
      <ProductGallery images={variant.images} index={imageIndex} onIndex={setImageIndex} />
      <section className={styles.details}>
        <p className={styles.kicker}>{product.storeWorld === 'shoes' ? 'SHOES MAFIA' : 'KAPDA MAFIA'} / {product.category.toUpperCase()}</p>
        <h1>{product.name}</h1><p className={styles.price}>₹{price.toLocaleString('en-IN')}{!selected && product.variants.some(v => v.sizes.some(s => s.price !== product.price)) ? ' onwards' : ''}</p>
        <p className={styles.description}>{product.description}</p>
        <fieldset disabled={!ready}><legend>Colour · {variant.colorName}</legend><div className={styles.options}>{product.variants.map((v,i) => <button key={v.id} aria-pressed={i === colorIndex} onClick={() => { setColorIndex(i); setSize(''); setImageIndex(0); setAdded(false); }}><span className={styles.swatch} aria-hidden="true" style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(v.colorHex) ? v.colorHex : undefined }} />{v.colorName}</button>)}</div></fieldset>
        <fieldset disabled={!ready} ref={sizePicker} tabIndex={-1}><legend>Select size</legend>
          {product.storeWorld !== 'shoes' ? <SizeGuide key={product.id} productId={product.id} availableSizes={variant.sizes.filter(s => s.stock > 0).map(s => s.size)}
            selectedSize={size} previewMeasurements={preview ? previewGuide : undefined} onSelect={s => { setSize(s); setAdded(false); }} /> :
            <FootwearSizeGuide key={product.id} productId={product.id} preview={preview}
              availableSizes={variant.sizes.filter(s => s.stock > 0).map(s => s.size)} onSelect={s => { setSize(s); setAdded(false); }} />}
          <div className={styles.options}>{variant.sizes.map(s => <button key={s.variantId || s.size} disabled={s.stock < 1} aria-pressed={size === s.size} onClick={() => { setSize(s.size); setAdded(false); }}>{s.size}{s.stock < 1 && <span className={styles.srOnly}> — out of stock</span>}</button>)}</div></fieldset>
        <div className={styles.purchase} data-product-dock={!preview ? true : undefined}>
          <span className={styles.dockPrice} aria-hidden="true">₹{price.toLocaleString('en-IN')}</span>
          <button className={styles.add} disabled={!ready || (!!selected && (selected.stock < 1 || atLimit || !selected.variantId))}
            onClick={() => {
              if (!selected) { sizePicker.current?.focus({ preventScroll: true }); sizePicker.current?.scrollIntoView({ block: 'center', behavior: 'instant' }); return; }
              add();
            }}>{selected ? 'Add to bag' : 'Select size'}</button>
        </div>
        {!preview && <button className={styles.buy} disabled={!ready || !selected?.variantId || selected.stock < 1} onClick={buy}>Buy now</button>}
        {buyError && <p role="alert">Buy now requires browser session storage. You can still use the bag.</p>}
        <button className={styles.save} disabled={!ready} aria-pressed={preview ? previewSaved : ids.includes(product.id)} onClick={() => preview ? setPreviewSaved(!previewSaved) : toggle(product.id)}>{(preview ? previewSaved : ids.includes(product.id)) ? 'Saved to wishlist' : 'Save to wishlist'}</button>
        {syncError && <p role="status">Wishlist sync failed. <Link href="/account">Review your account</Link>.</p>}
        {atLimit && <p role="status" className={styles.sizeHint}>The available quantity for this size is already in your bag.</p>}
        {!size && <p className={styles.sizeHint}>Select a size to add this piece to your bag.</p>}
        {added && <p role="status">{preview ? 'Design interaction verified.' : <>Added to your bag. <Link href="/cart">View bag ↗</Link></>}</p>}
        {!preview && <div className={styles.help}><AskBellaButton>Ask Bella about sizing</AskBellaButton>
          <Link className={styles.save} href={'/support?topic=product&product=' + product.slug}>Ask about this piece ↗</Link></div>}
        <div className={styles.spec}><h2>Fit & care</h2><p>Fit · {product.fit}</p>{product.gsm && <p>Fabric weight · {product.gsm} GSM</p>}{[...product.fabricDetails, ...product.careInstructions].map((d,i) => <p key={i}>{d}</p>)}</div>
      </section>
    </div>
  </div>;
}
