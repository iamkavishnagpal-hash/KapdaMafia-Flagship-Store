'use client';
import { useEffect, useRef, useState } from 'react';
import { studyCatalog } from '@/lib/commerce/study-catalog';
import { type StudyItem, type StudyOrder, studySubtotal, studyDiscount, studyMoney as money, saveStudyOrder } from '@/lib/commerce/study-orders';
import styles from './StudyJourney.module.css';

export function StudyReceipt({ order }: { order: StudyOrder }) {
  return <div className={styles.receipt}>
    {order.items.map((item, index) => {
      const product = studyCatalog.find(p => p.id === item.id);
      return product && <div className={styles.lineItem} key={item.id + item.size + index}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={'/media/study/' + product.id + '-front.webp'} alt="" />
        <div><strong>{product.name}</strong><small>Size {item.size} · Qty {item.quantity}</small></div>
        <b>{money(product.price * item.quantity)}</b>
      </div>;
    })}
    <div className={styles.totals}><div><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
      {order.discount > 0 && <div><span>{order.coupon}</span><span>−{money(order.discount)}</span></div>}
      <div className={styles.total}><strong>Demo total</strong><strong>{money(order.total)}</strong></div>
    </div>
  </div>;
}

export default function StudyCheckout({ items, onComplete, onClose }: {
  items: StudyItem[]; onComplete: (order: StudyOrder) => void; onClose: () => void;
}) {
  const [step,setStep]=useState(0);
  const [phone,setPhone]=useState('');
  const [otp,setOtp]=useState('');
  const [name,setName]=useState('');
  const [pin,setPin]=useState('');
  const [city,setCity]=useState('');
  const [state,setState]=useState('');
  const [address,setAddress]=useState('');
  const [landmark,setLandmark]=useState('');
  const [couponInput,setCouponInput]=useState('');
  const [coupon,setCoupon]=useState('');
  const [error,setError]=useState('');
  const [method,setMethod]=useState<'prepaid'|'cod'>('prepaid');
  const [order,setOrder]=useState<StudyOrder|null>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const subtotal=studySubtotal(items), discount=studyDiscount(subtotal,coupon);
  useEffect(()=>{heading.current?.focus();},[step]);
  function complete(){
    if(order || !items.length) return;
    const receipt:StudyOrder={id:'KM-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase(),
      createdAt:new Date().toISOString(),items,subtotal,discount,coupon,total:subtotal-discount,method};
    saveStudyOrder(receipt);setOrder(receipt);onComplete(receipt);setStep(4);
  }
  function next(n:number){setError('');setStep(n);}
  return <div className={styles.checkout}>
    <p className={styles.demo}>Preview checkout · No payment is collected</p>
    {step!==4 && <ol className={styles.steps} aria-label="Checkout progress">
      {['Contact','Address','Payment','Review'].map((s,i)=><li key={s} aria-current={(step===1?0:step===2?1:step===3?2:step===5?3:step)===i?'step':undefined} data-done={i<(step===1?0:step===2?1:step===3?2:step===5?3:step)}>{i+1} {s}</li>)}
    </ol>}
    <h2 ref={heading} tabIndex={-1}>{['Contact details','Verify contact','Delivery address','Payment method','Demo order confirmed','Review order'][step]}</h2>
    {step!==4 && <details className={styles.summary} open><summary>Order summary · {money(subtotal-discount)}</summary>
      <StudyReceipt order={{id:'',createdAt:'',items,subtotal,discount,coupon,total:subtotal-discount,method}}/>
      <div className={styles.coupon}><label>Coupon code<input value={couponInput} onChange={e=>setCouponInput(e.target.value.toUpperCase())} placeholder="MAFIA10 or FLAT100"/></label>
        <button type="button" onClick={()=>{if(['MAFIA10','FLAT100'].includes(couponInput)){setCoupon(couponInput);setError('Coupon applied');}else setError('Coupon not recognised');}}>Apply</button>
      </div>
    </details>}
    {step===0 && <form onSubmit={e=>{e.preventDefault();next(1);}}>
      <label>Mobile number<input type="tel" inputMode="numeric" pattern="[0-9]{10}" required value={phone} onChange={e=>setPhone(e.target.value.replace(/\D/g,'').slice(0,10))}/></label>
      <button className={styles.primary}>Continue</button>
    </form>}
    {step===1 && <form onSubmit={e=>{e.preventDefault();if(otp==='1234')next(2);else setError('Enter demo OTP 1234.');}}>
      <label>Demo OTP (1234)<input inputMode="numeric" autoComplete="one-time-code" maxLength={4} required value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))}/></label>
      <button className={styles.primary}>Verify</button><button type="button" onClick={()=>next(0)}>Back</button>
    </form>}
    {step===2 && <form onSubmit={e=>{e.preventDefault();next(3);}}>
      <label>Full name<input autoComplete="name" required value={name} onChange={e=>setName(e.target.value)}/></label>
      <label>Pincode<input inputMode="numeric" pattern="[0-9]{6}" required value={pin} onChange={e=>{
        const v=e.target.value.replace(/\D/g,'').slice(0,6);setPin(v);
        const loc:Record<string,string[]>={'110001':['New Delhi','Delhi'],'400001':['Mumbai','Maharashtra'],'560001':['Bengaluru','Karnataka']};
        setCity(loc[v]?.[0]||'');setState(loc[v]?.[1]||'');
      }}/></label>
      <label>City<input required value={city} onChange={e=>setCity(e.target.value)}/></label>
      <label>State<input required value={state} onChange={e=>setState(e.target.value)}/></label>
      <label>Street address<input autoComplete="street-address" required value={address} onChange={e=>setAddress(e.target.value)}/></label>
      <label>Landmark (optional)<input value={landmark} onChange={e=>setLandmark(e.target.value)}/></label>
      <button className={styles.primary}>Continue to payment</button><button type="button" onClick={()=>next(1)}>Back</button>
    </form>}
    {step===3 && <div className={styles.payment}>
      <label><input type="radio" name="payment" checked={method==='prepaid'} onChange={()=>setMethod('prepaid')}/> Simulated UPI / Card</label>
      <label><input type="radio" name="payment" checked={method==='cod'} onChange={()=>setMethod('cod')}/> Demo Cash on Delivery</label>
      <button className={styles.primary} onClick={()=>next(5)}>Review details</button>
      <button onClick={()=>next(2)}>Back</button>
    </div>}
    {step===5 && <div className={styles.payment}>
      <p>{name} · {phone}</p><p>{address}{landmark?', '+landmark:''}, {city}, {state} {pin}</p>
      <p>{method==='cod'?'Demo Cash on Delivery':'Simulated UPI / Card'} · {money(subtotal-discount)}</p>
      <button className={styles.primary} onClick={complete}>Complete demo order</button>
      <button onClick={()=>next(3)}>Back to payment</button><button onClick={()=>next(2)}>Edit address</button>
    </div>}
    {step===4 && order && <><p>Reference <strong>{order.id}</strong></p><StudyReceipt order={order}/>
      <a className={styles.primary} href={'/track-order?study=1&order='+encodeURIComponent(order.id)}>Track demo order</a>
      <button onClick={onClose}>Continue shopping</button></>}
    {error && <p role="status">{error}</p>}
  </div>;
}
