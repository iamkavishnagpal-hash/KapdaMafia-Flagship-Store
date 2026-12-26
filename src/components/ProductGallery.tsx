'use client';
import { useRef, useState } from 'react';
import type { ProductMedia } from '@/types/ecommerce';
import styles from './ProductGallery.module.css';

export default function ProductGallery({ images, index, onIndex }: {
  images: ProductMedia[]; index: number; onIndex: (index: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const markFailed = (id: string) => setFailed(previous => new Set(previous).add(id));
  const move = (delta: number) => onIndex((index + delta + images.length) % images.length);
  const image = images[index] || images[0];
  return <section aria-label="Product photographs" className={styles.gallery}>
    <div className={styles.photo}
      onTouchStart={e => { const t=e.touches[0]; touchStart.current={x:t.clientX,y:t.clientY}; }}
      onTouchEnd={e => {
        const start=touchStart.current; touchStart.current=null;
        if (!start) return;
        const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
        if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5) move(dx<0?1:-1);
      }}>
      {failed.has(image.id) ? <div className={styles.unavailable} role="status">Photograph unavailable</div> : <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt={image.alt} onError={() => markFailed(image.id)} />
        <button ref={opener} className={styles.zoom} onClick={() => dialog.current?.showModal()}>Enlarge ↗</button>
      </>}
    </div>
    <div className={styles.controls}>
      <div className={styles.thumbs}>{images.map((m,i) => <button key={m.id} aria-label={'Show ' + m.view + ' photograph'} aria-pressed={i===index} onClick={() => onIndex(i)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {failed.has(m.id) ? <span>{m.view}</span> : <img src={m.url} alt="" onError={() => markFailed(m.id)} />}</button>)}</div>
      {images.length>1 && <div className={styles.arrows}><button aria-label="Previous photograph" onClick={() => move(-1)}>←</button>
        <span aria-live="polite">{index+1} / {images.length}</span><button aria-label="Next photograph" onClick={() => move(1)}>→</button></div>}
    </div>
    <dialog ref={dialog} className={styles.dialog} aria-label="Enlarged product photograph"
      onClose={() => opener.current?.focus()}
      onClick={e => { if(e.target===e.currentTarget) dialog.current?.close(); }}
      onKeyDown={e => { if(e.key==='ArrowLeft'||e.key==='ArrowRight') { e.preventDefault(); move(e.key==='ArrowLeft'?-1:1); } }}>
      <div className={styles.dialogContent}>
        <button className={styles.close} onClick={() => dialog.current?.close()} autoFocus>Close ×</button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.url} alt={image.alt} onError={() => markFailed(image.id)} />
        {images.length>1 && <div className={styles.arrows}><button aria-label="Previous enlarged photograph" onClick={() => move(-1)}>←</button>
          <span aria-live="polite">{index+1} / {images.length}</span><button aria-label="Next enlarged photograph" onClick={() => move(1)}>→</button></div>}
      </div>
    </dialog>
  </section>;
}
