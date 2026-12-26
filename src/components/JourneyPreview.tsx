'use client';
import { useState } from 'react';
import type { Product } from '@/types/ecommerce';
import EditorialHome from './EditorialHome';
import ProductDetail from './ProductDetail';
import OrderProgress from './OrderProgress';
import collection from './Collection.module.css';
import journey from './Journey.module.css';
import styles from './JourneyPreview.module.css';
const steps = ['Home','Collection','Product','Bag','Checkout','Tracking'] as const;
type Step = typeof steps[number];
export default function JourneyPreview({ product }: { product: Product }) {
  const [step, setStep] = useState<Step>('Home');
  const [size, setSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const go = (next: Step) => {
    if (['Bag','Checkout','Tracking'].includes(next) && !size) setSize('M');
    setStep(next); window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const heroProduct = { ...product, variants: product.variants.map(v => ({
    ...v, images: [{ ...v.images[0], id: 'hero-illustration', view: 'hero' as const }, ...v.images]
  })) };
  return <div onClickCapture={e => {
    const link = (e.target as HTMLElement).closest('a');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    const target: Step | undefined = href === '/collection' ? 'Collection' : href.startsWith('/product/') ? 'Product' : href === '/cart' ? 'Bag' : href === '/' ? 'Home' : undefined;
    if (target) { e.preventDefault(); go(target); }
  }}>
    <aside className={styles.bar}>
      <strong>Local design preview · Illustration only</strong>
      <nav aria-label="Preview steps">{steps.map(s => <button key={s} aria-current={s === step ? 'step' : undefined} onClick={() => go(s)}>{s}</button>)}</nav>
    </aside>
    {step === 'Home' && <EditorialHome products={[heroProduct]} unavailable={false} />}
    {step === 'Collection' && <section className={collection.wrap}>
      <p className={collection.kicker}>KAPDA MAFIA / COLLECTION</p><h1>Shop the edit</h1>
      <div className={collection.filters}><span>All pieces</span><span>Featured</span></div>
      <button className={collection.card} onClick={() => go('Product')}>
        <div className={collection.photo}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={product.variants[0].images[0].url} alt="Illustrative garment front" />
          
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={collection.back} src={product.variants[0].images[1].url} alt="" /></div>
        <div className={collection.info}><h2>{product.name}</h2><span>₹{product.price.toLocaleString('en-IN')}</span></div>
      </button>
    </section>}
    {step === 'Product' && <ProductDetail product={product} preview previewGuide={[{size:'S',chestWidthCm:50,lengthCm:68},{size:'M',chestWidthCm:54,lengthCm:71}]} onPreviewAdd={(s) => { setSize(s); setQuantity(1); setStep('Bag'); window.scrollTo({ top: 0, behavior: 'instant' }); }} />}
    {step === 'Bag' && <section className={journey.wrap}><p className={journey.kicker}>KAPDA MAFIA / BAG</p><h1>Your bag</h1>
      <div className={journey.columns}><article className={journey.item}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={product.variants[0].images[0].url} alt="" /><div><h2>{product.name}</h2><p>Size {size} · ₹{product.price.toLocaleString('en-IN')}</p>
        <div className={journey.controls}><button onClick={() => setQuantity(q => Math.max(1,q-1))}>−</button><span>{quantity}</span><button onClick={() => setQuantity(q => Math.min(20,q+1))}>+</button></div></div>
      </article><aside className={journey.panel}><h2>Bag summary</h2><p>Illustrative subtotal</p><strong>₹{(product.price * quantity).toLocaleString('en-IN')}</strong>
        <button className={journey.button} onClick={() => go('Checkout')}>Continue to checkout ↗</button></aside></div>
    </section>}
    {step === 'Checkout' && <section className={journey.wrap}><p className={journey.kicker}>KAPDA MAFIA / CHECKOUT</p><h1>Checkout</h1>
      <div className={journey.columns}><div className={journey.form}><h2>Delivery details</h2>
        <fieldset disabled>{['Full name','Phone number','Street address','City','State','PIN code'].map(l => <label key={l}>{l}<input placeholder="Preview field" /></label>)}</fieldset>
        <h2>Payment</h2><p>Cash on delivery · Preview</p><button className={journey.button} onClick={() => go('Tracking')}>Preview tracking ↗</button>
      </div><aside className={journey.panel}><h2>Order summary</h2><p>{product.name} · {size} × {quantity}</p><p>Illustrative subtotal ₹{(product.price*quantity).toLocaleString('en-IN')}</p><p>Shipping depends on approved store settings.</p></aside></div>
    </section>}
    {step === 'Tracking' && <section className={journey.wrap}><p className={journey.kicker}>KAPDA MAFIA / ORDERS</p><h1>Track your order</h1>
      <div className={journey.columns}><div className={journey.form}><h2>Order reference</h2><p>Secure tracking uses your order ID and private reference.</p>
        <label>Order ID<input disabled placeholder="Preview field" /></label><label>Private tracking reference<input disabled placeholder="Preview field" /></label>
      </div><aside className={journey.panel}><h2>Order status preview</h2><OrderProgress status="processing" /><p>Illustrative status. Actual status comes from the secure order service.</p></aside></div>
    </section>}
  </div>;
}
