'use client';
import { useRef, useState } from 'react';
import styles from './SizeGuide.module.css';

type Measurement = { size: string; footLengthCm: number };
export default function FootwearSizeGuide({ productId, preview = false }: { productId: string; preview?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [rows,setRows] = useState<Measurement[] | null>(null);
  const [error,setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  async function open() {
    dialog.current?.showModal();
    if (preview) { setRows([{size:'9',footLengthCm:26.5},{size:'10',footLengthCm:27.5}]); return; }
    if (rows) return;
    setError(false);
    const controller = new AbortController(); request.current = controller;
    try {
      const response = await fetch('/api/commerce/footwear-guide?productId='+encodeURIComponent(productId),{signal:controller.signal});
      if (!response.ok) throw Error('Unavailable');
      const body = await response.json();
      if (!Array.isArray(body.measurements)) throw Error('Invalid response');
      setRows(body.measurements.filter((m: Measurement) => typeof m.size === 'string' && Number.isFinite(m.footLengthCm)));
    } catch { if (!controller.signal.aborted) setError(true); }
  }
  return <>
    <button ref={opener} type="button" className={styles.open} onClick={open}>Footwear size guide ↗</button>
    <dialog ref={dialog} className={styles.dialog} aria-label="Footwear size guide"
      onClose={() => { request.current?.abort(); opener.current?.focus(); }}>
      <div className={styles.content}>
        <button className={styles.close} autoFocus onClick={() => dialog.current?.close()}>Close ×</button>
        <p className={styles.kicker}>FOOTWEAR / FIT</p><h2>Size guide</h2>
        {preview && <p>Illustrative measurements for design review.</p>}
        {error ? <p role="alert">The size guide is temporarily unavailable. Close and reopen to retry.</p> :
          rows === null ? <p role="status">Loading measurements…</p> : rows.length ? <>
            <p>Measure from your heel to your longest toe while standing.</p>
            <table><thead><tr><th>Size</th><th>Foot length (cm)</th></tr></thead>
              <tbody>{rows.map(row => <tr key={row.size}><th scope="row">{row.size}</th><td>{row.footLengthCm}</td></tr>)}</tbody></table>
          </> : <p>No approved size measurements are available for this pair. Contact the store for guidance.</p>}
      </div>
    </dialog>
  </>;
}
