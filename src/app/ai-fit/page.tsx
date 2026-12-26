import Link from 'next/link';
import styles from '@/components/Journey.module.css';
export default function SizeGuidancePage() {
  return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA / FIT</p><h1>Size guidance</h1>
    <section className={styles.panel}><h2>Find your fit</h2>
      <p>Open a product to see its available sizes and any approved measurements. Size guidance varies by piece.</p>
      <Link className={styles.button} href="/collection?world=clothing">Browse clothing ↗</Link>
      <Link className={styles.secondary} href="/collection?world=shoes">Browse footwear ↗</Link>
    </section></div>;
}
