'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import styles from '@/components/Journey.module.css';
import JourneyHeader from '@/components/JourneyHeader';
import OrderSummary from '@/components/OrderSummary';
import OrderReferenceActions from '@/components/OrderReferenceActions';
import { openRazorpayCheckout } from '@/lib/commerce/razorpay-browser';
import { readCheckoutRecovery, saveCheckoutRecovery, clearCheckoutRecovery, sameCheckoutItems, type CheckoutRecovery } from '@/lib/commerce/checkout-recovery';
import { readBuyNow, clearBuyNow } from '@/lib/commerce/buy-now';
import type { CartItem } from '@/context/CartContext';
type Method = 'cod' | 'razorpay-test' | 'razorpay-live';
type Config = { enabled: boolean; shippingPaise?: number; methods?: Method[]; accountEnabled?: boolean; notificationsEnabled?: boolean };
type SavedAddress = { id: string; label: string; address: Record<string,string> };
type Pending = { method?: Method; key: string; trackingToken: string; items: { variantId: string; quantity: number }[]; address: Record<string,string>; expectedPaise: number; notificationEmail?: string };
function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
}
export default function CheckoutPage() {
  const { clothingItems, shoeItems, clearCart } = useCart();
  const [buyMode, setBuyMode] = useState(false);
  const [buyItem, setBuyItem] = useState<CartItem | null>(null);
  const [review, setReview] = useState<Record<string,string> | null>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (review) {
      reviewHeading.current?.focus({ preventScroll: true });
      reviewHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [review]);
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [orderId, setOrderId] = useState('');
  const confirmationHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (orderId) {
      confirmationHeading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [orderId]);
  const [privateReference, setPrivateReference] = useState('');
  const pending = useRef<Pending | null>(null);
  const [saved, setSaved] = useState<CheckoutRecovery | null>(null);
  const [checking, setChecking] = useState(true);
  const [recoveryError, setRecoveryError] = useState(false);
  const [recovered, setRecovered] = useState(false);
  const [method, setMethod] = useState<Method>('cod');
  const [pin, setPin] = useState('');
  const [quote, setQuote] = useState<{ pin: string; shippingPaise: number } | null>(null);
  const [quoteMessage, setQuoteMessage] = useState('');
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  function changePin(value: string) {
    setPin(value); setQuote(null);
    setQuoteMessage(/^[1-9][0-9]{5}$/.test(value) ? 'Checking delivery availability…' : '');
  }
  useEffect(() => {
    if (!config?.enabled || !/^[1-9][0-9]{5}$/.test(pin)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch('/api/commerce/shipping-quote', { method: 'POST',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pincode: pin }), signal: controller.signal });
          const data = await response.json();
          if (controller.signal.aborted) return;
          if (response.status === 422) { setQuoteMessage('Delivery is unavailable for this PIN code.'); return; }
          if (!response.ok || !Number.isSafeInteger(data.shippingPaise) || data.shippingPaise < 0) throw Error('Quote unavailable');
          setQuote({ pin, shippingPaise: data.shippingPaise }); setQuoteMessage('Delivery available.');
        } catch { if (!controller.signal.aborted) setQuoteMessage('Delivery availability could not be checked. Try entering the PIN again.'); }
      })();
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [pin, config?.enabled, quoteAttempt]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  const [paymentPending, setPaymentPending] = useState(false);
  const [paymentReview, setPaymentReview] = useState(false);
  const checkRecovery = useCallback(async (entry: CheckoutRecovery) => {
    setChecking(true); setSaved(entry); setRecoveryError(false); setMethod(entry.method || 'cod');
    try {
      const response = await fetch('/api/commerce/checkout/recover', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: entry.key, trackingToken: entry.trackingToken }) });
      if (!response.ok) throw new Error('Recovery unavailable');
      const result = await response.json();
      if (result.data) {
        if (typeof result.data.orderId !== 'string') throw new Error('Invalid recovery');
        if (result.data.paymentState === 'review' || result.data.status === 'cancelled' || result.data.status === 'refunded') {
          setPaymentPending(false); setPaymentReview(true); return;
        }
        if ((entry.method === 'razorpay-test' || entry.method === 'razorpay-live' || result.data.paymentMethod === 'razorpay') && result.data.status === 'pending') {
          setPaymentPending(true); return;
        }
        if (result.data.status === 'cancelled' || result.data.status === 'refunded') {
          setRecoveryError(true); return;
        }
        setPaymentPending(false);
        setPrivateReference(entry.trackingToken); setOrderId(result.data.orderId); setRecovered(true);
        try { sessionStorage.setItem('km_last_order', JSON.stringify({ orderId: result.data.orderId, trackingToken: entry.trackingToken })); } catch {}
      } else {
        pending.current = null; setLocked(false);
      }
    } catch { setRecoveryError(true); } finally { setChecking(false); }
  }, []);
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const entry = readCheckoutRecovery();
      const isBuy = entry ? entry.mode === 'buy' : new URLSearchParams(window.location.search).get('buy') === '1';
      setBuyMode(isBuy);
      if (isBuy) setBuyItem(readBuyNow());
      if (entry) void checkRecovery(entry);
      else setChecking(false);
    });
    return () => { cancelled = true; };
  }, [checkRecovery]);
  const items = buyMode ? (buyItem ? [buyItem] : []) : [...clothingItems, ...shoeItems];
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/commerce/checkout', { signal: controller.signal }).then(r => r.json()).then(setConfig).catch(() => { if (!controller.signal.aborted) setConfig({ enabled: false }); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!config?.accountEnabled) return;
    const controller = new AbortController();
    const post = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: controller.signal });
    void (async () => {
      try {
        const session = await (await post('/api/account/session', { action: 'session' })).json();
        if (!session.signedIn || !session.id) return;
        const response = await post('/api/account', { action: 'read', userId: session.id });
        const result = await response.json();
        if (response.ok && Array.isArray(result.data?.addresses)) setAddresses(result.data.addresses);
      } catch {}
    })();
    return () => controller.abort();
  }, [config?.accountEnabled]);
  function applySavedAddress(id: string) {
    const address = addresses.find(a => a.id === id)?.address;
    if (!address || !formRef.current) return;
    if (typeof address.pincode === 'string') changePin(address.pincode);
    for (const field of ['name','phone','line1','city','state','pincode']) {
      const input = formRef.current.elements.namedItem(field);
      if (input instanceof HTMLInputElement && typeof address[field] === 'string') input.value = address[field];
    }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config?.enabled || busy || checking || recoveryError || !items.length) return;
    const formPin = pending.current?.address.pincode || String(new FormData(event.currentTarget).get('pincode') || '').trim();
    if (!quote || quote.pin !== formPin) { setError('Check delivery availability for your PIN code first.'); return; }
    if (saved && !sameCheckoutItems(saved.items, items)) {
      setError('Your bag differs from the interrupted checkout. Restore the original items or check the previous order again.'); return;
    }
    if (!review && !locked) {
      const form = new FormData(event.currentTarget);
      const details: Record<string,string> = {};
      for (const key of ['name','phone','line1','city','state','pincode','notificationEmail']) details[key] = String(form.get(key) || '').trim();
      setError(''); setReview(details); return;
    }
    if (!pending.current) {
      if (items.some(i => !i.variantId)) { setError('Remove older bag items and select them again from the collection.'); return; }
      const form = new FormData(event.currentTarget);
      const address: Record<string,string> = {};
      for (const key of ['name','phone','line1','city','state','pincode']) address[key] = String(form.get(key) || '').trim();
      const notificationEmail = String(form.get('notificationEmail') || '').trim();
      pending.current = { method: saved?.method || method, key: saved?.key || crypto.randomUUID(), trackingToken: saved?.trackingToken || newToken(),
        items: items.map(i => ({ variantId: i.variantId!, quantity: i.quantity })), address, ...(notificationEmail ? { notificationEmail } : {}),
        expectedPaise: saved?.expectedPaise ?? subtotal + quote.shippingPaise };
      if (!saveCheckoutRecovery({ ...pending.current, ...(buyMode ? { mode: 'buy' as const } : {}) })) {
        pending.current = null; setError('Browser session storage is required to safely submit an order.'); return;
      }
      setSaved(pending.current);
      setLocked(true);
    }
    setBusy(true); setError('');
    try {
      const prepaid = pending.current.method === 'razorpay-test' || pending.current.method === 'razorpay-live';
      const response = await fetch(prepaid ? '/api/commerce/prepaid' : '/api/commerce/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pending.current) });
      const result = await response.json();
      if (!response.ok) {
        if (result.error === 'PAYMENT_REVIEW') {
          setPaymentReview(true); return;
        }
        if (result.error === 'PAYMENT_MODE_CHANGED') {
          setError('Payment availability changed. Check the previous order before continuing.'); setRecoveryError(true); return;
        }
        if (result.error === 'IDEMPOTENCY_CONFLICT') {
          setRecoveryError(true);
          setError('Check the previous order before continuing.'); return;
        }
        if (result.error === 'PIN_NOT_SERVICEABLE') {
          pending.current = null; setLocked(false); setSaved(null); clearCheckoutRecovery();
          setQuote(null); setQuoteMessage('Delivery is unavailable for this PIN code.');
          setError('Delivery coverage changed. Check your PIN code before trying again.'); return;
        }
        if (result.error === 'STOCK_UNAVAILABLE' || result.error === 'PRICE_CHANGED') {
          pending.current = null; setLocked(false); setSaved(null); clearCheckoutRecovery();
        } else if (response.status === 400) {
          pending.current = null; setLocked(false);
        }
        setError(result.error === 'STOCK_UNAVAILABLE' ? 'A piece is no longer available. Please update your bag.' :
          result.error === 'PRICE_CHANGED' ? 'Pricing changed. Return to your bag, remove the affected piece and add it again from the collection.' :
          'Checkout could not be completed. Please try again.');
        return;
      }
      const id = result.data.orderId as string;
      if (!id) throw new Error('Invalid response');
      if (prepaid) {
        const mode = pending.current.method === 'razorpay-live' ? 'live' : 'test';
        if (result.data.mode && result.data.mode !== mode) throw new Error('Payment mode changed');
        const payment = await openRazorpayCheckout(result.data.keyId, result.data.providerOrderId, result.data.amount, mode);
        if (!payment) { setPaymentPending(true); return; }
        const verification = await fetch('/api/commerce/prepaid/callback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: pending.current.key, trackingToken: pending.current.trackingToken,
            paymentId: payment.razorpay_payment_id, signature: payment.razorpay_signature }) });
        const verified = await verification.json();
        if (verified.data?.state === 'review') { setPaymentReview(true); return; }
        if (!verification.ok || verified.data?.state !== 'captured') { setPaymentPending(true); return; }
      }
      try { sessionStorage.setItem('km_last_order', JSON.stringify({ orderId: id, trackingToken: pending.current.trackingToken })); } catch {}
      clearCheckoutRecovery(); setSaved(null);
      setPrivateReference(pending.current.trackingToken);
      if (buyMode) clearBuyNow();
      else { clearCart('clothing'); clearCart('shoes'); }
      setOrderId(id);
    } catch { setError('Connection interrupted. Retry to check the same request without creating a duplicate.'); }
    finally { setBusy(false); }
  }
  if (orderId) return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA / ORDER</p><h1 ref={confirmationHeading} tabIndex={-1} className={styles.confirmationTitle}>Order received</h1>
    <div className={styles.confirmation}>
      <section className={styles.receipt} aria-labelledby="receipt-title">
        <p className={styles.kicker}>ORDER REFERENCE</p><h2 id="receipt-title">{orderId}</h2>
        <p>Keep your private tracking reference safe. You will need it to look up this order.</p>
        {privateReference && <>
          <OrderReferenceActions orderId={orderId} token={privateReference} />
          <details className={styles.privateReference}><summary>View private reference</summary>
            <p className={styles.secret}>{privateReference}</p></details>
        </>}
      {recovered && saved && <p>Your previous checkout was recovered. Review your bag before placing another order.</p>}
      {recovered && saved && !saved.mode && sameCheckoutItems(saved.items, items) && <button className={styles.secondary} onClick={() => { clearCart('clothing'); clearCart('shoes'); clearCheckoutRecovery(); setSaved(null); }}>Clear purchased bag</button>}
      {recovered && saved && <button className={styles.secondary} onClick={() => { if (saved.mode === 'buy') clearBuyNow(); clearCheckoutRecovery(); setSaved(null); }}>Keep current bag</button>}
      </section>
      <section className={styles.nextOrder} aria-labelledby="next-order-title">
        <h2 id="next-order-title">What happens next</h2>
        <p>Check your order status and any shipment updates on the tracking page.</p>
        <Link className={styles.button} href="/track-order">Track order ↗</Link>
        <Link className={styles.secondary} href="/support">Contact support</Link>
      </section>
    </div></div>;
  return <div className={styles.wrap}><JourneyHeader stage="checkout" title="Checkout" />
    {paymentReview && saved ? <section className={styles.panel}><h2>Order needs review</h2>
      <p>Do not place another order until the store has reviewed the previous payment or reservation.</p>
      <button className={styles.button} onClick={() => { setPaymentReview(false); void checkRecovery(saved); }}>Check status again</button>
    </section> : paymentPending && saved ? <section className={styles.panel}><h2>Payment awaiting confirmation</h2>
      <p>Check the previous order before retrying. Your bag is preserved.</p>
      <button className={styles.button} onClick={() => void checkRecovery(saved)}>Check payment status</button>
      <button className={styles.secondary} onClick={() => setPaymentPending(false)}>Resume same payment</button>
    </section> : checking ? <p role="status">Checking previous checkout…</p> : recoveryError && saved ?
      <div role="alert"><p>Unable to verify the previous checkout. Check it before submitting again.</p>
        <button className={styles.button} onClick={() => void checkRecovery(saved)}>Check previous order</button></div> :
    !config ? <p role="status">Checking checkout availability…</p> : !config.enabled ? <div className={styles.columns}>
      <section className={styles.form}><h2>Delivery details</h2><p role="status">Checkout is currently unavailable. Orders cannot be accepted until store services are connected.</p>
      <Link className={styles.secondary} href="/cart">Return to bag</Link></section>
      <OrderSummary items={items} />
    </div> :
    !items.length ? <section className={styles.panel}><h2>{buyMode ? 'Selection unavailable' : 'Your bag is empty'}</h2><Link className={styles.button} href="/collection">Explore collection ↗</Link></section> :
    <div className={styles.columns + " " + styles.checkoutColumns}><form ref={formRef} onSubmit={submit} className={styles.form}>
      {saved && <p role="status">Resume the interrupted checkout using the same delivery details and order email, if supplied.</p>}
      <div className={styles.formFields} hidden={!!review}>
      <h2>Delivery details</h2>
      {config.accountEnabled && !locked && (addresses.length ? <label>Saved address
        <select defaultValue="" onChange={e => applySavedAddress(e.target.value)}><option value="">Enter a new address</option>
          {addresses.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</select></label> :
        <Link className={styles.secondary} href="/account">Sign in to use saved addresses ↗</Link>)}
      <fieldset disabled={locked}>
        {([['name','Full name','name'],['phone','Phone number','tel'],['line1','Street address','street-address'],['city','City','address-level2'],['state','State','address-level1'],['pincode','PIN code','postal-code']] as const).map(([key,label,auto]) =>
          <label key={key}>{label}<input name={key} autoComplete={auto} required maxLength={key === 'pincode' ? 6 : 200} onChange={key === 'pincode' ? e => changePin(e.target.value) : undefined} inputMode={key === 'pincode' ? 'numeric' : key === 'phone' ? 'tel' : 'text'} pattern={key === 'pincode' ? '[1-9][0-9]{5}' : undefined} /></label>)}
      </fieldset>
      {config.notificationsEnabled && method !== 'razorpay-test' && <fieldset disabled={locked}><legend>Order email</legend>
        <label>Email for order confirmation (optional)<input name="notificationEmail" type="email" autoComplete="email" maxLength={254} /></label>
        <p>Used to send your order confirmation and private tracking reference.</p>
      </fieldset>}
      {quoteMessage && <p role="status">{quoteMessage}</p>}
      {!quote && /^[1-9][0-9]{5}$/.test(pin) && <button type="button" className={styles.secondary}
        onClick={() => { setQuoteMessage('Checking delivery availability…'); setQuoteAttempt(n => n + 1); }}>Check PIN again</button>}
      <h2>Payment</h2>
      {(config.methods?.includes('razorpay-test') || config.methods?.includes('razorpay-live')) ?
        <fieldset className={styles.paymentOptions} disabled={locked || !!saved}><legend>Payment method</legend>
          {([['cod','Cash on delivery','Pay when your order is delivered.'],
            ...(config.methods.includes('razorpay-test') ? [['razorpay-test','Razorpay test payment','Sandbox payment only.']] : []),
            ...(config.methods.includes('razorpay-live') ? [['razorpay-live','Pay online','Continue to the secure payment provider.']] : [])] as [Method,string,string][]).map(([value,label,detail]) =>
              <label key={value} className={styles.paymentChoice} data-selected={method === value}>
                <input type="radio" name="payment" checked={method === value} onChange={() => setMethod(value)} />
                <span><strong>{label}</strong><small>{detail}</small></span>
              </label>)}
        </fieldset> :
        <div className={styles.paymentMethod}><strong>Cash on delivery</strong><span>Pay when your order is delivered.</span></div>}
      </div>
      {review && <section className={styles.review} aria-labelledby="review-order-title">
        <h2 ref={reviewHeading} tabIndex={-1} id="review-order-title">Review your order</h2>
        <h3>Deliver to</h3><p>{review.name}<br />{review.line1}<br />{review.city}, {review.state} {review.pincode}<br />{review.phone}</p>
        {review.notificationEmail && <p>Order email · {review.notificationEmail}</p>}
        <h3>Payment</h3><p>{(saved?.method || method) === 'cod' ? 'Cash on delivery' :
          (saved?.method || method) === 'razorpay-test' ? 'Razorpay test payment' : 'Pay online'}</p>
        <div className={styles.mobileReview}>
          <h3>Items and total</h3>
          <ul>{items.map(item => <li key={item.id}>{item.name} · Size {item.size} · Qty {item.quantity}</li>)}</ul>
          <p>Shipping · {quote ? '₹' + (quote.shippingPaise / 100).toLocaleString('en-IN') : 'To be confirmed'}</p>
          {quote && <strong>Estimated total · ₹{((subtotal + quote.shippingPaise) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</strong>}
        </div>
        {!locked && <button type="button" className={styles.secondary} onClick={() => { setReview(null); setError(''); }}>Edit delivery or payment</button>}
      </section>}
      {error && <div ref={errorRef} tabIndex={-1} role="alert" className={styles.checkoutError}><p>{error}</p><Link className={styles.secondary} href="/cart">Review bag</Link></div>}
      {saved && <button type="button" className={styles.secondary} disabled={busy} onClick={() => void checkRecovery(saved)}>Check previous order</button>}
      <p>Review the <Link href="/terms" target="_blank" rel="noopener noreferrer">terms of sale</Link> and <Link href="/privacy" target="_blank" rel="noopener noreferrer">privacy policy</Link>.</p>
      <button className={styles.button} disabled={busy || recoveryError || !quote || !!saved && !sameCheckoutItems(saved.items, items)} type="submit">{busy ? 'Submitting…' : locked ? 'Retry same order' : !review ? 'Review order' : method === 'razorpay-test' ? 'Continue to test payment' : method === 'razorpay-live' ? 'Continue to payment' : 'Place order'}</button>
    </form><OrderSummary items={items} shippingPaise={quote?.shippingPaise} buyMode={buyMode} /></div>}
  </div>;
}
