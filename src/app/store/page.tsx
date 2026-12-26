import Link from 'next/link';
import { parseStoreProfile } from '@/lib/commerce/store-profile';
import styles from '@/components/StoreVisit.module.css';

export const dynamic = 'force-dynamic';
export default function StoreInfo() {
  const store = parseStoreProfile(process.env);
  return <div className={styles.page}>
    <header className={styles.header}><p>THE PHYSICAL STORE</p><h1>Visit the flagship.</h1></header>
    {store?.imageUrl && <div className={styles.image}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={store.imageUrl} alt={store.imageAlt} />
    </div>}
    <div className={styles.details}>
      {store?.address && <section><h2>Find us</h2><p>{store.address}</p></section>}
      {store?.hours && <section><h2>Store hours</h2><p>{store.hours}</p></section>}
      {store && (store.pickup || store.localDelivery) && <section><h2>Store services</h2>
        {store.pickup && <p>Ask about store pickup.</p>}
        {store.localDelivery && <p>Ask about local delivery.</p>}
      </section>}
      {!store && <p>Store details are not available online yet.</p>}
    </div>
    <div className={styles.actions}>
      {store?.mapUrl && <a href={store.mapUrl} target="_blank" rel="noopener noreferrer">Get directions ↗</a>}
      <Link href="/support?topic=store">Contact the store ↗</Link>
    </div>
  </div>;
}
