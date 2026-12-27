'use client';
import { useEffect, useRef, useState } from 'react';
import type { ProductMedia } from '@/types/ecommerce';
import styles from './ProductGallery.module.css';
import { responsiveMedia } from '@/lib/commerce/responsive-media';

export default function ProductGallery({ images, index, onIndex }: {
  images: ProductMedia[]; index: number; onIndex: (index: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const gallery = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const broken = Array.from(gallery.current?.querySelectorAll<HTMLImageElement>('img[data-media-id]') || [])
      .filter(img => img.complete && img.naturalWidth === 0)
      .map(img => img.dataset.mediaId!);
    if (broken.length) queueMicrotask(() => setFailed(previous => new Set([...previous, ...broken])));
  }, [images]);
  const markFailed = (id: string) => setFailed(previous => new Set(previous).add(id));
  const move = (delta: number) => onIndex((index + delta + images.length) % images.length);
  const image = images[index] || images[0];
  const enlarge = (i: number, button: HTMLButtonElement) => {
    opener.current = button;
    onIndex(i);
    setZoomOpen(true);
    dialog.current?.showModal();
  };
  return <section ref={gallery} aria-label="Product photographs" className={styles.gallery}>
    {images.length > 1 && <div className={styles.desktopGrid}>
      {images.map((m, i) => <figure key={m.id}>
        {failed.has(m.id) ? <div className={styles.tileMissing}>Photograph unavailable</div> :
          <button type="button" onClick={e => enlarge(i, e.currentTarget)} aria-label={'Enlarge ' + m.view + ' photograph'}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img data-media-id={m.id} src={m.url} {...responsiveMedia(m.url, "(max-width: 760px) 100vw, 45vw")} alt={m.alt} loading={i === 0 ? 'eager' : 'lazy'} decoding="async" onError={() => markFailed(m.id)} />
          </button>}
        <figcaption><span>{m.view}</span><span>{String(i + 1).padStart(2, '0')}</span></figcaption>
      </figure>)}
    </div>}
    <div className={styles.photo} data-multiple={images.length > 1}
      onTouchStart={e => { const t=e.touches[0]; touchStart.current={x:t.clientX,y:t.clientY}; }}
      onTouchEnd={e => {
        const start=touchStart.current; touchStart.current=null;
        if (!start) return;
        const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
        if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5) move(dx<0?1:-1);
      }}>
      {failed.has(image.id) ? <div className={styles.unavailable} role="status">Photograph unavailable</div> : <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img data-media-id={image.id} src={image.url} {...responsiveMedia(image.url, "100vw")} alt={image.alt} decoding="async" onError={() => markFailed(image.id)} />
        <button className={styles.zoom} onClick={e => enlarge(index, e.currentTarget)}>Enlarge ↗</button>
      </>}
    </div>
    <div className={styles.controls} data-multiple={images.length > 1}>
      <div className={styles.thumbs}>{images.map((m,i) => <button key={m.id} aria-label={'Show ' + m.view + ' photograph'} aria-pressed={i===index} onClick={() => onIndex(i)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {failed.has(m.id) ? <span>{m.view}</span> : <img data-media-id={m.id} src={m.url} {...responsiveMedia(m.url, "80px")} alt="" loading="lazy" decoding="async" onError={() => markFailed(m.id)} />}</button>)}</div>
      {images.length>1 && <div className={styles.arrows}><button aria-label="Previous photograph" onClick={() => move(-1)}>←</button>
        <span aria-live="polite">{index+1} / {images.length}</span><button aria-label="Next photograph" onClick={() => move(1)}>→</button></div>}
    </div>
    <dialog ref={dialog} className={styles.dialog} aria-label="Enlarged product photograph"
      onClose={() => { setZoomOpen(false); opener.current?.focus(); }}
      onClick={e => { if(e.target===e.currentTarget) dialog.current?.close(); }}
      onKeyDown={e => { if(e.key==='ArrowLeft'||e.key==='ArrowRight') { e.preventDefault(); move(e.key==='ArrowLeft'?-1:1); } }}>
      <div className={styles.dialogContent}>
        <button className={styles.close} onClick={() => dialog.current?.close()} autoFocus>Close ×</button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {zoomOpen && <img src={image.url} alt={image.alt} decoding="async" onError={() => markFailed(image.id)} />}
        {images.length>1 && <div className={styles.arrows}><button aria-label="Previous enlarged photograph" onClick={() => move(-1)}>←</button>
          <span aria-live="polite">{index+1} / {images.length}</span><button aria-label="Next enlarged photograph" onClick={() => move(1)}>→</button></div>}
      </div>
    </dialog>
  </section>;
}
