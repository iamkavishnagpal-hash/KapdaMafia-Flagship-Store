'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { readStudyOrders, type StudyOrder } from '@/lib/commerce/study-orders';
import { StudyReceipt } from './StudyCheckout';
import styles from './StudyJourney.module.css';
import store from './StudyStore.module.css';

export default function StudyTracking(){
  const [id,setId]=useState('');
  const [order,setOrder]=useState<StudyOrder|null>(null);
  const [searched,setSearched]=useState(false);
  useEffect(()=>{
    const ref=new URLSearchParams(window.location.search).get('order');
    if(ref)queueMicrotask(()=>{setId(ref);setOrder(readStudyOrders().find(o=>o.id===ref)||null);setSearched(true);});
  },[]);
  return <main className={store.section}><div className={styles.tracking}>
    <p className={styles.demo}>Preview · Orders are stored on this device only</p>
    <h1>Track your order</h1>
    <form onSubmit={e=>{e.preventDefault();setOrder(readStudyOrders().find(o=>o.id===id.trim().toUpperCase())||null);setSearched(true);}}>
      <label>Demo order ID<input required value={id} onChange={e=>{setId(e.target.value);setSearched(false);setOrder(null);}} placeholder="KM-DEMO-…"/></label>
      <button className={store.primary}>Find order</button>
    </form>
    {searched && (order ? <section className={styles.receipt} aria-label="Demo order status">
      <h2>Order recorded</h2><p>{order.id} · {new Date(order.createdAt).toLocaleDateString('en-IN')}</p>
      <p>Demo confirmation · {order.method==='cod'?'Cash on delivery':'Simulated prepaid'}</p>
      <StudyReceipt order={order}/>
    </section> : <p role="status">No demo order found on this device. Check the reference and try again.</p>)}
    <Link href="/?study=1">Return to stores ↗</Link>
  </div></main>;
}
