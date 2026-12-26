'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { rememberStore } from '@/lib/commerce/store-preference';
import ShopMenu from './ShopMenu';
import styles from './JourneyNav.module.css';

export default function JourneyNav({ theme, onToggleTheme }: { theme: 'light' | 'dark'; onToggleTheme: () => void }) {
  const path = usePathname();
  const params = useSearchParams();
  const shoes = path === '/store/shoes' || params.get('world') === 'shoes';
  const collection = '/collection?world=' + (shoes ? 'shoes' : 'clothing');
  const { clothingCount, shoeCount } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const stores = useRef<HTMLDetailsElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const close = () => { setMenuOpen(false); if (stores.current) stores.current.open = false; };
  const selectStore = (world: 'clothing' | 'shoes') => {
    rememberStore(world);
    close();
  };
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (stores.current?.open && event.target instanceof Node && !stores.current.contains(event.target)) stores.current.open = false;
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const searchIcon = <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>
  </svg>;
  return <header className={styles.header} onKeyDown={event => {
    if (event.key !== 'Escape') return;
    if (stores.current?.open) { stores.current.open = false; stores.current.querySelector('summary')?.focus(); event.stopPropagation(); }
    else if (menuOpen) { setMenuOpen(false); menuButton.current?.focus(); }
  }}>
    <div className={styles.inner}>
      <Link className={styles.brand} href={shoes ? '/store/shoes' : '/store/clothing'} onClick={close} aria-label={shoes ? 'Shoes Mafia home' : 'Kapda Mafia home'}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shoes ? <span className={styles.shoeMark} aria-hidden="true">SM</span> : <img src="/brand/kapda-mafia-crest.jpg" alt="" width={40} height={40}/>}
        <span className={styles.wordmark}>{shoes ? 'SHOES' : 'KAPDA'} <b>MAFIA</b></span>
      </Link>
      <nav id="store-navigation" aria-label="Store navigation" className={styles.nav} data-open={menuOpen}>
        <Link className={styles.desktopSearch} href={collection + '#catalog-search'} aria-label="Search collection" onClick={close}>{searchIcon}</Link>
        <ShopMenu key={shoes ? 'shoes' : 'clothing'} world={shoes ? 'shoes' : 'clothing'} onNavigate={close} />
        <details ref={stores} className={styles.stores}>
          <summary>Stores <span aria-hidden="true">⌄</span></summary>
          <div className={styles.storeList}>
            <Link href="/store/clothing" aria-current={!shoes ? 'true' : undefined} onClick={() => selectStore('clothing')}>Kapda Mafia <small>Clothing</small></Link>
            <Link href="/store/shoes" aria-current={shoes ? 'true' : undefined} onClick={() => selectStore('shoes')}>Shoes Mafia <small>Footwear</small></Link>
            <Link href="/gateway" onClick={close}>Flagship entrance ↗</Link>
          </div>
        </details>
        <Link href="/bella" onClick={close}>Bella’s World</Link>
        <Link href="/wishlist" onClick={close}>Wishlist</Link>
        <Link href="/account" onClick={close}>Account</Link>
        <Link href="/track-order" aria-current={path === '/track-order' ? 'page' : undefined} onClick={close}>Track order</Link>
        <button type="button" className={styles.theme} onClick={onToggleTheme} aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>{theme === 'light' ? '◐' : '◑'}</button>
      </nav>
      <div className={styles.actions}>
        <Link className={styles.mobileSearch} href={collection + '#catalog-search'} aria-label="Search collection" onClick={close}>{searchIcon}</Link>
        <Link className={styles.bag} href="/cart" aria-current={path === '/cart' ? 'page' : undefined} onClick={close}>Bag ({clothingCount + shoeCount})</Link>
        <button ref={menuButton} type="button" className={styles.menuButton} aria-expanded={menuOpen} aria-controls="store-navigation" onClick={() => { if (menuOpen) close(); else setMenuOpen(true); }}>{menuOpen ? 'Close' : 'Menu'}</button>
      </div>
    </div>
  </header>;
}
