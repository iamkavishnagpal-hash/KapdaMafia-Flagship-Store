'use client';
import { useEffect, useRef, useState } from 'react';
import styles from './StudyGateway.module.css';

type World = 'clothing' | 'shoes';
export default function StudyGateway() {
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
    let seen=false;
    try { seen=sessionStorage.getItem('km-study-entrance')==='seen'; } catch {}
    const finish=()=>{setPhase('foyer');try{sessionStorage.setItem('km-study-entrance','seen');}catch{}};
    if(reduced.current || seen) { finish(); return; }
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
  function skip(){
    timers.current.forEach(clearTimeout);
    setPhase('foyer');
    try{sessionStorage.setItem('km-study-entrance','seen');}catch{}
  }
  function enter(world:World){
    if(navigating.current) return;
    navigating.current=true;
    const url='/store/'+world+'?study=1';
    if(reduced.current){window.location.assign(url);return;}
    setSelected(world);
    timers.current.push(setTimeout(()=>window.location.assign(url),720));
  }
  return <main className={styles.gateway} data-phase={phase} aria-label="Kapda Mafia store entrance">
    <div className={styles.foyer} aria-hidden={phase!=='foyer' || !!selected}>
      {(['clothing','shoes'] as const).map(world=><a key={world} className={styles.bay}
        href={'/store/'+world+'?study=1'} tabIndex={phase==='foyer'&&!selected?0:-1}
        onClick={e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();enter(world);}}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={'/media/study/store-'+world+'.webp'} alt=""/>
        <span><small>{world==='clothing'?'MENSWEAR & STREETWEAR':'MEN’S FOOTWEAR'}</small><strong>{world==='clothing'?'KAPDA MAFIA':'SHOES MAFIA'}</strong><b>{world==='clothing'?'Enter clothing':'Enter footwear'} ↗</b></span>
      </a>)}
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
      <button className={styles.skip} onClick={skip}>Skip intro ↗</button>
    </>}
    {selected && <div className={styles.entry} ref={dialog} role="dialog" aria-modal="true" tabIndex={-1}
      aria-label={'Opening '+(selected==='clothing'?'Kapda Mafia':'Shoes Mafia')} data-open={doorsOpen}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={'/media/study/store-'+selected+'.webp'} alt=""/>
      <div className={styles.doorLeft}/><div className={styles.doorRight}/>
      <span className={styles.entryLabel}>{selected==='clothing'?'KAPDA MAFIA':'SHOES MAFIA'}</span>
      <button className={styles.skip} onClick={()=>window.location.assign('/store/'+selected+'?study=1')}>Enter store ↗</button>
    </div>}
    <noscript><style>{'.'+styles.foyer+'{visibility:visible!important} .'+styles.scene+'{display:none!important}'}</style></noscript>
  </main>;
}

