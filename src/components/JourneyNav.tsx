'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import styles from './JourneyNav.module.css';
export default function JourneyNav({ theme, onToggleTheme }: { theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const path = usePathname();
  const { clothingCount, shoeCount } = useCart();
  return <header className={styles.header}><div className={styles.inner}>
    <Link className={styles.brand} href="/" aria-label="Kapda Mafia home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/kapda-mafia-crest.jpg" alt="" width={48} height={48} />
      <span className={styles.wordmark}>KAPDA <b>MAFIA</b></span>
    </Link>
    <nav aria-label="Store navigation" className={styles.nav}>
      <Link href="/collection" aria-current={path === '/collection' ? 'page' : undefined}>Collection</Link>
      <Link href="/track-order" aria-current={path === '/track-order' ? 'page' : undefined}>Track order</Link>
      <button onClick={onToggleTheme} aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>{theme === 'light' ? '◐' : '◑'}</button>
      <Link className={styles.bag} href="/cart" aria-current={path === '/cart' ? 'page' : undefined}>Bag ({clothingCount + shoeCount})</Link>
    </nav>
  </div></header>;
}
