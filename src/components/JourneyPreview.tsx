'use client';

import { useState } from 'react';
import type { Product } from '@/types/ecommerce';
import EditorialHome from './EditorialHome';
import ProductDetail from './ProductDetail';
import CatalogCard from './CatalogCard';
import PreviewCheckout from './PreviewCheckout';
import OrderProgress from './OrderProgress';
import collection from './Collection.module.css';
import journey from './Journey.module.css';
import styles from './JourneyPreview.module.css';

const steps = ['Home','Collection','Product','Lookbook','Bag','Checkout','Tracking'] as const;
type Step = typeof steps[number];
type World = 'clothing' | 'shoes';
type BagItem = { id: string; size: string; quantity: number };

export default function JourneyPreview({ products }: { products: Product[] }) {
  const [step, setStep] = useState<Step>('Home');
  const [world, setWorld] = useState<World>('clothing');
  const [selected, setSelected] = useState(products[0].id);
  const [bag, setBag] = useState<BagItem[]>([]);
  const [coupon,setCoupon] = useState('');
  const [couponInput,setCouponInput] = useState('');
  const [tracking,setTracking] = useState('');
  const [found,setFound] = useState(false);
  const [status, setStatus] = useState('processing');
  const pieces = products.filter(p => p.storeWorld === world);
  const product = products.find(p => p.id === selected) || pieces[0];
  const go = (next: Step) => { setStep(next); window.scrollTo({ top:0, behavior:'instant' }); };
  const switchWorld = (next: World) => {
    setWorld(next); setSelected(products.find(p => p.storeWorld === next)!.id); go('Home');
  };
  const add = (size: string) => {
    setBag(items => {
      const existing = items.find(i => i.id === product.id && i.size === size);
      return existing ? items.map(i => i === existing ? {...i,quantity:Math.min(20,i.quantity+1)} : i) :
        [...items,{id:product.id,size,quantity:1}];
    });
    go('Bag');
  };
  const updateQuantity = (id: string, size: string, delta: number) => setBag(items => items
    .map(i => i.id === id && i.size === size ? {...i,quantity:Math.min(20,i.quantity+delta)} : i)
    .filter(i => i.quantity > 0));
  const total = bag.reduce((sum,item) => sum + (products.find(p => p.id === item.id)?.price || 0)*item.quantity,0);
  return <div className={styles.preview} onClickCapture={event => {
    const link = (event.target as HTMLElement).closest('a');
    if (!link) return;
    event.preventDefault();
    const href = new URL(link.getAttribute('href') || '/',window.location.origin);
    if (href.pathname.startsWith('/product/')) {
      const match = products.find(p => p.slug === href.pathname.split('/').pop());
      if (match) { setSelected(match.id); setWorld(match.storeWorld || 'clothing'); go('Product'); }
    } else if (href.pathname === '/collection') {
      const next = href.searchParams.get('world');
      if (next === 'clothing' || next === 'shoes') { setWorld(next); setSelected(products.find(p => p.storeWorld === next)!.id); }
      go('Collection');
    } else if (href.pathname === '/cart') go('Bag');
    else if (href.pathname === '/lookbook') go('Lookbook');
    else if (href.pathname === '/' || href.pathname.startsWith('/store/')) go('Home');
  }}>
    <aside className={styles.bar}>
      <strong>Local design study · Concept artwork · No purchases</strong>
      <div className={styles.tools}>
        <div role="group" aria-label="Preview storefront">
          {(['clothing','shoes'] as const).map(w => <button key={w} aria-pressed={world === w} onClick={() => switchWorld(w)}>{w === 'clothing' ? 'Kapda Mafia' : 'Shoes Mafia'}</button>)}
        </div>
        <nav aria-label="Preview steps">{steps.map(s => <button key={s} aria-current={s === step ? 'step' : undefined} onClick={() => go(s)}>{s}</button>)}</nav>
      </div>
    </aside>
    {step === 'Home' && <EditorialHome key={world} world={world} products={pieces} unavailable={false}
      campaign={{headline:world === 'clothing' ? 'Streetwear study' : 'Footwear study',
        description:'Illustrative campaign composition for design review.',
        imageUrl:world === 'clothing' ? '/media/hero-editorial-model.jpg' : '/media/flying-sneaker-3d.jpg',
        imageAlt:'Concept campaign artwork',productSlug:world === 'clothing' ? 'study-hoodie' : 'study-sneaker'}} />}
    {step === 'Collection' && <section className={collection.wrap}>
      <p className={collection.kicker}>{world === 'shoes' ? 'SHOES MAFIA' : 'KAPDA MAFIA'} / COLLECTION</p><h1>Shop the edit</h1>
      <p className={collection.resultCount}>Illustrative pieces · {pieces.length} studies</p>
      <div className={collection.grid}>{pieces.map(p => <CatalogCard key={p.id} product={p} heading="h2" preview />)}</div>
    </section>}
    {step === 'Product' && <ProductDetail key={product.id} product={product} preview
      previewGuide={world === 'clothing' ? [{size:'S',chestWidthCm:50,lengthCm:68},{size:'M',chestWidthCm:54,lengthCm:71}] : undefined}
      onPreviewAdd={add} />}
    {step === 'Lookbook' && <section className={journey.wrap}><p className={journey.kicker}>DESIGN STUDY / EDITORIAL</p><h1>Lookbook</h1>
      <article className={journey.panel}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={world === 'clothing' ? '/media/hero-editorial-model.jpg' : '/media/flying-sneaker-3d.jpg'} alt="Concept editorial artwork" style={{width:'100%',maxHeight:640,objectFit:'contain'}} />
        <h2>{world === 'clothing' ? 'Streetwear study' : 'Footwear study'}</h2>
        <button className={journey.button} onClick={() => { setSelected(world === 'clothing' ? 'study-hoodie' : 'study-sneaker'); go('Product'); }}>Explore the piece ↗</button>
      </article>
    </section>}
    {step === 'Bag' && <section className={journey.wrap}><p className={journey.kicker}>DESIGN STUDY / BAG</p><h1>Your bag</h1>
      <div className={journey.columns}><div>{bag.length ? bag.map(item => {
        const p = products.find(v => v.id === item.id)!;
        return <article className={journey.item} key={item.id+item.size}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.variants[0].images[0].url} alt="" />
          <div><h2>{p.name}</h2><p>Size {item.size} · ₹{p.price.toLocaleString('en-IN')}</p>
            <div className={journey.controls}><button aria-label={'Decrease '+p.name} onClick={() => updateQuantity(item.id,item.size,-1)}>−</button>
              <span>{item.quantity}</span><button aria-label={'Increase '+p.name} onClick={() => updateQuantity(item.id,item.size,1)}>+</button></div>
          </div></article>;
      }) : <p>Your preview bag is empty. <button className={journey.secondary} onClick={() => go('Collection')}>Explore collection</button></p>}</div>
      <aside className={journey.panel}><h2>Bag summary</h2><p>Illustrative subtotal</p><strong>₹{(total-(coupon==='MAFIA10'?Math.round(total*.1):coupon==='FLAT100'?Math.min(100,total):0)).toLocaleString('en-IN')}</strong>
        <form onSubmit={e=>{e.preventDefault();setCoupon(['MAFIA10','FLAT100'].includes(couponInput.toUpperCase())?couponInput.toUpperCase():'');}}>
          <label>Demo coupon<input value={couponInput} onChange={e=>setCouponInput(e.target.value)} /></label>
          <button className={journey.secondary}>Apply</button><p role="status">{coupon ? coupon+' applied' : ''}</p>
        </form>
        <button className={journey.button} disabled={!bag.length} onClick={() => go('Checkout')}>Continue to checkout ↗</button></aside></div>
    </section>}
    {step === 'Checkout' && <PreviewCheckout total={total} onTrack={() => go('Tracking')} />}
    {step === 'Tracking' && <section className={journey.wrap}><p className={journey.kicker}>DESIGN STUDY / ORDERS</p><h1>Track your order</h1>
      <div className={journey.columns}><div className={journey.form}><h2>Order reference</h2><p>Secure tracking uses your order ID and private reference.</p>
        <form onSubmit={e=>{e.preventDefault();setFound(tracking===sessionStorage.getItem('km_demo_order'));}}>
          <label>Demo order ID<input value={tracking} onChange={e=>setTracking(e.target.value)} required /></label>
          <button className={journey.button}>Find demo order</button>
          <p role="status">{found ? 'Demo order found' : 'Enter the ID from your demo confirmation.'}</p>
        </form>
      </div><aside className={journey.panel}><h2>Order status preview</h2>
        <label>Preview status <select value={status} onChange={e => setStatus(e.target.value)}>
          {['pending','processing','dispatched','delivered'].map(s => <option key={s} value={s}>{s}</option>)}
        </select></label><OrderProgress status={status} /></aside></div>
    </section>}
  </div>;
}
