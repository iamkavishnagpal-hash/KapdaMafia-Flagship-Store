'use client';
import { useEffect, useState } from 'react';
import styles from './StudyGateway.module.css';

export default function StudyGateway() {
  const [phase,setPhase]=useState<'shutter'|'doors'|'foyer'>('shutter');
  useEffect(()=>{
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData) {
      queueMicrotask(()=>setPhase('foyer')); return;
    }
    const doors=setTimeout(()=>setPhase('doors'),120);
    const foyer=setTimeout(()=>setPhase('foyer'),1900);
    return ()=>{clearTimeout(doors);clearTimeout(foyer);};
  },[]);
  return <main className={styles.gateway} data-phase={phase} aria-label="Kapda Mafia store entrance">
    <div className={styles.foyer} aria-hidden={phase!=='foyer'}>
      {(['clothing','shoes'] as const).map(world=><a key={world} className={styles.bay} href={'/store/'+world+'?study=1'} tabIndex={phase==='foyer'?0:-1}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={'/media/study/store-'+world+'.webp'} alt=""/>
        <span><small>{world==='clothing'?'MENSWEAR & STREETWEAR':'MEN’S FOOTWEAR'}</small><strong>{world==='clothing'?'KAPDA MAFIA':'SHOES MAFIA'}</strong><b>{world==='clothing'?'Enter clothing':'Enter footwear'} ↗</b></span>
      </a>)}
    </div>
    {phase!=='foyer' && <><svg className={styles.scene} viewBox="0 0 1024 576" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><clipPath id="study-aperture"><rect x="142" y="28" width="738" height="471"/></clipPath>
      <clipPath id="study-frame"><path clipRule="evenodd" d="M0 0H1024V576H0Z M142 28V499H880V28Z"/></clipPath>
      <linearGradient id="study-glass" x2="1" y2="1"><stop stopColor="#d8dfdc" stopOpacity=".38"/><stop offset=".42" stopColor="#fff" stopOpacity=".08"/><stop offset=".44" stopColor="#fff" stopOpacity=".32"/><stop offset="1" stopColor="#171410" stopOpacity=".2"/></linearGradient></defs>
      <g clipPath="url(#study-aperture)">
        <g className={styles.left}><rect x="142" y="28" width="369" height="471" fill="url(#study-glass)" stroke="#51483c" strokeWidth="5"/></g>
        <g className={styles.right}><rect x="511" y="28" width="369" height="471" fill="url(#study-glass)" stroke="#51483c" strokeWidth="5"/></g>
        <g className={styles.shutter}><image href="/media/flagship-shutter.jpg" width="1024" height="576"/></g>
      </g>
      <image href="/media/flagship-shutter.jpg" width="1024" height="576" clipPath="url(#study-frame)"/>
    </svg><button className={styles.skip} onClick={()=>setPhase('foyer')}>Skip intro ↗</button></>}
    <noscript><style>{'.'+styles.foyer+'{visibility:visible!important} .'+styles.scene+'{display:none!important}'}</style></noscript>
  </main>;
}
