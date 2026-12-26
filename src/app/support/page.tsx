import Link from 'next/link';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import styles from '@/components/Journey.module.css';
export const dynamic = 'force-dynamic';
export default async function SupportPage({ searchParams }: { searchParams: Promise<{ topic?: string; product?: string }> }) {
  const { topic, product } = await searchParams;
  const number = process.env.COMMERCE_SUPPORT_WHATSAPP || '';
  const email = process.env.COMMERCE_SUPPORT_EMAIL || '';
  const address = process.env.COMMERCE_STORE_ADDRESS || '';
  const hours = process.env.COMMERCE_STORE_HOURS || '';
  let map = '';
  try {
    const url = new URL(process.env.COMMERCE_STORE_MAP_URL || '');
    if (url.protocol === 'https:' && (url.hostname === 'maps.app.goo.gl' ||
      (['www.google.com','google.com'].includes(url.hostname) && url.pathname.startsWith('/maps')))) map = url.href;
  } catch {}
  let context = topic === 'returns' ? 'I need help with a return or exchange.' :
    topic === 'order' ? 'I need help with an order.' : topic === 'size' ? 'I need help with sizing.' : 'I have a store enquiry.';
  if (topic === 'product' && product && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product)) {
    const catalog = await readPublishedCatalog();
    const match = catalog.products.find(p => p.slug === product);
    if (match) context = 'I have a question about ' + match.name + '.';
  }
  const whatsapp = /^[1-9][0-9]{7,14}$/.test(number) ? 'https://wa.me/' + number + '?text=' + encodeURIComponent(context) : '';
  const mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'mailto:' + encodeURIComponent(email) : '';
  return <div className={styles.wrap}><p className={styles.kicker}>CUSTOMER SERVICE</p><h1>Store support</h1>
    <div className={styles.accountGrid}>
      <section className={styles.panel}><h2>Get in touch</h2><p>{context}</p>
        {whatsapp && <a className={styles.button} href={whatsapp} target="_blank" rel="noopener noreferrer">Open WhatsApp ↗</a>}
        {mail && <a className={styles.secondary} href={mail}>Email support ↗</a>}
        {!whatsapp && !mail && <p>Contact details are not available online yet.</p>}
        <Link className={styles.secondary} href="/track-order">Track an order ↗</Link>
        <Link className={styles.secondary} href="/returns">Returns & exchanges ↗</Link>
      </section>
      {(address || hours || map) && <section className={styles.panel}><h2>Visit the store</h2>
        {address && <p>{address}</p>}{hours && <p>{hours}</p>}
        {map && <a className={styles.button} href={map} target="_blank" rel="noopener noreferrer">Directions ↗</a>}
      </section>}
    </div></div>;
}
