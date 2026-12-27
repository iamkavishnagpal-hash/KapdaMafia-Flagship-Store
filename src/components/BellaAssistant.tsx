'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import type { BellaPiece } from '@/lib/commerce/bella-search';
import styles from './BellaExperience.module.css';
import { useBagReview } from './useBagReview';
import ProductThumbnail from './ProductThumbnail';

type Reply = { text: string; pieces?: BellaPiece[]; total?: number; bag?: boolean };
export default function BellaAssistant({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { clothingItems, shoeItems } = useCart();
  const [query, setQuery] = useState('');
  const [reply, setReply] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'search' | 'outfit'>('search');
  const abort = useRef<AbortController | null>(null);
  const items = [...clothingItems, ...shoeItems];
  const bagReview = useBagReview(items, !!reply?.bag);
  const verifiedTotal = items.reduce((sum, item) => sum + Math.round((bagReview.review.prices[item.id] ?? 0) * 100) * item.quantity, 0);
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
        setReply({ text: mode === 'outfit' ? 'Please specify one colour and one size at a time, or search each piece separately.' : 'Try a category, colour, size or budget.' }); return;
      }
      if (!response.ok || data.status !== 'ready') throw Error();
      setReply({ text: data.pieces.length ? (searchMode === 'outfit' ? 'A possible fit, based on available pieces.' : 'Here are matching pieces.') : 'No matching pieces are currently available. Try a broader search.',
        pieces: data.pieces, total: searchMode === 'outfit' ? data.total : undefined });
    } catch { if (!controller.signal.aborted) setReply({ text: 'Catalogue search is unavailable right now. You can still browse the collection.' }); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  const bag = () => setReply({ text: 'Your current bag. Availability and prices are checked against the catalogue.', bag: true });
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
        {reply.bag && <>
          {!items.length ? <p>Your bag is empty.</p> : items.length > 50 ? <p>Open your bag to review all items.</p> :
            bagReview.status === 'loading' ? <p>Checking your bag…</p> :
            bagReview.status === 'failed' ? <><p>Current prices could not be checked.</p>
              <button type="button" onClick={bagReview.retry}>Retry</button></> :
            <>
              <ul className={styles.bagList}>{items.map(item => {
                const product = bagReview.products.find(p => p.id === item.productId && p.storeWorld === item.storeWorld);
                const variant = product?.variants.find(v => v.sizes.some(s => s.variantId === item.variantId));
                const image = variant?.images.find(i => i.view === 'front') || variant?.images[0];
                const price = bagReview.review.prices[item.id];
                return <li key={item.id}>
                  {image && <ProductThumbnail src={image.url} className={styles.bagImage} />}
                  <span><strong>{product?.name || 'Unavailable item'}</strong><small>
                    {[variant?.colorName, 'Size ' + item.size, 'Qty ' + item.quantity].filter(Boolean).join(' · ')}
                  </small><small>{price === undefined ? 'Unavailable at this quantity' :
                    '₹' + price.toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' each'}</small></span>
                </li>;
              })}</ul>
              {bagReview.review.changed.length > 0 && <p>Some prices changed. Review your bag before checkout.</p>}
              {bagReview.review.unavailable.length > 0 ? <p>Some items need attention in your bag.</p> :
                <p>Merchandise subtotal ₹{(verifiedTotal / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}. Shipping is confirmed at checkout.</p>}
            </>}
          <Link href="/cart" onClick={onClose}>Open bag to make changes ↗</Link>
        </>}
        {reply.pieces?.map(p => <Link key={p.id} href={p.href} onClick={onClose} className={styles.result}>
          {p.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt="" />
          )}
          <span><strong>{p.name}</strong><small>{p.color} · From ₹{p.price.toLocaleString('en-IN')} · {p.sizes.join(', ')}</small></span></Link>)}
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
