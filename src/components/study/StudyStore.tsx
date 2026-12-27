'use client';
/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element -- Isolated study uses document navigation and generated SVG media. */

import { useEffect, useState } from 'react';
import { brand } from '../../../config/brand';
import { themeStorageKey, type Theme } from '../../../config/theme';
import { studyCatalog } from '@/lib/commerce/study-catalog';
import styles from './StudyStore.module.css';

type Product = typeof studyCatalog[number];
type Item = { id: string; size: string; quantity: number };
type Panel = '' | 'menu' | 'search' | 'wish' | 'bag' | 'filter' | 'chart' | 'zoom' | 'checkout';
const money = (n: number) => '₹' + n.toLocaleString('en-IN');
const photo = (p: Product, view = 'front') => '/media/study/' + p.id + '-' + view + '.webp';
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

export default function StudyStore({page,slug='new',world:storeWorld}:{page:'home'|'collection'|'product'|'tracking';slug?:string;world?:'clothing'|'shoes'}) {
  const [theme,setTheme] = useState<Theme>('mafia');
  const [panel,setPanel] = useState<Panel>('');
  const [menu,setMenu] = useState('');
  const [bag,setBag] = useState<Item[]>([]);
  const [wish,setWish] = useState<string[]>([]);
  const [ready,setReady] = useState(false);
  const [query,setQuery] = useState('');
  const [sort,setSort] = useState('featured');
  const [category,setCategory] = useState('all');
  const [sizeFilter,setSizeFilter] = useState('all');
  const [maxPrice,setMaxPrice] = useState(5000);
  const [stockOnly,setStockOnly] = useState(false);
  const [columns,setColumns] = useState(4);
  const [current,setCurrent] = useState(1);
  const [slide,setSlide] = useState(0);
  const [size,setSize] = useState('');
  const [qty,setQty] = useState(1);
  const [view,setView] = useState('front');
  const [notice,setNotice] = useState('');
  const [coupon,setCoupon] = useState('');
  const [discount,setDiscount] = useState(0);
  const [checkout,setCheckout] = useState(0);
  const [phone,setPhone] = useState('');
  const [otp,setOtp] = useState('');
  const [pin,setPin] = useState('');
  const [city,setCity] = useState('');
  const [state,setState] = useState('');
  const [method,setMethod] = useState('prepaid');
  const [order,setOrder] = useState('');
  const [tracking,setTracking] = useState('');
  const [found,setFound] = useState(false);
  const [scrolled,setScrolled] = useState(false);
  const p = studyCatalog.find(x=>x.id===slug);
  const world=storeWorld || (slug==='shoes' || p?.category==='shoes' ? 'shoes' : 'clothing');
  const shoe=world==='shoes';
  const [fitCard,setFitCard]=useState('');
  const [sizeCard,setSizeCard]=useState('');
  const fitAvailable=(x:Product)=>studyCatalog.indexOf(x)<16;
  const fitPhoto=(x:Product)=>'/media/study/'+x.id+'-fit.webp';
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
    const handler=(e:KeyboardEvent)=>{if(e.key==='Escape') setPanel('');};
    document.addEventListener('keydown',handler);
    return ()=>document.removeEventListener('keydown',handler);
  },[panel]);
  const subtotal=bag.reduce((n,i)=>n+(studyCatalog.find(x=>x.id===i.id)?.price || 0)*i.quantity,0);
  const savings=bag.reduce((n,i)=>{const x=studyCatalog.find(v=>v.id===i.id);return n+(x ? x.mrp-x.price : 0)*i.quantity;},0);
  const add=(item:Product,s:string,n=1)=>{
    if (!s || !item.stock[s as keyof typeof item.stock]) {setNotice('Select a size first');return;}
    const limit=item.stock[s as keyof typeof item.stock] || 0;
    const existing=bag.find(i=>i.id===item.id&&i.size===s)?.quantity || 0;
    if (existing+n>limit) {setNotice('Available quantity exceeded');return;}
    setBag(old=>existing ? old.map(i=>i.id===item.id&&i.size===s?{...i,quantity:i.quantity+n}:i) : [...old,{id:item.id,size:s,quantity:n}]);
    setNotice('');setPanel('bag');
  };
  const change=(i:Item,delta:number)=>{
    const limit=studyCatalog.find(x=>x.id===i.id)?.stock[i.size as keyof Product['stock']] || 0;
    setBag(old=>old.map(x=>x===i?{...x,quantity:Math.min(limit,x.quantity+delta)}:x).filter(x=>x.quantity>0));
  };
  const save=(id:string)=>setWish(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const matches=studyCatalog.filter(x=>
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
  const openCheckout=()=>{setCheckout(0);setNotice('');setPanel('checkout');};
  const changeTheme=()=>setTheme(t=>t==='mafia'?'clean':'mafia');
  const activeProduct=p || studyCatalog[0];
  const menuLinks=(slug:string,links?:readonly (readonly string[])[])=> <div className={styles.menuLinks}>
    {(links || [['Shop '+label(slug),slug]]).map(([name,id])=><a key={name} href={collectionLink(id)}>{name}</a>)}
  </div>;
  return <div className={styles.store} data-theme={theme}>
    <div className={styles.ticker}><div>{[...brand.announcement,...brand.announcement].map((x,i)=><span key={i}>{x}　 •　</span>)}</div></div>
    <header className={styles.header} data-transparent={page==='home'&&!scrolled}>
      <button className={styles.mobile} aria-label="Open menu" onClick={()=>{setMenu('');setPanel('menu');}}><Icon name="menu"/></button>
      <button className={styles.mobile} aria-label="Wishlist" onClick={()=>setPanel('wish')}><Icon name="heart"/></button>
      <a className={styles.logo} href="/?study=1">{shoe?"SHOES":"KAPDA"} <b>MAFIA</b></a>
      <nav className={styles.desktop} aria-label="Shop navigation">{(shoe?[{label:'NEW FOOTWEAR',slug:'shoes'}]:brand.menus.filter(m=>m.slug!=='shoes')).map(m=><div className={styles.navItem} key={m.slug}>
        <a href={collectionLink(m.slug)}>{m.label}</a>
        {'links' in m && <div className={styles.mega}>{menuLinks(m.slug,m.links)}
          <div className={styles.promos}>{[studyCatalog[ m.slug==='bottoms'?7:0 ],studyCatalog[m.slug==='bundles'?18:4]].map(x=>
            <a key={x.id} href={productLink(x)}><img src={photo(x)} alt="" />{x.name}</a>)}</div>
        </div>}
      </div>)}</nav>
      <div className={styles.actions}>
        <a className={styles.worldSwitch} href={'/store/'+(shoe?'clothing':'shoes')+'?study=1'} aria-label={shoe?'Switch to Kapda Mafia':'Switch to Shoes Mafia'}>{shoe?'KAPDA MAFIA':'SHOES MAFIA'} ↗</a>
        <button className={styles.desktop} onClick={changeTheme} aria-label="Switch colour theme"><Icon name="theme"/></button>
        <button onClick={()=>setPanel('search')} aria-label="Search"><Icon name="search"/></button>
        <button className={styles.desktop} onClick={()=>setPanel('wish')} aria-label="Wishlist"><Icon name="heart"/></button>
        <button onClick={()=>setPanel('bag')} aria-label="Bag"><Icon name="bag"/><small>{bag.reduce((n,i)=>n+i.quantity,0)}</small></button>
      </div>
    </header>
    
    {page==='home' && <>
      <section className={styles.storeScene}>
        <div className={styles.sceneArt}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={slide ? (shoe?'/media/study/fit-sneakers.webp':'/media/hero-editorial-model.jpg') : '/media/study/store-'+world+'.webp'} alt={shoe?'Footwear gallery':'Clothing rails in the showroom'} fetchPriority="high"/>
        </div>

        {!slide && (shoe ? [[15,45,15],[78,42,16]] : [[7,47,10],[18,47,9],[28,46,9],[72,46,9],[84,46,9],[94,47,10]]).map(([left,top,width],i)=>{
          const item=studyCatalog[shoe?[15,16][i]:[0,1,4,6,11,12][i]];
          return <a key={i} className={styles.hotspot} style={{left:left+'%',top:top+'%',width:width+'%'}} href={productLink(item)} aria-label={'Shop '+item.name}><span>{item.name} ↗</span></a>;
        })}
        <div className={styles.sceneCaption}><span>{shoe?'SHOES MAFIA':'KAPDA MAFIA'}</span><h1>{slide ? (shoe?'On-foot edit':'Streetwear editorial') : (shoe?'The sneaker gallery':'The menswear floor')}</h1><a href={collectionLink(shoe?'shoes':'new')}>{shoe?'Shop footwear':'Shop menswear'} ↗</a></div>
        <div className={styles.sceneDots}>{[0,1].map(i=><button key={i} aria-label={'Show campaign '+(i+1)} aria-pressed={slide===i} onClick={()=>setSlide(i)}>{slide===i?'●':'○'}</button>)}</div>
      </section>
      <div className={styles.railLinks}>{(shoe?[15,16,17]:[0,1,4,7]).map(i=><a key={i} href={productLink(studyCatalog[i])}>{studyCatalog[i].name} ↗</a>)}
        <a className={styles.mobileWorld} href={'/store/'+(shoe?'clothing':'shoes')+'?study=1'}>{shoe?'Kapda Mafia':'Shoes Mafia'} ↗</a></div>
      <div className={styles.ticker}><div>{['CLOTHING + FOOTWEAR','EXPLORE THE EDIT','KAPDA MAFIA','CLOTHING + FOOTWEAR','EXPLORE THE EDIT'].map((x,i)=><span key={i}>{x}　 •　</span>)}</div></div>
      <section className={styles.tiles}>{(shoe?['shoes']:['new','pants','hoodies','vests','jackets']).map((c,i)=><a key={c} href={collectionLink(c)}>
        <span>{(shoe?['footwear']:['new in','pants','hoodies','vests','jackets'])[i]}</span>
        
        <img src={photo(studyCatalog[[0,7,4,13,15][i]])} alt="" loading="lazy"/>
      </a>)}</section>
      {(shoe ? [['FOOTWEAR DROPS','shoes']] as const : [['TEES','tees'],['HOODIES','hoodies'],['BAGGY PANTS','pants']] as const).map(([title,slug])=>
        <section className={styles.section} key={slug}><div className={styles.sectionHead}><h2>{title}</h2><a href={collectionLink(slug)}>VIEW ALL ↗</a></div>
          <div className={styles.carousel}>{studyCatalog.filter(x=>x.category===slug).slice(0,8).map(card)}</div>
        </section>)}
      <section className={styles.section}><p>Explore {shoe?'Shoes Mafia footwear':'Kapda Mafia menswear'}. Sample catalogue for preview.</p></section>
    </>}
    {page==='tracking' && <main className={styles.section}><h1>Track demo order</h1>
      <form className={styles.form} onSubmit={e=>{e.preventDefault();try{setFound(tracking===localStorage.getItem('km-study-order'));}catch{setFound(false);}}}>
        <label>Demo order ID<input required value={tracking} onChange={e=>{setTracking(e.target.value);setFound(false);}}/></label>
        <button className={styles.primary}>Track order</button>
        {found&&<p role="status">Demo order recorded · Processing</p>}
        {!found&&tracking&&<p>Enter the ID from your demo confirmation.</p>}
      </form></main>}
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
        <div className={styles.quantity}><button onClick={()=>setQty(Math.max(1,qty-1))}>−</button>{qty}<button onClick={()=>setQty(Math.min(10,qty+1))}>+</button></div>
        {notice && <p role="alert">{notice}</p>}
        <button className={styles.primary} onClick={()=>add(activeProduct,size,qty)}>ADD TO CART</button>
        <button className={styles.outline} onClick={()=>{if(size){add(activeProduct,size,qty);}else setNotice('Select a size first');}}>BUY IT NOW</button>
        {['Fit','Fabric','Care','Shipping'].map(x=><details key={x}><summary>{x}</summary><p>Concept specification · Confirm final details before publication.</p></details>)}
      </div>
      <div className={styles.section}><h2>COMPLETE THE FIT</h2><div className={styles.carousel}>{studyCatalog.filter(x=>x.id!==activeProduct.id && (shoe?x.category==='shoes':x.category!=='shoes')).slice(0,6).map(card)}</div></div>
      <div className={styles.stickyBuy}><span>{money(activeProduct.price)}</span><button onClick={()=>{if(!size){setNotice('Select a size first');document.getElementById('study-sizes')?.scrollIntoView({block:'center',behavior:'smooth'});}else add(activeProduct,size,qty);}}>ADD TO CART</button></div>
    </main>}
    <footer className={styles.footer}><strong>KAPDA MAFIA × SHOES MAFIA</strong>
      <div><b>Shop</b>{categories.map(c=><a key={c} href={collectionLink(c)}>{label(c)}</a>)}</div>
      <div><b>Customer care</b><a href="/track-order?study=1">Track demo order</a><button onClick={changeTheme}>Switch theme</button></div>
    </footer>
    {panel && <div className={styles.overlay} onMouseDown={e=>{if(e.target===e.currentTarget) close();}}>
      <section role="dialog" aria-modal="true" aria-label={panel} className={panel==='checkout'||panel==='zoom'||panel==='chart'?styles.modal:styles.drawer}>
        <div className={styles.panelHead}><strong>{({menu:'Menu',search:'Search',wish:'Wishlist',bag:'Your bag',filter:'Filters',chart:'Size guide',zoom:'Product image',checkout:'Demo checkout'} as const)[panel]}</strong><button aria-label="Close" onClick={close}>×</button></div>
        {panel==='menu' && (menu ? <><button className={styles.row} onClick={()=>setMenu('')}>← {label(menu)}</button>
          {menuLinks(menu,brand.menus.flatMap(m=>'links' in m && m.slug===menu ? [m.links] : [])[0])}
          <div className={styles.promos}>{[studyCatalog[0],studyCatalog[4]].map(x=><a key={x.id} href={productLink(x)}><img src={photo(x)} alt=""/>{x.name}</a>)}</div></> :
          (shoe?[{label:'NEW FOOTWEAR',slug:'shoes'}]:brand.menus.filter(m=>m.slug!=='shoes')).map(m=>'links' in m?<button className={styles.row} key={m.slug} onClick={()=>setMenu(m.slug)}>{m.label} →</button>:<a className={styles.row} key={m.slug} href={collectionLink(m.slug)}>{m.label}</a>))}
        {panel==='menu' && !menu && <a className={styles.row} href={'/store/'+(shoe?'clothing':'shoes')+'?study=1'}>Switch to {shoe?'Kapda Mafia':'Shoes Mafia'} ↗</a>}
        {panel==='search' && <><input autoFocus placeholder="Search products" value={query} onChange={e=>setQuery(e.target.value)}/>
          {studyCatalog.filter(x=>(shoe?x.category==='shoes':x.category!=='shoes') && (x.name+' '+x.category).toLowerCase().includes(query.toLowerCase())).slice(0,10).map(x=><a className={styles.row} key={x.id} href={productLink(x)}>{x.name} · {money(x.price)}</a>)}</>}
        {panel==='wish' && (wish.length?studyCatalog.filter(x=>wish.includes(x.id)).map(card):<p>No saved pieces yet.</p>)}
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
        {panel==='bag' && <><p>{subtotal<1000?'Add '+money(1000-subtotal)+' for the demo offer':'Demo offer unlocked'}</p>
          <progress max="3000" value={Math.min(subtotal,3000)}/><small> ₹100 OFF · FREEBIE at ₹3,000</small>
          {bag.map(i=>{const x=studyCatalog.find(v=>v.id===i.id);return x&&<div className={styles.bagItem} key={i.id+i.size}>
            <img src={photo(x)} alt=""/>
            <div><b>{x.name}</b><p>Size {i.size} · {money(x.price*i.quantity)}</p>
              <button onClick={()=>change(i,-1)}>−</button> {i.quantity} <button onClick={()=>change(i,1)}>+</button>
              <button onClick={()=>setBag(old=>old.filter(v=>v!==i))}>Remove</button></div></div>})}
          <p>Subtotal {money(subtotal)} · Savings {money(savings)}</p>
          <button className={styles.primary} disabled={!bag.length} onClick={openCheckout}>Checkout</button>
          <h3>DON’T MISS OUT</h3>{studyCatalog.filter(x=>!bag.some(i=>i.id===x.id)).slice(0,2).map(x=><a className={styles.row} href={productLink(x)} key={x.id}>{x.name} · {money(x.price)}</a>)}
        </>}
        {panel==='checkout' && <div className={styles.form}>
          <p>Simulation only. Use test details. No payment is collected.</p>
          {checkout<3 && <details open><summary>Order summary · {money(subtotal-discount)}</summary>
            <input placeholder="Coupon code" value={coupon} onChange={e=>setCoupon(e.target.value.toUpperCase())}/>
            <button onClick={()=>{if(coupon==='MAFIA10')setDiscount(Math.round(subtotal*.1));else if(coupon==='FLAT100')setDiscount(Math.min(100,subtotal));else setNotice('Invalid coupon');}}>Apply</button>
          </details>}
          {checkout===0 && <form onSubmit={e=>{e.preventDefault();setCheckout(1);}}><label>Mobile number<input type="tel" pattern="[0-9]{10}" required value={phone} onChange={e=>setPhone(e.target.value)}/></label><button className={styles.primary}>Continue</button></form>}
          {checkout===1 && <form onSubmit={e=>{e.preventDefault();if(otp==='1234'){setCheckout(2);setNotice('');}else setNotice('Use demo OTP 1234');}}>
            <label>Demo OTP (1234)<input inputMode="numeric" maxLength={4} required value={otp} onChange={e=>setOtp(e.target.value)}/></label><button className={styles.primary}>Verify</button></form>}
          {checkout===2 && <form onSubmit={e=>{e.preventDefault();setCheckout(3);}}><label>Full name<input required/></label>
            <label>Pincode<input pattern="[0-9]{6}" required value={pin} onChange={e=>{const v=e.target.value;setPin(v);const loc:Record<string,string[]>={'110001':['New Delhi','Delhi'],'400001':['Mumbai','Maharashtra'],'560001':['Bengaluru','Karnataka']};setCity(loc[v]?.[0]||'');setState(loc[v]?.[1]||'');}}/></label>
            <label>City<input required value={city} onChange={e=>setCity(e.target.value)}/></label><label>State<input required value={state} onChange={e=>setState(e.target.value)}/></label>
            <label>Street address<input required/></label><label>Landmark<input/></label><button className={styles.primary}>Continue to payment</button></form>}
          {checkout===3 && <><label><input type="radio" checked={method==='prepaid'} onChange={()=>setMethod('prepaid')}/> Simulated UPI / Card</label>
            <label><input type="radio" checked={method==='cod'} onChange={()=>setMethod('cod')}/> Demo Cash on Delivery</label>
            <button className={styles.primary} onClick={()=>{const id='KM-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase();setOrder(id);try{localStorage.setItem('km-study-order',id);}catch{}setBag([]);setCheckout(5);}}>Complete demo order</button></>}
          {checkout===5 && <><h2>Demo order confirmed</h2><p>{order}</p><a href="/track-order?study=1">Track order</a></>}
          {checkout===4 && <form onSubmit={e=>{e.preventDefault();try{setFound(tracking===localStorage.getItem('km-study-order'));}catch{setFound(false);}}}>
            <label>Demo order ID<input required value={tracking} onChange={e=>setTracking(e.target.value)}/></label><button className={styles.primary}>Track</button>
            {found&&<p>Demo order recorded · Processing</p>}</form>}
          {notice&&<p role="alert">{notice}</p>}
        </div>}
      </section>
    </div>}
  </div>;
}
