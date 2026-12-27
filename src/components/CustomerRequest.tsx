'use client';
import { useRef, useState } from 'react';
import styles from './Journey.module.css';

type Kind = 'return' | 'exchange';
type Item = { id: string; title: string; remaining: number };
type Options = { items: Item[]; kinds: Kind[] };
function validOptions(value: unknown): value is Options {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<Options>;
  return Array.isArray(v.kinds) && v.kinds.every(k => k === 'return' || k === 'exchange') &&
    Array.isArray(v.items) && v.items.every(i => i && typeof i.id === 'string' &&
      typeof i.title === 'string' && Number.isInteger(i.remaining) && i.remaining >= 0 && i.remaining <= 20);
}
export default function CustomerRequest({ orderId, trackingToken }: { orderId: string; trackingToken: string }) {
  const [options, setOptions] = useState<Options | null>(null);
  const [kind, setKind] = useState<Kind>('return');
  const [item, setItem] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [retryRequired, setRetryRequired] = useState(false);
  const inFlight = useRef(false);
  const pending = useRef<{ requestKey: string; kind: Kind; itemId: string; quantity: number; reason: string } | null>(null);
  async function send(action: 'options' | 'submit') {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setMessage('');
    try {
      if (action === 'submit' && !pending.current) {
        pending.current = { requestKey: crypto.randomUUID(), kind, itemId: item, quantity, reason };
      }
      const response = await fetch('/api/commerce/customer-request', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, orderId, trackingToken,
          ...(action === 'submit' ? pending.current : {}) }) });
      const result = await response.json();
      if (!response.ok) {
        if (action === 'submit' && (response.status >= 500 || retryRequired)) throw new Error('Uncertain submission');
        setMessage(response.status === 409 ? 'Eligibility or available quantity changed. Check your order again.' :
          'Requests are currently unavailable. Please try again later.');
        if (action === 'submit') { pending.current = null; setRetryRequired(false); }
        if (response.status === 409) setOptions(null);
        return;
      }
      if (action === 'options') {
        if (!validOptions(result.data)) throw new Error('Invalid response');
        setOptions(result.data);
        setKind(result.data.kinds[0] || 'return');
        setItem(result.data.items.find((i: Item) => i.remaining > 0)?.id || '');
        setQuantity(1);
      } else {
        if (typeof result.data?.requestId !== 'string') throw new Error('Invalid response');
        pending.current = null; setRetryRequired(false);
        setSent(true); setMessage('Request received. Reference ' + result.data.requestId + '. Your request is awaiting review.');
      }
    } catch {
      if (action === 'submit') setRetryRequired(!!pending.current);
      setMessage(action === 'submit' ? 'Submission could not be confirmed. Retry the same request to avoid duplicates.' : 'Unable to check eligibility. Please try again.');
    }
    finally { inFlight.current = false; setBusy(false); }
  }
  const remaining = options?.items.find(i => i.id === item)?.remaining || 0;
  return <section className={styles.panel} aria-label="Returns and exchanges">
    <h2>Returns & exchanges</h2>
    {!options && <button type="button" className={styles.secondary} disabled={busy} onClick={() => send('options')}>Check eligibility</button>}
    {options && !sent && (!options.kinds.length || !options.items.some(i => i.remaining > 0) ?
      <p>No return or exchange options are currently available for this order.</p> :
      <form className={styles.form} onSubmit={e => { e.preventDefault(); void send('submit'); }}>
        <fieldset disabled={busy || retryRequired}>
        <legend>Request details</legend>
        <label>Request type<select aria-label="Request type" value={kind} onChange={e => setKind(e.target.value as Kind)}>
          {options.kinds.map(k => <option key={k} value={k}>{k === 'return' ? 'Return' : 'Exchange'}</option>)}</select></label>
        <label>Item<select aria-label="Item" required value={item} onChange={e => { setItem(e.target.value); setQuantity(1); }}>
          {options.items.filter(i => i.remaining > 0).map(i => <option key={i.id} value={i.id}>{i.title}</option>)}</select></label>
        <label>Quantity<select aria-label="Quantity" value={quantity} onChange={e => setQuantity(Number(e.target.value))}>
          {Array.from({length: remaining}, (_, i) => <option key={i+1} value={i+1}>{i+1}</option>)}</select></label>
        <label>Reason<textarea aria-label="Reason" required minLength={10} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></label>
        </fieldset>
        <button className={styles.button} disabled={busy || !item || !remaining}>{busy ? 'Submitting…' : retryRequired ? 'Retry same request' : 'Submit request'}</button>
      </form>)}
    {options && !sent && !options.kinds.length && <button type="button" className={styles.secondary} onClick={() => setOptions(null)}>Check again</button>}
    {message && <p role="status">{message}</p>}
  </section>;
}
