import Link from 'next/link';
import styles from '@/components/Journey.module.css';
export default function TryOnPage() {
  return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA / FIT</p><h1>Virtual try-on</h1>
    <section className={styles.panel}><h2>Try-on is currently unavailable</h2>
      <p>Use the size guidance on each product while virtual try-on is not configured. No photo upload is required.</p>
      <Link className={styles.button} href="/ai-fit">Size guidance ↗</Link>
    </section></div>;
}
