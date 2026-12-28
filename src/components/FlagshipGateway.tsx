'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from './FlagshipGateway.module.css';
import BellaPortrait from './BellaPortrait';
import StoreBayIllustration from './StoreBayIllustration';
import { rememberStore, type StoreWorld as World } from '@/lib/commerce/store-preference';

type Phase = 'shutter' | 'doors' | 'foyer';
const preferenceKey = 'km_preferred_store';

export default function FlagshipGateway({ manual = false, bellaConcept = false, showroomConcept = false, approvedFoyer, approvedBella }: { manual?: boolean; bellaConcept?: boolean; showroomConcept?: boolean; approvedFoyer?: string; approvedBella?: string }) {
  const router = useRouter();
  const firstStore = useRef<HTMLAnchorElement>(null);
  const foyerElement = useRef<HTMLImageElement>(null);
  const locked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [phase, setPhase] = useState<Phase>('shutter');
  const [instant, setInstant] = useState(false);
  const [assetFailed, setAssetFailed] = useState(false);
  const [foyerFailed, setFoyerFailed] = useState(false);
  const foyerImage = !foyerFailed ? approvedFoyer : undefined;
  const showConcept = showroomConcept && !foyerImage && !foyerFailed;
  useEffect(() => {
    // Image errors can occur before hydration attaches the onError handler.
    if (foyerElement.current?.complete && foyerElement.current.naturalWidth === 0) {
      queueMicrotask(() => setFoyerFailed(true));
    }
  }, [foyerImage]);
  const [bellaFailed, setBellaFailed] = useState(false);
  const bellaImage = !bellaFailed ? approvedBella || (bellaConcept ? '/assets/bella/character/concept-sitting.webp' : undefined) : undefined;
  const [reaction, setReaction] = useState<World | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const image = new window.Image();
    const fallback = () => { if (!cancelled) { setAssetFailed(true); setInstant(true); setPhase('foyer'); } };
    if (!manual) {
      let preferred: string | null = null;
      try { preferred = localStorage.getItem(preferenceKey); } catch {}
      if (preferred === 'clothing' || preferred === 'shoes') {
        rememberStore(preferred);
        router.replace('/store/' + preferred);
        return;
      }
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (reduced || connection?.saveData) {
      queueMicrotask(() => { if (!cancelled) { setInstant(true); setPhase('foyer'); } });
      return () => { cancelled = true; };
    }
    image.onload = () => {
      if (cancelled) return;
      timers.push(setTimeout(() => setPhase('doors'), 150));
      timers.push(setTimeout(() => setPhase('foyer'), 1900));
    };
    image.onerror = fallback;
    image.src = '/media/flagship-shutter.jpg';
    timers.push(setTimeout(() => { if (!image.complete || !image.naturalWidth) fallback(); }, 1000));
    return () => { cancelled = true; image.onload = null; image.onerror = null; timers.forEach(clearTimeout); };
  }, [manual, router]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  useEffect(() => {
    if (phase !== 'foyer' || !bellaImage) return;
    const image = new window.Image();
    image.onerror = () => setBellaFailed(true);
    image.src = bellaImage;
    return () => { image.onerror = null; };
  }, [phase, bellaImage]);

  const select = (event: React.MouseEvent<HTMLAnchorElement>, world: World) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    rememberStore(world);
    const destination = '/store/' + world;
    router.prefetch(destination);
    const navigate = () => { if (manual) router.push(destination); else router.replace(destination); };
    if (!bellaImage || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { navigate(); return; }
    setReaction(world);
    timer.current = setTimeout(navigate, 320);
  };

  const skip = () => {
    setInstant(true);
    setPhase('foyer');
    requestAnimationFrame(() => firstStore.current?.focus({ preventScroll: true }));
  };

  return <main className={styles.dialog} aria-labelledby="gateway-title">
    <noscript><style>{`.${styles.visual}{display:none!important} .${styles.bays}{visibility:visible!important} .${styles.controls}{display:none!important}`}</style></noscript>
    <div className={styles.scene} data-phase={phase} data-instant={instant} data-concept={bellaConcept} data-showroom-concept={showConcept} data-asset-failed={assetFailed} data-selected={reaction || ''}>
      {phase !== 'foyer' && <div className={styles.controls}>
        <button type="button" onClick={skip}>Skip intro <span aria-hidden="true">↗</span></button>
      </div>}
      <h1 id="gateway-title" className={styles.srOnly}>The Mafia Experience</h1>
      <div className={styles.architecture}>
        <div className={styles.foyer}>
          {foyerImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img ref={foyerElement} className={styles.foyerImage} src={foyerImage} alt="" onError={() => setFoyerFailed(true)} />
          )}
          <div className={styles.bays}>
            <Link ref={firstStore} className={styles.bay} data-world="clothing" href="/store/clothing" prefetch={false} onClick={event => select(event, 'clothing')} aria-label="Enter clothing, Kapda Mafia">
              {foyerImage && <span className={styles.approvedMobile} style={{ backgroundImage: `url("${foyerImage}")` }} />}
              {!showConcept && !foyerImage && <span className={styles.bayArt}><StoreBayIllustration world="clothing" /></span>}
              <span className={styles.bayTitle}>KAPDA MAFIA</span>
              <span className={styles.entry}>Enter clothing <span aria-hidden="true">↗</span></span>
            </Link>
            <Link className={styles.bay} data-world="shoes" href="/store/shoes" prefetch={false} onClick={event => select(event, 'shoes')} aria-label="Enter footwear, Shoes Mafia">
              {foyerImage && <span className={styles.approvedMobile} style={{ backgroundImage: `url("${foyerImage}")` }} />}
              {!showConcept && !foyerImage && <span className={styles.bayArt}><StoreBayIllustration world="shoes" /></span>}
              <span className={styles.bayTitle}>SHOES MAFIA</span>
              <span className={styles.entry}>Enter footwear <span aria-hidden="true">↗</span></span>
            </Link>
          </div>
          {reaction && bellaImage && <div className={styles.bellaReaction} data-world={reaction} aria-hidden="true" onError={() => setBellaFailed(true)}>
            <BellaPortrait src={bellaImage} pose={reaction === 'clothing' ? 'clothing-reaction' : 'footwear-reaction'} />
          </div>}
          {phase === 'foyer' && showConcept && <span className={styles.conceptLabel}>Showroom concept</span>}
          {phase === 'foyer' && !showConcept && !foyerImage && <span className={styles.conceptLabel}>Illustrated store directory</span>}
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
    </div>
  </main>;
}
