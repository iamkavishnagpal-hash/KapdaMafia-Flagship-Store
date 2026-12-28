import Link from 'next/link';
import styles from '@/components/Journey.module.css';
export default function ReturnsPage() {
  return <div className={styles.wrap}><p className={styles.kicker}>CUSTOMER SERVICE</p><h1>Returns & exchanges</h1>
    <section className={styles.panel}><h2>Check your order</h2>
      <p>Use your order ID and private tracking reference to check whether a return or exchange can be requested. Options depend on the store’s approved policy and delivery record.</p>
      <Link className={styles.button} href="/track-order">Track order ↗</Link>
    </section></div>;
}
