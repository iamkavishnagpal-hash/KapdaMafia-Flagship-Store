'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './FlagshipGateway.module.css';
import BellaPortrait from './BellaPortrait';

type Phase = 'shutter' | 'doors' | 'foyer';
const preferenceKey = 'km_preferred_store';
const sessionKey = 'km_gateway_completed';
const readPreference = () => {
  try { return localStorage.getItem(preferenceKey); } catch { return null; }
};

export default function FlagshipGateway({ manual = false, bellaConcept = false }: { manual?: boolean; bellaConcept?: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('shutter');
  const [instant, setInstant] = useState(false);
  const [shutterReady, setShutterReady] = useState(false);
  const firstStore = useRef<HTMLAnchorElement>(null);
  const [reaction, setReaction] = useState<'clothing' | 'shoes' | null>(null);
  const bellaReady = useRef(false);
  const reactionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!bellaConcept) return;
    const image = new window.Image();
    image.onload = () => { bellaReady.current = true; };
    image.onerror = () => { bellaReady.current = false; };
    image.src = '/assets/bella/character/concept-sitting.webp';
    return () => { image.onload = null; image.onerror = null; };
  }, [bellaConcept]);
  useEffect(() => () => { if (reactionTimer.current) clearTimeout(reactionTimer.current); }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (!manual) {
        // Deep links never enter this component. Preserve campaign arrivals at the root too.
        const external = document.referrer && !document.referrer.startsWith(window.location.origin + '/');
        if (external || window.location.search) return;
        try {
          if (sessionStorage.getItem(sessionKey) === 'true') {
            if (readPreference() === 'shoes') router.replace('/store/shoes');
            return;
          }
        } catch {}
      }
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (reduced || connection?.saveData) { setInstant(true); setPhase('foyer'); }
      setOpen(true);
    });
    return () => { cancelled = true; };
  }, [manual, router]);

  useEffect(() => {
    if (!open || phase !== 'shutter') return;
    const image = new window.Image();
    image.onload = () => setShutterReady(true);
    image.onerror = () => { setInstant(true); setPhase('foyer'); };
    image.src = '/media/flagship-shutter.jpg';
    return () => { image.onload = null; image.onerror = null; };
  }, [open, phase]);

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    return () => { if (element.open) element.close(); };
  }, [open]);

  useEffect(() => {
    if (!open || phase === 'foyer') return;
    if (phase === 'shutter') {
      if (!shutterReady) {
        const fallback = window.setTimeout(() => { setInstant(true); setPhase('foyer'); }, 800);
        return () => window.clearTimeout(fallback);
      }
      const timer = window.setTimeout(() => setPhase('doors'), 180);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setPhase('foyer'), 1650);
    return () => window.clearTimeout(timer);
  }, [open, phase, shutterReady]);

  useEffect(() => {
    if (open && phase === 'foyer' && dialog.current?.contains(document.activeElement)) {
      firstStore.current?.focus({ preventScroll: true });
    }
  }, [open, phase]);

  const enter = (world: 'clothing' | 'shoes') => {
    try { localStorage.setItem(preferenceKey, world); } catch {}
    try { sessionStorage.setItem(sessionKey, 'true'); } catch {}
    setOpen(false);
  };
  const select = (event: React.MouseEvent<HTMLAnchorElement>, world: 'clothing' | 'shoes') => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (reaction) { event.preventDefault(); return; }
    event.preventDefault();
    const destination = '/store/' + world;
    if (!bellaConcept || !bellaReady.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      enter(world);
      router.push(destination);
      return;
    }
    router.prefetch(destination);
    setReaction(world);
    reactionTimer.current = setTimeout(() => { enter(world); router.push(destination); }, 480);
  };
  const dismiss = () => {
    if (phase !== 'foyer') { setInstant(true); setPhase('foyer'); return; }
    const preferred = readPreference();
    try { if (!preferred) localStorage.setItem(preferenceKey, 'visited'); } catch {}
    try { sessionStorage.setItem(sessionKey, 'true'); } catch {}
    setOpen(false);
    if (manual) router.replace(preferred === 'shoes' ? '/store/shoes' : '/store/clothing');
  };

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="gateway-title"
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    {open && <div className={styles.scene} data-phase={phase} data-instant={instant} data-concept={bellaConcept}>
      {(phase !== 'foyer' || manual) && <div className={styles.controls}>
        {phase === 'foyer'
          ? <button key="close" type="button" onClick={dismiss}>Close gateway <span aria-hidden="true">↗</span></button>
          : <button key="skip" type="button" onClick={() => { setInstant(true); setPhase('foyer'); }}>Skip intro <span aria-hidden="true">↗</span></button>}
      </div>}
      <h1 id="gateway-title" className={styles.srOnly}>The Mafia Experience</h1>
      <div className={styles.architecture}>
        <div className={styles.foyer} aria-hidden={phase !== 'foyer'}>
          <div className={styles.bays}>
            <Link ref={firstStore} tabIndex={phase === 'foyer' ? 0 : -1} className={styles.bay} data-world="clothing" href="/store/clothing" onClick={event => select(event, 'clothing')} aria-label="Enter clothing, Kapda Mafia">
              <span className={styles.bayTitle}>KAPDA MAFIA</span>
              <span className={styles.entry}>Enter clothing <span aria-hidden="true">↗</span></span>
            </Link>
            <Link tabIndex={phase === 'foyer' ? 0 : -1} className={styles.bay} data-world="shoes" href="/store/shoes" onClick={event => select(event, 'shoes')} aria-label="Enter footwear, Shoes Mafia">
              <span className={styles.bayTitle}>SHOES MAFIA</span>
              <span className={styles.entry}>Enter footwear <span aria-hidden="true">↗</span></span>
            </Link>
          </div>
          {reaction && <div className={styles.bellaReaction} data-world={reaction}>
            <BellaPortrait pose={reaction === 'clothing' ? 'clothing-reaction' : 'footwear-reaction'} />
            <span>Character concept</span>
          </div>}
          {bellaConcept && phase === 'foyer' && <span className={styles.conceptLabel}>Showroom concept</span>}
        </div>
        <svg className={styles.visual} viewBox="0 0 1024 576" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <clipPath id="gateway-aperture"><rect x="142" y="28" width="738" height="471" /></clipPath>
            <clipPath id="gateway-frame"><path clipRule="evenodd" d="M0 0H1024V576H0Z M142 28V499H880V28Z" /></clipPath>
            <linearGradient id="gateway-glass" x2="1" y2="1">
              <stop stopColor="#cbd8d5" stopOpacity=".28" />
              <stop offset=".4" stopColor="#e3e9e5" stopOpacity=".06" />
              <stop offset=".42" stopColor="#fff" stopOpacity=".24" />
              <stop offset="1" stopColor="#161410" stopOpacity=".18" />
            </linearGradient>
          </defs>
          <g clipPath="url(#gateway-aperture)">
            <g className={styles.door + ' ' + styles.doorLeft}>
              <rect x="142" y="28" width="369" height="471" fill="url(#gateway-glass)" stroke="#51483c" strokeWidth="5" />
            </g>
            <g className={styles.door + ' ' + styles.doorRight}>
              <rect x="511" y="28" width="369" height="471" fill="url(#gateway-glass)" stroke="#51483c" strokeWidth="5" />
            </g>
            <g className={styles.shutter}>
              <g clipPath="url(#gateway-aperture)"><image href="/media/flagship-shutter.jpg" width="1024" height="576" /></g>
            </g>
          </g>
          <image href="/media/flagship-shutter.jpg" width="1024" height="576" clipPath="url(#gateway-frame)" />
        </svg>
      </div>
    </div>}
  </dialog>;
}
