'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './FlagshipGateway.module.css';

type Phase = 'shutter' | 'doors' | 'foyer';
const preferenceKey = 'km_preferred_store';
const readPreference = () => {
  try { return localStorage.getItem(preferenceKey); } catch { return null; }
};

export default function FlagshipGateway({ manual = false }: { manual?: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('shutter');
  const [instant, setInstant] = useState(false);
  const [shutterReady, setShutterReady] = useState(false);
  const firstStore = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (!manual) {
        // Deep links never enter this component. Preserve campaign arrivals at the root too.
        const external = document.referrer && !document.referrer.startsWith(window.location.origin + '/');
        if (external || window.location.search) return;
        const preferred = readPreference();
        if (preferred === 'shoes') { router.replace('/store/shoes'); return; }
        if (preferred === 'clothing' || preferred === 'visited') return;
      }
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (reduced || connection?.saveData) { setInstant(true); setPhase('foyer'); }
      setOpen(true);
    });
    return () => { cancelled = true; };
  }, [manual, router]);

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
      let frame = 0;
      const first = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setPhase('doors')); });
      return () => { cancelAnimationFrame(first); cancelAnimationFrame(frame); };
    }
    const timer = window.setTimeout(() => setPhase('foyer'), 1700);
    return () => window.clearTimeout(timer);
  }, [open, phase, shutterReady]);

  useEffect(() => {
    if (open && phase === 'foyer' && dialog.current?.contains(document.activeElement)) {
      firstStore.current?.focus({ preventScroll: true });
    }
  }, [open, phase]);

  const enter = (world: 'clothing' | 'shoes') => {
    try { localStorage.setItem(preferenceKey, world); } catch {}
    setOpen(false);
  };
  const dismiss = () => {
    if (phase !== 'foyer') { setInstant(true); setPhase('foyer'); return; }
    const preferred = readPreference();
    try { if (!preferred) localStorage.setItem(preferenceKey, 'visited'); } catch {}
    setOpen(false);
    if (manual) router.replace(preferred === 'shoes' ? '/store/shoes' : '/store/clothing');
  };

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="gateway-title"
    onCancel={event => { event.preventDefault(); dismiss(); }}>
    {open && <div className={styles.scene} data-phase={phase} data-instant={instant}>
      <div className={styles.sceneHeader}>
        <span>KAPDA MAFIA <span className={styles.times}>×</span> SHOES MAFIA</span>
        {phase === 'foyer'
          ? <button key="close" type="button" onClick={dismiss}>Close gateway <span aria-hidden="true">↗</span></button>
          : <button key="skip" type="button" onClick={() => { setInstant(true); setPhase('foyer'); }}>Skip intro <span aria-hidden="true">↗</span></button>}
      </div>
      <h1 id="gateway-title" className={styles.srOnly}>The Mafia Experience</h1>
      <div className={styles.architecture}>
        <div className={styles.foyer} aria-hidden={phase !== 'foyer'}>
          <div className={styles.bays}>
            <Link ref={firstStore} tabIndex={phase === 'foyer' ? 0 : -1} className={styles.bay} data-world="clothing" href="/store/clothing" onClick={() => enter('clothing')}>
              <span className={styles.bayNumber}>01 / APPAREL</span>
              <span className={styles.sign}>KAPDA MAFIA</span>
              <span className={styles.entry}>Enter clothing <span aria-hidden="true">↗</span></span>
            </Link>
            <Link tabIndex={phase === 'foyer' ? 0 : -1} className={styles.bay} data-world="shoes" href="/store/shoes" onClick={() => enter('shoes')}>
              <span className={styles.bayNumber}>02 / FOOTWEAR</span>
              <span className={styles.sign}>SHOES MAFIA</span>
              <span className={styles.entry}>Enter footwear <span aria-hidden="true">↗</span></span>
            </Link>
          </div>
        </div>
        <div className={styles.glass} aria-hidden="true"><i /><i /></div>
        <div className={styles.shutter} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/flagship-shutter.jpg" alt="" fetchPriority="high"
            onLoad={() => setShutterReady(true)}
            onError={() => { setInstant(true); setPhase('foyer'); }} />
        </div>
        <div className={styles.surround} aria-hidden="true" />
      </div>
      <p className={styles.caption}>{phase === 'foyer' ? 'Two stores. One destination.' : 'The flagship entrance'}</p>
    </div>}
  </dialog>;
}
