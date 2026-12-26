import Link from 'next/link';
import styles from '@/components/Journey.module.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Privacy policy | Kapda Mafia' };
export default function PrivacyPage() {
  const policy = process.env.COMMERCE_LEGAL_POLICIES_APPROVED === 'true' ? process.env.COMMERCE_PRIVACY_POLICY?.trim() : '';
  return <div className={styles.wrap}><h1>Privacy policy</h1>{policy ?
    <section className={styles.panel} style={{whiteSpace:'pre-wrap'}}>{policy}</section> :
    <section className={styles.panel}><h2>Policy not yet published</h2><p>Contact the store for privacy enquiries.</p></section>}
    <Link className={styles.secondary} href="/support">Store support ↗</Link></div>;
}
