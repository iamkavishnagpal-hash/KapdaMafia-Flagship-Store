'use client';
import { useEffect, useRef, useState } from 'react';
import { studyCatalog } from '@/lib/commerce/study-catalog';
import { type StudyItem, type StudyOrder, studyDiscount, studyMoney as money, saveStudyOrder } from '@/lib/commerce/study-orders';
import type { OsProduct } from '@/lib/os-db/types';
import styles from './StudyJourney.module.css';

type CatalogItem = { id: string; name: string; price: number; image_url?: string };

export function StudyReceipt({ order, catalog }: { order: StudyOrder; catalog?: CatalogItem[] }) {
  const list: CatalogItem[] = catalog && catalog.length ? catalog : studyCatalog;
  return (
    <div className={styles.receipt}>
      {order.items.map((item, index) => {
        const product = list.find((p) => p.id === item.id);
        const imgSrc = product?.image_url || '/media/study/' + item.id + '-front.webp';
        return (
          <div className={styles.lineItem} key={item.id + item.size + index}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc} alt="" />
            <div>
              <strong>{product?.name || item.id}</strong>
              <small>
                Size {item.size} · Qty {item.quantity}
              </small>
            </div>
            <b>{money((product?.price || 0) * item.quantity)}</b>
          </div>
        );
      })}
      <div className={styles.totals}>
        <div>
          <span>Subtotal</span>
          <span>{money(order.subtotal)}</span>
        </div>
        {order.discount > 0 && (
          <div>
            <span>{order.coupon}</span>
            <span>−{money(order.discount)}</span>
          </div>
        )}
        <div className={styles.total}>
          <strong>Order total</strong>
          <strong>{money(order.total)}</strong>
        </div>
      </div>
    </div>
  );
}

export default function StudyCheckout({
  items,
  catalog,
  onComplete,
  onClose,
}: {
  items: StudyItem[];
  catalog?: OsProduct[];
  onComplete: (order: StudyOrder) => void;
  onClose: () => void;
}) {
  const list: CatalogItem[] = catalog && catalog.length ? catalog : studyCatalog;
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState<'prepaid' | 'cod'>('cod');
  const [order, setOrder] = useState<StudyOrder | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const subtotal = items.reduce((sum, i) => {
    const p = list.find((x) => x.id === i.id);
    return sum + (p?.price || 0) * i.quantity;
  }, 0);
  const discount = studyDiscount(subtotal, coupon);

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  async function complete() {
    if (order || !items.length || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/storefront/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: name,
          customer_phone: phone,
          shipping_address: {
            line1: address + (landmark ? ', ' + landmark : ''),
            city,
            state,
            pincode: pin,
          },
          payment_mode: method === 'cod' ? 'cod' : 'upi',
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not place order.');
      }
      const receipt: StudyOrder = {
        id: data.order.invoice_no || data.order.id,
        createdAt: data.order.created_at || new Date().toISOString(),
        items,
        subtotal,
        discount,
        coupon,
        total: data.order.grand_total ?? subtotal - discount,
        method,
      };
      saveStudyOrder(receipt);
      setOrder(receipt);
      onComplete(receipt);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function next(n: number) {
    setError('');
    setStep(n);
  }

  return (
    <div className={styles.checkout}>
      <p className={styles.demo}>Kapda Mafia × Shoes Mafia · Checkout</p>
      {step !== 4 && (
        <ol className={styles.steps} aria-label="Checkout progress">
          {['Contact', 'Address', 'Payment', 'Review'].map((s, i) => (
            <li
              key={s}
              aria-current={(step === 2 ? 1 : step === 3 ? 2 : step === 5 ? 3 : step) === i ? 'step' : undefined}
              data-done={i < (step === 2 ? 1 : step === 3 ? 2 : step === 5 ? 3 : step)}
            >
              {i + 1} {s}
            </li>
          ))}
        </ol>
      )}
      <h2 ref={heading} tabIndex={-1}>
        {['Contact details', 'Verify contact', 'Delivery address', 'Payment method', 'Order confirmed', 'Review order'][step]}
      </h2>
      {step !== 4 && (
        <details className={styles.summary} open>
          <summary>Order summary · {money(subtotal - discount)}</summary>
          <StudyReceipt order={{ id: '', createdAt: '', items, subtotal, discount, coupon, total: subtotal - discount, method }} catalog={list} />
          <div className={styles.coupon}>
            <label>
              Coupon code
              <input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="MAFIA10 or FLAT100" />
            </label>
            <button
              type="button"
              onClick={async () => {
                setError('');
                try {
                  const res = await fetch('/api/storefront/discount', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ code: couponInput, subtotal }),
                  });
                  const data = await res.json();
                  if (res.ok && data.valid) {
                    setCoupon(data.code);
                    setError(`${data.code} applied (−₹${data.discountAmount})`);
                  } else {
                    setError(data.error || 'Coupon not recognised');
                  }
                } catch {
                  setError('Could not validate coupon');
                }
              }}
            >
              Apply
            </button>
          </div>
        </details>
      )}
      {step === 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            next(2);
          }}
        >
          <label>
            Full name
            <input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          </label>
          <label>
            Mobile number
            <input
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{10}"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile"
            />
          </label>
          <button className={styles.primary}>Continue to address</button>
        </form>
      )}
      {step === 2 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            next(3);
          }}
        >
          <label>
            Pincode
            <input
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              value={pin}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 6);
                setPin(v);
                setCity('');
                setState('');
                const loc: Record<string, string[]> = {
                  '121001': ['Faridabad', 'Haryana'],
                  '110001': ['New Delhi', 'Delhi'],
                  '400001': ['Mumbai', 'Maharashtra'],
                  '560001': ['Bengaluru', 'Karnataka'],
                };
                if (loc[v]) {
                  setCity(loc[v][0]);
                  setState(loc[v][1]);
                }
              }}
            />
          </label>
          <label>
            City
            <input required value={city} onChange={(e) => setCity(e.target.value)} />
          </label>
          <label>
            State
            <input required value={state} onChange={(e) => setState(e.target.value)} />
          </label>
          <label>
            Street address
            <input autoComplete="street-address" required value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label>
            Landmark (optional)
            <input value={landmark} onChange={(e) => setLandmark(e.target.value)} />
          </label>
          <button className={styles.primary}>Continue to payment</button>
          <button type="button" onClick={() => next(0)}>
            Back
          </button>
        </form>
      )}
      {step === 3 && (
        <div className={styles.payment}>
          <label>
            <input type="radio" name="payment" checked={method === 'cod'} onChange={() => setMethod('cod')} /> Cash on Delivery (COD)
          </label>
          <label>
            <input type="radio" name="payment" checked={method === 'prepaid'} onChange={() => setMethod('prepaid')} /> UPI / Pay on Confirmation
          </label>
          <button className={styles.primary} onClick={() => next(5)}>
            Review details
          </button>
          <button onClick={() => next(2)}>Back</button>
        </div>
      )}
      {step === 5 && (
        <div className={styles.payment}>
          <p>
            {name} · {phone}
          </p>
          <p>
            {address}
            {landmark ? ', ' + landmark : ''}, {city}, {state} {pin}
          </p>
          <p>
            {method === 'cod' ? 'Cash on Delivery' : 'UPI / Prepaid'} · {money(subtotal - discount)}
          </p>
          <button className={styles.primary} disabled={submitting} onClick={complete}>
            {submitting ? 'Placing order…' : 'Place order'}
          </button>
          <button onClick={() => next(3)}>Back to payment</button>
          <button onClick={() => next(2)}>Edit address</button>
        </div>
      )}
      {step === 4 && order && (
        <>
          <p>
            Invoice / Order ID: <strong>{order.id}</strong>
          </p>
          <StudyReceipt order={order} catalog={list} />
          <a className={styles.primary} href={'/track-order?order=' + encodeURIComponent(order.id)}>
            Track order
          </a>
          <button onClick={onClose}>Continue shopping</button>
        </>
      )}
      {error && <p role="status">{error}</p>}
    </div>
  );
}
