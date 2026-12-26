'use client';
import { useRef, useState } from 'react';
import styles from './SizeGuide.module.css';
import { suggestSize, type Measurement } from '@/lib/commerce/size-guide';

export default function SizeGuide({ productId, availableSizes, onSelect, previewMeasurements }: {
  productId: string; availableSizes: string[]; onSelect: (size: string) => void; previewMeasurements?: Measurement[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const [measurements,setMeasurements] = useState<Measurement[] | null>(null);
  const [error,setError] = useState(false);
  const [width,setWidth] = useState('');
  async function open() {
    dialog.current?.showModal(); setError(false); setWidth('');
    if (previewMeasurements) { setMeasurements(previewMeasurements); return; }
    if (measurements) return;
    request.current?.abort();
    const controller = new AbortController(); request.current=controller;
    try {
      const response = await fetch('/api/commerce/size-guide?productId='+encodeURIComponent(productId), {signal:controller.signal});
      if (!response.ok) throw new Error('Unavailable');
      const body = await response.json();
      if (!Array.isArray(body.measurements)) throw new Error('Invalid guide');
      setMeasurements(body.measurements.filter((m: Measurement) => typeof m.size==='string' &&
        Number.isFinite(m.chestWidthCm) && m.chestWidthCm>0 && Number.isFinite(m.lengthCm) && m.lengthCm>0));
    } catch { if (!controller.signal.aborted) setError(true); }
  }
  const close = () => dialog.current?.close();
  const suggestion = measurements && width ? suggestSize(measurements, Number(width)) : undefined;
  return <>
    <button ref={opener} type="button" className={styles.open} onClick={open}>Size guide ↗</button>
    <dialog ref={dialog} className={styles.dialog} aria-label="Product size guide"
      onClose={() => { request.current?.abort(); opener.current?.focus(); }}
      onClick={e => { if(e.target===e.currentTarget) close(); }}>
      <div className={styles.content}>
        <button className={styles.close} onClick={close} autoFocus>Close ×</button>
        <p className={styles.kicker}>KAPDA MAFIA / FIT</p><h2>Size guide</h2>
        {error ? <p role="alert">The size guide is temporarily unavailable. Please try again later.</p> :
         measurements === null ? <p role="status">Loading measurements…</p> :
         !measurements.length ? <p>No approved measurements are available for this piece yet. Compare with a garment you already own or contact the store.</p> :
         <>
          <p>Garment measurements in centimetres, laid flat. Measure across the chest of a similar garment from side to side.</p>
          <table><thead><tr><th>Size</th><th>Chest width</th><th>Length</th></tr></thead>
            <tbody>{measurements.map(m => <tr key={m.size}><th scope="row">{m.size}</th><td>{m.chestWidthCm}</td><td>{m.lengthCm}</td></tr>)}</tbody></table>
          <label>Preferred garment chest width (cm)<input type="number" min="1" max="200" step="0.1" value={width} onChange={e => setWidth(e.target.value)} /></label>
          {width && <p role="status">{suggestion ? 'Closest size at or above your measurement: '+suggestion.size : 'No listed size meets this measurement.'}</p>}
          {suggestion && availableSizes.includes(suggestion.size) && <button className={styles.choose} onClick={() => {onSelect(suggestion.size); close();}}>Select size {suggestion.size}</button>}
          {suggestion && !availableSizes.includes(suggestion.size) && <p>This size is currently unavailable in this colour.</p>}
         </>}
      </div>
    </dialog>
  </>;
}
