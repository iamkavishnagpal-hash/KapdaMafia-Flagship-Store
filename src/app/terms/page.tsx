import Link from 'next/link';
import styles from '@/components/Journey.module.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Terms of sale | Kapda Mafia' };
export default function TermsPage() {
  const terms = process.env.COMMERCE_LEGAL_POLICIES_APPROVED === 'true' ? process.env.COMMERCE_TERMS_OF_SALE?.trim() : '';
  return <div className={styles.wrap}><h1>Terms of sale</h1>{terms ?
    <section className={styles.panel} style={{whiteSpace:'pre-wrap'}}>{terms}</section> :
    <section className={styles.panel}><h2>Terms not yet published</h2><p>Contact the store for purchasing enquiries.</p></section>}
    <Link className={styles.secondary} href="/support">Store support ↗</Link></div>;
}
