'use client';
import { Suspense, useEffect, useState } from 'react';
import JourneyNav from './JourneyNav';
import BellaHost from './BellaHost';
import AskBellaButton from './AskBellaButton';
import JourneyMobileNav from './JourneyMobileNav';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './JourneyShell.module.css';
export default function JourneyShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const checkout = pathname === '/checkout';
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  useEffect(() => {
    queueMicrotask(() => { try { if (localStorage.getItem('km_theme') === 'light') setTheme('light'); } catch {} });
  }, []);
  const toggle = () => setTheme(current => {
    const next = current === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('km_theme', next); } catch {}
    return next;
  });
  return <div className={styles.shell} data-theme={theme}>
    {checkout ? <header className={styles.checkoutHeader}>
      <Link href="/store/clothing" className={styles.checkoutBrand}>KAPDA MAFIA <span>× SHOES MAFIA</span></Link>
      <Link href="/cart">← Back to bag</Link>
    </header> : <Suspense fallback={null}><JourneyNav theme={theme} onToggleTheme={toggle} /></Suspense>}
    <main>{children}</main>
    {!checkout && <><BellaHost /><JourneyMobileNav /></>}
    {checkout ? <footer className={styles.footer}><Link href="/support">Support</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></footer> :
      <footer className={styles.siteFooter}>
        <div className={styles.footerBrand}><strong>KAPDA MAFIA × SHOES MAFIA</strong><span>Two stores. One destination.</span></div>
        <nav aria-label="Explore"><h2>Explore</h2><Link href="/store/clothing">Clothing</Link><Link href="/store/shoes">Footwear</Link><Link href="/lookbook">Lookbook</Link><Link href="/bella">Bella’s World</Link></nav>
        <nav aria-label="Customer care"><h2>Customer care</h2><Link href="/track-order">Track order</Link><Link href="/returns">Returns</Link><Link href="/support">Support</Link><Link href="/store">Visit store</Link></nav>
        <nav aria-label="Account and legal"><h2>Account &amp; policy</h2><Link href="/account">Account</Link><Link href="/wishlist">Wishlist</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav>
        <div className={styles.footerHelp}><AskBellaButton>Ask Bella</AskBellaButton></div>
      </footer>}
  </div>;
}
