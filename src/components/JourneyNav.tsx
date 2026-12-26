'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import styles from './JourneyNav.module.css';
export default function JourneyNav({ theme, onToggleTheme }: { theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const path = usePathname();
  const params = useSearchParams();
  const shoes = path === '/store/shoes' || params.get('world') === 'shoes';
  const collection = '/collection?world=' + (shoes ? 'shoes' : 'clothing');
  const { clothingCount, shoeCount } = useCart();
  return <header className={styles.header}><div className={styles.inner}>
    <Link className={styles.brand} href={shoes ? '/store/shoes' : '/store/clothing'} aria-label={shoes ? 'Shoes Mafia home' : 'Kapda Mafia home'}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {shoes ? <span className={styles.shoeMark} aria-hidden="true">SM</span> : <img src="/brand/kapda-mafia-crest.jpg" alt="" width={48} height={48} />}
      <span className={styles.wordmark}>{shoes ? 'SHOES' : 'KAPDA'} <b>MAFIA</b></span>
    </Link>
    <nav aria-label="Store navigation" className={styles.nav}>
      <Link className={styles.search} href={collection + '#catalog-search'} aria-label="Search collection">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" />
        </svg>
      </Link>
      <Link href={collection} aria-current={path === '/collection' ? 'page' : undefined}>Collection</Link>
      <Link href="/gateway">Stores</Link>
      <Link href="/track-order" aria-current={path === '/track-order' ? 'page' : undefined}>Track order</Link>
      <button onClick={onToggleTheme} aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>{theme === 'light' ? '◐' : '◑'}</button>
      <Link className={styles.bag} href="/cart" aria-current={path === '/cart' ? 'page' : undefined}>Bag ({clothingCount + shoeCount})</Link>
    </nav>
  </div></header>;
}
