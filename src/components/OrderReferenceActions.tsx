'use client';

import { useRef, useState } from 'react';
import styles from './OrderReferenceActions.module.css';

export default function OrderReferenceActions({ orderId, token }: { orderId: string; token: string }) {
  const [manual, setManual] = useState(false);
  const [message, setMessage] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const text = 'Kapda Mafia order\nOrder ID: ' + orderId + '\nPrivate tracking reference: ' + token;
  async function copy() {
    try {
      if (!navigator.clipboard) throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setMessage('Order details copied.');
    } catch {
      setManual(true);
      setMessage('Select and copy the order details below.');
      requestAnimationFrame(() => { field.current?.focus(); field.current?.select(); });
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kapda-mafia-order-reference.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Download requested. Keep the file private.');
  }
  return <div className={styles.actions}>
    <p>Keep these details private. They allow access to your order status.</p>
    <div className={styles.buttons}>
      <button type="button" onClick={() => void copy()}>Copy order details</button>
      <button type="button" onClick={download}>Download order details</button>
    </div>
    {manual && <label>Order details<textarea aria-label="Order details" ref={field} value={text} readOnly rows={4} /></label>}
    <span role="status">{message}</span>
  </div>;
}
