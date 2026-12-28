'use client';
import { useRef, useState } from 'react';
import styles from './SizeGuide.module.css';
import { suggestFit, targetGarmentWidth, type FitPreference, type Measurement } from '@/lib/commerce/size-guide';

export default function SizeGuide({ productId, availableSizes, onSelect, previewMeasurements, selectedSize }: {
  productId: string; availableSizes: string[]; onSelect: (size: string) => void; previewMeasurements?: Measurement[]; selectedSize?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  const [measurements,setMeasurements] = useState<Measurement[] | null>(null);
  const [error,setError] = useState(false);
  const [width,setWidth] = useState('');
  const [bodyChest,setBodyChest] = useState('');
  const [ease,setEase] = useState('');
  const [source,setSource] = useState<'garment' | 'body' | 'selected'>('garment');
  const [preference,setPreference] = useState<FitPreference>('match');
  async function open() {
    dialog.current?.showModal(); setError(false); setWidth(''); setBodyChest(''); setEase('');
    setSource('garment'); setPreference('match');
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
  const selectedMeasurement = measurements?.find(m => m.size === selectedSize);
  const target = source === 'body' ? (bodyChest && ease ? targetGarmentWidth(Number(bodyChest), Number(ease)) : undefined) :
    source === 'selected' ? selectedMeasurement?.chestWidthCm : width ? Number(width) : undefined;
  const suggestion = measurements && target !== undefined ? suggestFit(measurements, target, preference) : undefined;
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
          <label>Measurement source<select value={source} onChange={e => setSource(e.target.value as typeof source)}>
            <option value="garment">A garment you own</option><option value="body">Body chest measurement</option>
            {selectedMeasurement && <option value="selected">Selected size ({selectedSize})</option>}
          </select></label>
          {source === 'garment' && <label>Preferred garment chest width (cm)<input type="number" min="1" max="200" step="0.1" value={width} onChange={e => setWidth(e.target.value)} /></label>}
          {source === 'body' && <>
            <p>Measure around your chest. Enter the extra circumference you want in the garment as ease.</p>
            <label>Body chest circumference (cm)<input type="number" min="1" max="400" step="0.1" value={bodyChest} onChange={e => setBodyChest(e.target.value)} /></label>
            <label>Desired ease (cm)<input type="number" min="0" max="200" step="0.1" value={ease} onChange={e => setEase(e.target.value)} /></label>
          </>}
          <label>Fit preference<select value={preference} onChange={e => setPreference(e.target.value as FitPreference)}>
            <option value="match">Match or slightly roomier</option><option value="roomier">Roomier</option><option value="closer">Closer</option>
          </select></label>
          <p>Match uses the smallest listed width at or above your target. Roomier uses the next width above it. Closer uses the largest width at or below it.</p>
          {target !== undefined && <p role="status">{suggestion ? 'Suggested size: '+suggestion.size+' · '+suggestion.chestWidthCm+' cm flat width.' : 'No listed size matches this preference.'} Fit can vary by fabric and cut.</p>}
          {suggestion && availableSizes.includes(suggestion.size) && <button className={styles.choose} onClick={() => {onSelect(suggestion.size); close();}}>Select size {suggestion.size}</button>}
          {suggestion && !availableSizes.includes(suggestion.size) && <p>This size is currently unavailable in this colour.</p>}
         </>}
      </div>
    </dialog>
  </>;
}
