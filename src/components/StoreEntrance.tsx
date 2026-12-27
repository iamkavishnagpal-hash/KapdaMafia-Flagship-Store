'use client';
import { useEffect, useRef, useState } from 'react';
import styles from './StoreEntrance.module.css';
import StoreBayIllustration from './StoreBayIllustration';
import { rememberStore } from '@/lib/commerce/store-preference';

type World = 'clothing' | 'shoes';
export default function StoreEntrance({preview=false,conceptArt=false}: {preview?:boolean;conceptArt?:boolean}) {
  const [phase,setPhase]=useState<'shutter'|'opening'|'foyer'>('shutter');
  const [selected,setSelected]=useState<World|null>(null);
  const [doorsOpen,setDoorsOpen]=useState(false);
  const navigating=useRef(false);
  const timers=useRef<ReturnType<typeof setTimeout>[]>([]);
  const dialog=useRef<HTMLDivElement>(null);
  const reduced=useRef(false);
  useEffect(()=>{
    reduced.current=window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !!(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData;
    const finish=()=>setPhase('foyer');
    if(reduced.current) { finish(); return; }
    timers.current.push(setTimeout(()=>setPhase('opening'),100));
    timers.current.push(setTimeout(finish,1250));
    return ()=>timers.current.forEach(clearTimeout);
  },[]);
  useEffect(()=>{
    if(!selected) return;
    dialog.current?.focus();
    let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>setDoorsOpen(true));});
    return ()=>cancelAnimationFrame(frame);
  },[selected]);
  useEffect(()=>{
    if(phase!=='foyer' || !conceptArt) return;
    // Warm the selected interior without delaying the store choice.
    const images=['clothing','shoes'].map(world=>{const image=new Image();image.src='/media/foyer-'+world+'.webp';return image;});
    return ()=>{images.length=0;};
  },[phase,conceptArt]);
  function enter(world:World){
    if(navigating.current) return;
    navigating.current=true;
    if(!preview) rememberStore(world);
    const url='/store/'+world+(preview?'?study=1':'');
    if(reduced.current){window.location.assign(url);return;}
    setSelected(world);
    timers.current.push(setTimeout(()=>window.location.assign(url),720));
  }
  return <main className={styles.gateway} data-phase={phase} aria-label="Kapda Mafia store entrance">
    <div className={styles.foyer} aria-hidden={phase!=='foyer' || !!selected}>
      <div className={styles.facade}>
        <header className={styles.sign}><strong>KAPDA MAFIA</strong><span>Select your store</span></header>
        <div className={styles.displays}>
          {conceptArt && <picture className={styles.displayArt}>
            <source media="(max-width: 900px)" srcSet="/media/store-display-mobile.webp"/>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/media/store-display-desktop.webp" alt=""/>
          </picture>}
          {(['clothing','shoes'] as const).map(world=><a key={world} className={styles.bay} data-world={world}
            href={'/store/'+world+(preview?'?study=1':'')} tabIndex={phase==='foyer'&&!selected?0:-1}
            onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();enter(world);}}>
            {!conceptArt && <div className={styles.illustration}><StoreBayIllustration world={world}/></div>}
            <strong>{world==='clothing'?<>KAPDA<br/>MAFIA</>:<>SHOES<br/>MAFIA</>}</strong>
            <b>{world==='clothing'?'Enter clothing':'Enter footwear'} <span aria-hidden="true">↗</span></b>
          </a>)}
        </div>
      </div>
    </div>
    {phase!=='foyer' && <>
      <svg className={styles.scene+' '+styles.desktop} viewBox="0 0 1024 576" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><clipPath id="km-shutter"><rect x="142" y="28" width="738" height="471"/></clipPath>
        <clipPath id="km-frame"><path clipRule="evenodd" d="M0 0H1024V576H0Z M142 28V499H880V28Z"/></clipPath></defs>
        <g clipPath="url(#km-shutter)">
          <g className={styles.shutter}><image href="/media/flagship-shutter.jpg" width="1024" height="576"/></g>
        </g>
        <image href="/media/flagship-shutter.jpg" width="1024" height="576" clipPath="url(#km-frame)"/>
      </svg>
      <svg className={styles.scene+' '+styles.mobile} viewBox="0 0 390 844" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id="km-mobile-aperture"><rect x="17" y="24" width="356" height="793"/></clipPath>
          <linearGradient id="km-metal" x2="0" y2="1">
            <stop stopColor="#38312b"/><stop offset=".18" stopColor="#211c19"/>
            <stop offset=".78" stopColor="#181512"/><stop offset="1" stopColor="#0b0a09"/>
          </linearGradient>
          <pattern id="km-slats" width="356" height="12" patternUnits="userSpaceOnUse">
            <rect width="356" height="12" fill="url(#km-metal)"/>
          </pattern>
          <linearGradient id="km-edge"><stop stopColor="#100e0d"/><stop offset=".5" stopColor="#51453a"/><stop offset="1" stopColor="#171310"/></linearGradient>
          <linearGradient id="km-blend" x2="0" y2="1"><stop stopColor="white" stopOpacity="0"/><stop offset=".13" stopColor="white"/><stop offset=".87" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
          <mask id="km-art-mask"><rect x="17" y="242" width="356" height="360" fill="url(#km-blend)"/></mask>
        </defs>

        <g clipPath="url(#km-mobile-aperture)">

          <g className={styles.shutter}>
            <rect x="17" y="24" width="356" height="793" fill="url(#km-slats)"/>
            <image href="/media/flagship-shutter.jpg" x="-129" y="242" width="648" height="360" mask="url(#km-art-mask)"/>
          </g>
        </g>
        <path d="M0 0H17V844H0Z M373 0H390V844H373Z M0 0H390V24H0Z M0 817H390V844H0Z" fill="url(#km-edge)"/>
        <path d="M16 95V690 M374 95V690" stroke="#a91518" strokeWidth="2"/>
      </svg>

    </>}
    {selected && <div className={styles.entry} ref={dialog} role="dialog" aria-modal="true" tabIndex={-1}
      aria-label={'Opening '+(selected==='clothing'?'Kapda Mafia':'Shoes Mafia')} data-open={doorsOpen}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div className={styles.entryScene}>
        {conceptArt ? <img src={'/media/foyer-'+selected+'.webp'} alt=""/> : <StoreBayIllustration world={selected}/>}
      </div>
      <div className={styles.doorLeft} aria-hidden="true"/><div className={styles.doorRight} aria-hidden="true"/>
      <div className={styles.tracks} aria-hidden="true"/>

    </div>}
    <noscript><style>{'.'+styles.foyer+'{visibility:visible!important} .'+styles.scene+'{display:none!important}'}</style></noscript>
  </main>;
}

