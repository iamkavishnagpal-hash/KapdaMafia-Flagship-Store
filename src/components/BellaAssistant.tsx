'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import type { BellaPiece } from '@/lib/commerce/bella-search';
import styles from './BellaExperience.module.css';

type Reply = { text: string; pieces?: BellaPiece[]; total?: number; bag?: boolean };
export default function BellaAssistant({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { clothingItems, shoeItems, clothingTotal, shoeTotal } = useCart();
  const [query, setQuery] = useState('');
  const [reply, setReply] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'search' | 'outfit'>('search');
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const el = dialog.current;
    el?.showModal();
    return () => { abort.current?.abort(); el?.close(); opener?.focus(); };
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim() || busy) return;
    const text = query.trim();
    if (/\b(cart|bag|basket)\b|कार्ट|बैग/i.test(text)) {
      if (/remove|delete|change|update|add|हटा|बदल/i.test(text))
        setReply({ text: 'Review and confirm any changes in your bag. I have not changed anything.' });
      else bag();
      return;
    }
    if (/track|order status|ऑर्डर/i.test(text)) {
      setReply({ text: 'Use Track order to securely look up your order.' }); return;
    }
    const searchMode = /outfit|complete.*fit|build.*fit|college fit|पोशाक/i.test(text) ? 'outfit' : mode;
    setBusy(true); setReply(null);
    const controller = new AbortController(); abort.current = controller;
    try {
      const response = await fetch('/api/commerce/bella', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text, mode: searchMode }), signal: controller.signal });
      const data = await response.json();
      if (response.ok && data.status === 'clarify') {
        setReply({ text: mode === 'outfit' ? 'Try a budget without size or colour constraints, then choose each size on the product page.' : 'Try a category, colour, size or budget.' }); return;
      }
      if (!response.ok || data.status !== 'ready') throw Error();
      setReply({ text: data.pieces.length ? (searchMode === 'outfit' ? 'A possible fit, based on available pieces.' : 'Here are matching pieces.') : 'No matching pieces are currently available. Try a broader search.',
        pieces: data.pieces, total: searchMode === 'outfit' ? data.total : undefined });
    } catch { if (!controller.signal.aborted) setReply({ text: 'Catalogue search is unavailable right now. You can still browse the collection.' }); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  const bag = () => setReply({ text: 'Your current bag. Prices and stock are confirmed at checkout.', bag: true });
  return <dialog ref={dialog} className={styles.assistant} aria-labelledby="bella-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className={styles.assistantHead}><div><p className={styles.kicker}>KAPDA MAFIA / SHOPPING COMPANION</p><h2 id="bella-title">Ask Bella</h2></div>
      <button type="button" onClick={onClose} aria-label="Close Ask Bella">×</button></div>
    <p>AI-assisted shopping when configured. Search and outfit suggestions use available catalogue data. Search text may be processed by the configured AI service.</p>
    <div className={styles.quick}>
      <button type="button" onClick={() => { setMode('search'); setQuery(''); }}>Find a piece</button>
      <button type="button" onClick={() => { setMode('outfit'); setQuery(''); }}>Build a fit</button>
      <button type="button" onClick={bag}>Review my bag</button>
      <Link href="/track-order" onClick={onClose}>Track an order</Link>
    </div>
    <div className={styles.reply} aria-live="polite">
      {reply && <><p>{reply.text}</p>
        {reply.text.includes('Track order') && <Link href="/track-order" onClick={onClose}>Track order ↗</Link>}
        {reply.text.includes('Review and confirm') && <Link href="/cart" onClick={onClose}>Open bag ↗</Link>}
        {reply.bag && <>{[...clothingItems,...shoeItems].length ? <ul>{[...clothingItems,...shoeItems].map(item =>
          <li key={item.id}>{item.name} · {item.size} · Qty {item.quantity} · ₹{(item.price * item.quantity).toLocaleString('en-IN')}</li>)}</ul> : <p>Your bag is empty.</p>}
          <p>Bag subtotal ₹{(clothingTotal + shoeTotal).toLocaleString('en-IN')}</p><Link href="/cart" onClick={onClose}>Open bag to make changes ↗</Link></>}
        {reply.pieces?.map(p => <Link key={p.id} href={p.href} onClick={onClose} className={styles.result}>
          {p.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt="" />
          )}
          <span><strong>{p.name}</strong><small>From ₹{p.price.toLocaleString('en-IN')} · {p.sizes.join(', ')}</small></span></Link>)}
        {reply.total !== undefined && reply.pieces?.length ? <p>Merchandise from ₹{reply.total.toLocaleString('en-IN')}. Select sizes on each product page. Shipping and taxes are confirmed at checkout.</p> : null}
      </>}
    </div>
    <form onSubmit={submit} className={styles.askForm}>
      <label htmlFor="bella-query">{mode === 'outfit' ? 'Describe your fit and budget' : 'Search the catalogue'}</label>
      <input id="bella-query" value={query} onChange={e => setQuery(e.target.value)} maxLength={300} required
        placeholder={mode === 'outfit' ? 'College fit under ₹4,000' : 'Black oversized tee under ₹1,500'} />
      <button disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
    </form>
    <Link href="/collection" onClick={onClose}>Browse collection ↗</Link>
  </dialog>;
}
