'use client';
import { useState } from 'react';
import journey from './Journey.module.css';

export default function PreviewCheckout({ total, onTrack }: { total:number; onTrack:()=>void }) {
  const [step,setStep]=useState(0);
  const [error,setError]=useState('');
  const [order,setOrder]=useState('');
  return <section className={journey.wrap}>
    <p className={journey.kicker}>LOCAL DESIGN STUDY · SIMULATED PAYMENT</p>
    <h1>Checkout</h1>
    <div className={journey.columns}><div className={journey.form}>
      {step===0 && <form onSubmit={e=>{e.preventDefault(); const f=new FormData(e.currentTarget); if(f.get('otp')!=='1234'){setError('Use demo OTP 1234.');return;} setError('');setStep(1);}}>
        <h2>Mobile verification</h2><p>Use test data only. Demo OTP is 1234.</p>
        <label>Mobile number<input name="phone" type="tel" pattern="[0-9]{10}" required placeholder="0000000000" /></label>
        <label>Demo OTP<input name="otp" inputMode="numeric" maxLength={4} required /></label>
        {error && <p role="alert">{error}</p>}<button className={journey.button}>Continue</button>
      </form>}
      {step===1 && <form onSubmit={e=>{e.preventDefault();setStep(2);}}>
        <h2>Shipping address</h2>{['Name','Phone','Pincode','City','State','Address'].map(x=><label key={x}>{x}<input required placeholder={'Test '+x} /></label>)}
        <button className={journey.button}>Continue to payment</button>
      </form>}
      {step===2 && <form onSubmit={e=>{e.preventDefault();const id='KM-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase();sessionStorage.setItem('km_demo_order',id);setOrder(id);setStep(3);}}>
        <h2>Payment</h2><label><input type="radio" name="method" defaultChecked /> Simulate UPI/Card success</label>
        <label><input type="radio" name="method" /> Demo Cash on Delivery</label>
        <button className={journey.button}>Complete demo order</button>
      </form>}
      {step===3 && <><h2>Demo order confirmed</h2><p>{order}</p><button className={journey.button} onClick={onTrack}>Track demo order</button></>}
    </div><aside className={journey.panel}><h2>Order summary</h2><p>Illustrative subtotal ₹{total.toLocaleString('en-IN')}</p><p>No payment is collected.</p></aside></div>
  </section>;
}
