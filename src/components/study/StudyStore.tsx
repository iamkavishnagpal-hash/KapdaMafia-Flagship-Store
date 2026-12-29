'use client';
/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element -- Isolated study uses document navigation and generated SVG media. */

import { useEffect, useRef, useState } from 'react';
import StudyCheckout from './StudyCheckout';
import StudyTracking from './StudyTracking';
import { brand } from '../../../config/brand';
import { themeStorageKey, type Theme } from '../../../config/theme';
import { studyCatalog } from '@/lib/commerce/study-catalog';
import type { OsProduct, StorefrontCmsSettings } from '@/lib/os-db/types';
import styles from './StudyStore.module.css';

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  mrp: number;
  color: string;
  world: string;
  stock: Record<string, number | undefined>;
  image_url?: string;
  fit_image_url?: string;
  fit?: string;
  gsm?: string;
  fabric?: string;
  care?: string;
  shipping?: string;
};
type Item = { id: string; size: string; quantity: number };
type Panel = '' | 'menu' | 'search' | 'wish' | 'bag' | 'filter' | 'chart' | 'zoom' | 'checkout';
const money = (n: number) => '₹' + n.toLocaleString('en-IN');
const photo = (p: Product, view = 'front') => {
  if (view === 'front' && p.image_url) return p.image_url;
  if (view === 'fit' && p.fit_image_url && (p.fit_image_url.startsWith('http') || p.category !== 'bundles')) {
    return p.fit_image_url;
  }
  return '/media/study/' + p.id + '-' + view + '.webp';
};
const productLink = (p: Product) => '/products/' + p.id;
const collectionLink = (slug: string) => '/collections/' + slug;
const storage = 'km-interactive-study-v1';
const categories = ['tees','hoodies','pants','denim','jackets','vests','shoes','bundles'];
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function Icon({name}:{name:'menu'|'heart'|'search'|'bag'|'theme'}) {
  const paths = {
    menu:'M3 6h18 M3 12h18 M3 18h18',
    heart:'M20.8 8.6c0 5-8.8 10.8-8.8 10.8S3.2 13.6 3.2 8.6a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z',
    search:'M16.5 16.5 21 21 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z',
    bag:'M4 8h16l1 13H3L4 8Z M8 9V6a4 4 0 0 1 8 0v3',
    theme:'M12 3a9 9 0 1 0 0 18V3Z M12 3a9 9 0 0 1 0 18'
  };
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

export default function StudyStore({
  page,
  slug = 'new',
  world: storeWorld,
  initialCatalog,
  initialCms,
}: {
  page: 'home' | 'collection' | 'product' | 'tracking';
  slug?: string;
  world?: 'clothing' | 'shoes';
  initialCatalog?: OsProduct[];
  initialCms?: StorefrontCmsSettings;
}) {
  const catalogList: Product[] = initialCatalog && initialCatalog.length ? initialCatalog : studyCatalog;
  const [theme,setTheme] = useState<Theme>('mafia');
  const [panel,setPanel] = useState<Panel>('');
  const [menu,setMenu] = useState('');
  const [bag,setBag] = useState<Item[]>([]);
  const [wish,setWish] = useState<string[]>([]);
  const [ready,setReady] = useState(false);
  const [bellaHidden,setBellaHidden] = useState(false);
  const [bellaGreeting,setBellaGreeting] = useState(false);
  const [query,setQuery] = useState('');
  const [searchQuery,setSearchQuery] = useState('');
  useEffect(()=>{
    const timer=setTimeout(()=>setSearchQuery(query.trim().toLowerCase()),150);
    return ()=>clearTimeout(timer);
  },[query]);
  const [sort,setSort] = useState('featured');
  const [category,setCategory] = useState('all');
  const [sizeFilter,setSizeFilter] = useState('all');
  const [maxPrice,setMaxPrice] = useState(5000);
  const [stockOnly,setStockOnly] = useState(false);
  const [columns,setColumns] = useState(4);
  const [current,setCurrent] = useState(1);
  const [slide,setSlide] = useState(0);
  const [campaignPaused,setCampaignPaused] = useState(false);
  useEffect(()=>{
    if(page!=='home' || campaignPaused) return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    if(motion.matches) return;
    const timer=window.setInterval(()=>{if(!document.hidden) setSlide(s=>s===0?1:0);},7000);
    return ()=>window.clearInterval(timer);
  },[page,campaignPaused]);
  const [size,setSize] = useState('');
  const [qty,setQty] = useState(1);
  const [view,setView] = useState('front');
  const [notice,setNotice] = useState('');
  const [checkoutItems,setCheckoutItems]=useState<Item[]>([]);
  const [checkoutFromBag,setCheckoutFromBag]=useState(true);
  const dialogRef=useRef<HTMLElement>(null);
  const storeRef=useRef<HTMLDivElement>(null);
  const [scrolled,setScrolled] = useState(false);
  const p = catalogList.find(x=>x.id===slug);
  const world=storeWorld || (slug==='shoes' || p?.category==='shoes' ? 'shoes' : 'clothing');
  const shoe=world==='shoes';
  const featureFor=(category:string)=>catalogList.find(x=>x.category===category) || catalogList[0];
  const menuFeatures=(slug:string)=>{
    if(slug==='bundles') return catalogList.filter(x=>x.category==='bundles').slice(0,2);
    const categories=slug==='bottoms'?['pants','denim']:['tees','hoodies'];
    return categories.map(featureFor);
  };
  const [fitCard,setFitCard]=useState('');
  const [sizeCard,setSizeCard]=useState('');
  const fitAvailable=(x:Product)=>{
    if (x.fit_image_url && x.fit_image_url.startsWith('http')) return true;
    return x.category !== 'bundles' && studyCatalog.some(s=>s.id===x.id && studyCatalog.indexOf(s)<16);
  };
  const fitPhoto=(x:Product)=> (x.fit_image_url && x.fit_image_url.startsWith('http')) ? x.fit_image_url : ('/media/study/'+x.id+'-fit.webp');
  useEffect(()=>{
    queueMicrotask(()=>{
    try {
      const saved = JSON.parse(localStorage.getItem(storage) || '{}');
      if (Array.isArray(saved.bag)) setBag(saved.bag);
      if (Array.isArray(saved.wish)) setWish(saved.wish);
      if (localStorage.getItem(themeStorageKey)==='clean') setTheme('clean');
    } catch {}
    setReady(true);
    });
    const scroll=()=>setScrolled(window.scrollY>40);
    window.addEventListener('scroll',scroll,{passive:true});
    return ()=>window.removeEventListener('scroll',scroll);
  },[]);
  useEffect(()=>{
    if (ready) try { localStorage.setItem(storage,JSON.stringify({bag,wish})); localStorage.setItem(themeStorageKey,theme); } catch {}
  },[bag,wish,theme,ready]);
  useEffect(()=>{
    if (!panel) return;
    const previous=document.activeElement as HTMLElement|null;
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const overlay=dialogRef.current?.parentElement;
    const background=Array.from(storeRef.current?.children || []).filter((el):el is HTMLElement=>el instanceof HTMLElement && el!==overlay && !el.inert);
    background.forEach(el=>{el.inert=true;});
    const frame=requestAnimationFrame(()=>dialogRef.current?.querySelector<HTMLElement>('input, button, a[href]')?.focus());
    const handler=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setPanel('');return;}
      if(e.key!=='Tab' || !dialogRef.current)return;
      const nodes=Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex="0"]')).filter(el=>el.getClientRects().length>0);
      if(!nodes.length)return;
      const first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
    };
    document.addEventListener('keydown',handler);
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener('keydown',handler);document.body.style.overflow=overflow;background.forEach(el=>{el.inert=false;});if(previous?.isConnected)previous.focus();};
  },[panel]);
  const subtotal=bag.reduce((n,i)=>n+(catalogList.find(x=>x.id===i.id)?.price || 0)*i.quantity,0);
  const savings=bag.reduce((n,i)=>{const x=catalogList.find(v=>v.id===i.id);return n+(x ? x.mrp-x.price : 0)*i.quantity;},0);
  const add=(item:Product,s:string,n=1)=>{
    if (!s || !item.stock[s as keyof typeof item.stock]) {setNotice('Select a size first');return;}
    const limit=item.stock[s as keyof typeof item.stock] || 0;
    const existing=bag.find(i=>i.id===item.id&&i.size===s)?.quantity || 0;
    if (existing+n>limit) {setNotice('Available quantity exceeded');return;}
    setBag(old=>existing ? old.map(i=>i.id===item.id&&i.size===s?{...i,quantity:i.quantity+n}:i) : [...old,{id:item.id,size:s,quantity:n}]);
    setNotice('');setPanel('bag');
  };
  const change=(i:Item,delta:number)=>{
    const limit=catalogList.find(x=>x.id===i.id)?.stock[i.size as keyof Product['stock']] || 0;
    setBag(old=>old.map(x=>x===i?{...x,quantity:Math.min(limit,x.quantity+delta)}:x).filter(x=>x.quantity>0));
  };
  const save=(id:string)=>setWish(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const matches=catalogList.filter(x=>
    (slug==='new'||slug==='all'||slug==='basics'||slug==='limited'||(slug==='tops'&&['tees','hoodies','vests','jackets'].includes(x.category))||
      (slug==='bottoms'&&['pants','denim'].includes(x.category))||x.category===slug) &&
    (shoe ? x.category==='shoes' : x.category!=='shoes') &&
    (category==='all'||x.category===category) && x.price<=maxPrice &&
    (!stockOnly||Object.values(x.stock).some(n=>n>0)) &&
    (sizeFilter==='all'||(x.stock[sizeFilter as keyof typeof x.stock]||0)>0)
  ).sort((a,b)=>sort==='low'?a.price-b.price:sort==='high'?b.price-a.price:sort==='discount'?(b.mrp-b.price)/b.mrp-(a.mrp-a.price)/a.mrp:0);
  const card=(x:Product)=><article className={styles.card} key={x.id} data-sizes={sizeCard===x.id}>
    <div className={styles.cardPhoto}>
      <a href={productLink(x)} aria-label={x.name}>
        
        <img src={photo(x)} alt={x.name+' front'} loading="lazy" className={styles.front}/>
        
        <img src={fitAvailable(x) ? fitPhoto(x) : photo(x,'back')} alt="" loading="lazy" className={styles.back}/>
        {fitCard===x.id && <img src={fitAvailable(x) ? fitPhoto(x) : photo(x,'back')} alt={x.name+' alternate view'} className={styles.fitVisible}/>}
      </a>
      <button className={styles.fitToggle} aria-label={'Toggle fit view for '+x.name} aria-pressed={fitCard===x.id} onClick={()=>setFitCard(fitCard===x.id?'':x.id)}> {fitCard===x.id?'Product':'Fit view'} </button>
      <span className={styles.badge}>SAVE {Math.round((1-x.price/x.mrp)*100)}%</span>
      <button className={styles.heart} aria-label={'Save '+x.name} aria-pressed={wish.includes(x.id)} onClick={()=>save(x.id)}>{wish.includes(x.id)?'♥':'♡'}</button>
      <button className={styles.mobileSizes} onClick={()=>setSizeCard(sizeCard===x.id?'':x.id)} aria-expanded={sizeCard===x.id}> {sizeCard===x.id?'Close sizes':'Quick add'} </button>
      <div className={styles.quick}>{Object.entries(x.stock).map(([s,n])=><button key={s} disabled={!n} onClick={()=>add(x,s)}>{s}</button>)}</div>
    </div>
    <a className={styles.cardName} href={productLink(x)}>{x.name.toUpperCase()}</a>
    <div className={styles.price}>{money(x.price)} <del>{money(x.mrp)}</del></div>
  </article>;
  const close=()=>{setPanel('');setMenu('');setNotice('');};
  const openCheckout=()=>{setCheckoutItems(bag.map(i=>({...i})));setCheckoutFromBag(true);setNotice('');setPanel('checkout');};
  const buyNow=(item:Product,s:string,n:number)=>{
    if(!s || !item.stock[s as keyof typeof item.stock]){setNotice('Select a size first');document.getElementById('study-sizes')?.scrollIntoView({block:'center'});return;}
    if(n>(item.stock[s as keyof typeof item.stock]||0)){setNotice('Available quantity exceeded');return;}
    setCheckoutItems([{id:item.id,size:s,quantity:n}]);setCheckoutFromBag(false);setNotice('');setPanel('checkout');
  };
  const changeTheme=()=>setTheme(t=>t==='mafia'?'clean':'mafia');
  const activeProduct=p || catalogList[0];
  const bagCount=bag.reduce((n,i)=>n+i.quantity,0);
  const tickerItems=(shoe ? initialCms?.shoes_ticker || 'MEN’S FOOTWEAR • SHOES MAFIA' : initialCms?.clothing_ticker || 'INDIAN STREETWEAR • MEN’S CLOTHING')
    .split('•').map(text=>text.trim()).filter(Boolean);
  const menuLinks=(slug:string,links?:readonly (readonly string[])[])=> <div className={styles.menuLinks}>
    {(links || [['Shop '+label(slug),slug]]).map(([name,id])=><a key={name} href={collectionLink(id)}>{name}</a>)}
  </div>;
  return <div ref={storeRef} className={styles.store} data-theme={theme}>
    <div className={styles.ticker}><div>{[...tickerItems,...tickerItems].map((text,i)=><span key={i}>{text}　 •　</span>)}</div></div>
    <header className={styles.header} data-transparent={page==='home'&&!scrolled}>
      <button className={styles.mobile} aria-label="Open menu" onClick={()=>{setMenu('');setPanel('menu');}}><Icon name="menu"/></button>
      <button className={styles.mobile} aria-label="Wishlist" onClick={()=>setPanel('wish')}><Icon name="heart"/></button>
      <a className={styles.logo} href={'/store/'+world}>{shoe?"SHOES":"KAPDA"} <b>MAFIA</b></a>
      <nav className={styles.desktop} aria-label="Shop navigation">{(shoe?[{label:'NEW FOOTWEAR',slug:'shoes'}]:brand.menus.filter(m=>m.slug!=='shoes')).map(m=><div className={styles.navItem} key={m.slug}>
        <a href={collectionLink(m.slug)}>{m.label}</a>
        {'links' in m && <div className={styles.mega}>{menuLinks(m.slug,m.links)}
          <div className={styles.promos}>{menuFeatures(m.slug).map(x=>
            <a key={x.id} href={productLink(x)}><img src={fitAvailable(x)?fitPhoto(x):photo(x)} alt="" />{x.name}</a>)}</div>
        </div>}
      </div>)}</nav>
      <div className={styles.actions}>
        <a className={styles.worldSwitch} href={'/store/'+(shoe?'clothing':'shoes')} aria-label={shoe?'Switch to Kapda Mafia':'Switch to Shoes Mafia'}>{shoe?'KAPDA MAFIA':'SHOES MAFIA'} ↗</a>
        <button className={styles.desktop} onClick={changeTheme} aria-label="Switch colour theme"><Icon name="theme"/></button>
        <button onClick={()=>setPanel('search')} aria-label="Search"><Icon name="search"/></button>
        <button className={styles.desktop} onClick={()=>setPanel('wish')} aria-label="Wishlist"><Icon name="heart"/></button>
        <button onClick={()=>setPanel('bag')} aria-label="Bag"><Icon name="bag"/><small aria-live="polite" style={{visibility:ready?'visible':'hidden'}}>{ready?bagCount:''}</small></button>
      </div>
    </header>
    
    {page==='home' && <>
      <section className={styles.storeScene} data-scene={slide?'showroom':'editorial'} data-world={world}
        onMouseEnter={()=>setCampaignPaused(true)} onMouseLeave={()=>setCampaignPaused(false)}
        onFocus={()=>setCampaignPaused(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) setCampaignPaused(false);}}>
        <div className={styles.sceneArt}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={slide ? (shoe?'/media/foyer-shoes.webp':'/media/foyer-clothing.webp') : (shoe?'/media/study/fit-sneakers.webp':'/media/hero-editorial-model.jpg')} alt={shoe?'Footwear gallery':'Clothing rails in the showroom'} fetchPriority="high"/>
        </div>

        {!!slide && (shoe ? [[15,45,15],[78,42,16]] : [[7,47,10],[18,47,9],[28,46,9],[72,46,9],[84,46,9],[94,47,10]]).map(([left,top,width],i)=>{
          const item=catalogList[shoe?Math.min(15+i,catalogList.length-1):Math.min([0,1,4,6,11,12][i],catalogList.length-1)];
          return item ? <a key={i} className={styles.hotspot} style={{left:left+'%',top:top+'%',width:width+'%'}} href={productLink(item)} aria-label={'Shop '+item.name}><span>{item.name} ↗</span></a> : null;
        })}
        <div className={styles.sceneCaption}><span>{shoe?(initialCms?.shoes_eyebrow||'SHOES MAFIA'):(initialCms?.clothing_eyebrow||'KAPDA MAFIA')}</span><h1>{slide ? (shoe?'The sneaker gallery':'The menswear floor') : (shoe?(initialCms?.shoes_headline||'The on-foot edit.'):(initialCms?.clothing_headline||'Streetwear edit.'))}</h1><a href={collectionLink(shoe?'shoes':'new')}>{shoe?(initialCms?.shoes_cta||'Shop footwear'):(initialCms?.clothing_cta||'Shop menswear')} ↗</a></div>
        <div className={styles.sceneDots}>{[0,1].map(i=><button key={i} aria-label={'Show campaign '+(i+1)} aria-pressed={slide===i} onClick={()=>setSlide(i)}>{i===0?'Edit':'Shop the showroom'}</button>)}</div>
      </section>
      <section className={styles.section}><div className={styles.sectionHead}>
        <h2>{shoe?'FOOTWEAR EDIT':'NEW DROPS'}</h2><a href={collectionLink(shoe?'shoes':'new')}>VIEW ALL ↗</a></div>
        <div className={styles.carousel}>{catalogList.filter(x=>shoe?x.category==='shoes':x.category!=='shoes'&&x.category!=='bundles').slice(0,8).map(card)}</div>
      </section>
      {!shoe && <section className={styles.tiles}>{['new','pants','hoodies','vests','jackets'].map((c,i)=><a key={c} href={collectionLink(c)}>
        <span>{(shoe?['footwear']:['new in','pants','hoodies','vests','jackets'])[i]}</span>
        
        <img src={photo(featureFor((shoe?['shoes']:['tees','pants','hoodies','vests','jackets'])[i]))} alt="" loading="lazy"/>
      </a>)}</section>}
      {(shoe ? [] : [['TEES','tees'],['HOODIES','hoodies'],['BAGGY PANTS','pants']] as const).map(([title,slug])=>
        <section className={styles.section} key={slug}><div className={styles.sectionHead}><h2>{title}</h2><a href={collectionLink(slug)}>VIEW ALL ↗</a></div>
          <div className={styles.carousel}>{catalogList.filter(x=>x.category===slug).slice(0,8).map(card)}</div>
        </section>)}
      <section className={styles.section}><p>{initialCms?.store_address || 'NIT-5, Faridabad'} · {initialCms?.shipping_note || 'Dispatched within 24–48 hrs across India.'}</p></section>
    </>}
    {page==='tracking' && <StudyTracking/>}
    {page==='collection' && <main className={styles.collection}>
      <div className={styles.chips}>{(shoe?['shoes']:['new',...categories.filter(c=>c!=='shoes')]).map(c=><a key={c} href={collectionLink(c)}>{label(c)}</a>)}</div>
      <div className={styles.toolbar}><div className={styles.desktop}><button onClick={()=>setColumns(3)}>3 cols</button><button onClick={()=>setColumns(4)}>4 cols</button></div>
        <span>{matches.length} PRODUCTS</span><button onClick={()=>setPanel('filter')}>FILTER</button>
        <select aria-label="Sort products" value={sort} onChange={e=>{setSort(e.target.value);setCurrent(1);}}>
          <option value="featured">Featured</option><option value="low">Price Low–High</option><option value="high">Price High–Low</option><option value="discount">Discount</option>
        </select></div>
      <div className={styles.grid} style={{'--cols':columns} as React.CSSProperties}>{matches.slice((current-1)*12,current*12).map(card)}</div>
      {!matches.length && <p>No matching products. Clear filters to see more.</p>}
      <div className={styles.pagination}>{Array.from({length:Math.ceil(matches.length/12)},(_,i)=><button key={i} aria-current={current===i+1?'page':undefined} onClick={()=>setCurrent(i+1)}>{i+1}</button>)}</div>
    </main>}
    {page==='product' && <main className={styles.pdp}>
      <div className={styles.gallery}>
        <button className={styles.mainPhoto} onClick={()=>setPanel('zoom')} aria-label="Zoom product">
          
          <img src={view==='fit'?fitPhoto(activeProduct):photo(activeProduct,view)} alt={activeProduct.name+' '+view}/>
        </button>
        <div className={styles.thumbs}>{(fitAvailable(activeProduct)?['front','back','fit']:['front','back']).map(v=><button key={v} onClick={()=>setView(v)} aria-pressed={view===v}>
          
          <img src={v==='fit'?fitPhoto(activeProduct):photo(activeProduct,v)} alt={v}/></button>)}</div>
      </div>
      <div className={styles.info}><p>{shoe?"SHOES MAFIA":"KAPDA MAFIA"} / {activeProduct.category.toUpperCase()}</p><h1>{activeProduct.name}</h1>
        <div className={styles.price}>{money(activeProduct.price)} <del>{money(activeProduct.mrp)}</del></div>
        <div className={styles.sizeHead}>Size <button onClick={()=>setPanel('chart')}>Size chart</button></div>
        <div className={styles.sizes} id="study-sizes">{Object.entries(activeProduct.stock).map(([s,n])=><button key={s} disabled={!n} aria-pressed={size===s} onClick={()=>{setSize(s);setNotice('');}}>{s}</button>)}</div>
        <button className={styles.outline} onClick={()=>setPanel('chart')}>Find my size</button>
        <div className={styles.quantity}><button aria-label="Decrease quantity" disabled={qty<=1} onClick={()=>setQty(Math.max(1,qty-1))}>−</button><span aria-live="polite">{qty}</span><button aria-label="Increase quantity" onClick={()=>setQty(Math.min(10,qty+1))}>+</button></div>
        {notice && <p role="alert">{notice}</p>}
        <button className={styles.primary} onClick={()=>add(activeProduct,size,qty)}>ADD TO CART</button>
        <button className={styles.outline} onClick={()=>buyNow(activeProduct,size,qty)}>BUY IT NOW</button>
        {[['Fit', activeProduct.fit || 'Product-specific fit guidance is not available yet.'], [shoe?'Materials':'Fabric', (activeProduct.gsm ? activeProduct.gsm + ' · ' : '') + (activeProduct.fabric || 'Product-specific material details are not available yet.')], ['Care', activeProduct.care || 'Product-specific care instructions are not available yet.'], ['Shipping', activeProduct.shipping || initialCms?.shipping_note || 'Contact the store to confirm dispatch and delivery.']].map(([x, desc])=><details key={x}><summary>{x}</summary><p>{desc}</p></details>)}
      </div>
      <div className={styles.section}><h2>COMPLETE THE FIT</h2><div className={styles.carousel}>{catalogList.filter(x=>x.id!==activeProduct.id && (shoe?x.category==='shoes':x.category!=='shoes')).slice(0,6).map(card)}</div></div>
      <div className={styles.stickyBuy}><span>{money(activeProduct.price)}</span><button onClick={()=>{if(!size){setNotice('Select a size first');document.getElementById('study-sizes')?.scrollIntoView({block:'center',behavior:'smooth'});}else add(activeProduct,size,qty);}}>ADD TO CART</button></div>
    </main>}
    <footer className={styles.footer}><div><strong>KAPDA MAFIA × SHOES MAFIA</strong>
      {!bellaHidden && page==='home' && <div className={styles.bellaNote}>
        <button className={styles.bellaPortrait} aria-label="Greet Bella" aria-pressed={bellaGreeting} onClick={()=>setBellaGreeting(v=>!v)} title="Bella — the little boss of Mafia"><img src="/assets/bella/character/concept-sitting.webp" alt="Bella character artwork, a black Persian cat" loading="lazy" width="68" height="70"/></button>
        <span>Bella<small aria-live="polite">{bellaGreeting?'You caught his attention.':'The little boss of Mafia.'}</small></span><button aria-label="Hide Bella" onClick={()=>setBellaHidden(true)}>×</button>
      </div>}</div>
      <div><b>Shop</b>{(shoe?['shoes']:categories.filter(c=>c!=='shoes')).map(c=><a key={c} href={collectionLink(c)}>{label(c)}</a>)}</div>
      <div><b>Customer care</b><a href="/track-order">Track order</a><a href={'https://www.instagram.com/'+(shoe?'shoesmafia.store':'kapdamafia.store')+'/'} target="_blank" rel="noopener noreferrer">Instagram ↗</a><button onClick={changeTheme}>Switch theme</button><a href="/admin">Admin OS</a></div>
    </footer>
    {panel && <div className={styles.overlay} onMouseDown={e=>{if(e.target===e.currentTarget) close();}}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-label={panel} className={panel==='checkout'||panel==='zoom'||panel==='chart'?styles.modal:styles.drawer}>
        <div className={styles.panelHead}><strong>{({menu:'Menu',search:'Search',wish:'Wishlist',bag:'Your bag',filter:'Filters',chart:'Size guide',zoom:'Product image',checkout:'Demo checkout'} as const)[panel]}</strong><button aria-label="Close" onClick={close}>×</button></div>
        {panel==='menu' && (menu ? <><button className={styles.row} onClick={()=>setMenu('')}>← {label(menu)}</button>
          {menuLinks(menu,brand.menus.flatMap(m=>'links' in m && m.slug===menu ? [m.links] : [])[0])}
          <div className={styles.promos}>{menuFeatures(menu).map(x=><a key={x.id} href={productLink(x)}><img src={photo(x)} alt=""/>{x.name}</a>)}</div></> :
          (shoe?[{label:'NEW FOOTWEAR',slug:'shoes'}]:brand.menus.filter(m=>m.slug!=='shoes')).map(m=>'links' in m?<button className={styles.row} key={m.slug} onClick={()=>setMenu(m.slug)}>{m.label} →</button>:<a className={styles.row} key={m.slug} href={collectionLink(m.slug)}>{m.label}</a>))}
        {panel==='menu' && !menu && <a className={styles.row} href={'/store/'+(shoe?'clothing':'shoes')}>Switch to {shoe?'Kapda Mafia':'Shoes Mafia'} ↗</a>}
        {panel==='search' && <><input autoFocus placeholder="Search products" value={query} onChange={e=>setQuery(e.target.value)}/>
          {catalogList.filter(x=>(shoe?x.category==='shoes':x.category!=='shoes') && (x.name+' '+x.category).toLowerCase().includes(searchQuery)).slice(0,10).map(x=><a className={styles.row+' '+styles.searchResult} key={x.id} href={productLink(x)}><img src={photo(x)} alt="" width="48" height="60" loading="lazy"/><span>{x.name} · {money(x.price)}</span></a>)}</>}
        {panel==='wish' && (wish.length?catalogList.filter(x=>wish.includes(x.id)).map(card):<><p>No saved pieces yet.</p><a className={styles.primary} href={collectionLink(shoe?'shoes':'new')}>Explore Drops</a></>)}
        {panel==='filter' && <div className={styles.form}>
          <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
          <label>Size<select value={sizeFilter} onChange={e=>setSizeFilter(e.target.value)}>{['all','S','M','L','XL','XXL','7','8','9','10','11'].map(s=><option key={s}>{s}</option>)}</select></label>
          <label>Maximum price {money(maxPrice)}<input type="range" min="1000" max="5000" step="100" value={maxPrice} onChange={e=>setMaxPrice(+e.target.value)}/></label>
          <label><input type="checkbox" checked={stockOnly} onChange={e=>setStockOnly(e.target.checked)}/> In stock only</label>
          <button className={styles.outline} onClick={()=>{setCategory('all');setSizeFilter('all');setMaxPrice(5000);setStockOnly(false);}}>Clear all</button>
          <button className={styles.primary} onClick={()=>{setCurrent(1);close();}}>Show {matches.length} products</button>
        </div>}
        {panel==='chart' && <><p>Compare your garment or foot measurements with the product chart before choosing.</p>
          <p>Illustrative sizing only. Select your usual size for this study.</p>
          <div className={styles.sizes}>{Object.keys(activeProduct.stock).map(s=><button key={s} disabled={!activeProduct.stock[s as keyof typeof activeProduct.stock]} onClick={()=>{setSize(s);close();}}>{s}</button>)}</div></>}
        {panel==='zoom' && <><img className={styles.zoom} src={view==='fit'?fitPhoto(activeProduct):photo(activeProduct,view)} alt={activeProduct.name}/></>}
        {panel==='bag' && <>
          <p>{bagCount ? bagCount+' '+(bagCount===1?'item':'items')+' in your bag' : 'Your bag is empty.'}</p>
          {bag.map(i=>{const x=catalogList.find(v=>v.id===i.id);return x&&<div className={styles.bagItem} key={i.id+i.size}>
            <a href={productLink(x)}><img src={photo(x)} alt={x.name}/></a>
            <div><a href={productLink(x)}><b>{x.name}</b></a><p>Size {i.size} · {money(x.price*i.quantity)}</p>
              <button aria-label={'Decrease '+x.name} onClick={()=>change(i,-1)}>−</button> {i.quantity} <button aria-label={'Increase '+x.name} onClick={()=>change(i,1)}>+</button>
              <button onClick={()=>setBag(old=>old.filter(v=>v!==i))}>Remove</button></div></div>})}
          {!!bag.length && <><p>Subtotal <strong>{money(subtotal)}</strong></p><p>Product savings {money(savings)}</p>
          <button className={styles.primary} onClick={openCheckout}>Checkout</button></>}
          <button className={styles.outline} onClick={close}>Continue shopping</button>
        </>}
        {panel==='checkout' && <StudyCheckout items={checkoutItems} catalog={initialCatalog} onClose={close} onComplete={()=>{
          if(checkoutFromBag)setBag(old=>old.map(i=>({...i,quantity:i.quantity-(checkoutItems.find(x=>x.id===i.id&&x.size===i.size)?.quantity||0)})).filter(i=>i.quantity>0));
        }}/>}
        {notice && panel!=='checkout' && <p role="alert">{notice}</p>}
      </section>
    </div>}
  </div>;
}
