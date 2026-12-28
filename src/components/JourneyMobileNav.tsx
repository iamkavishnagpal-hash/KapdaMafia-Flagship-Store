'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import styles from './JourneyMobileNav.module.css';
function Navigation() {
  const path = usePathname();
  const params = useSearchParams();
  if (['/checkout','/cart','/track-order'].includes(path) || path.startsWith('/product/') || path === '/gateway') return null;
  const shoes = path === '/store/shoes' || params.get('world') === 'shoes';
  const links = [
    ['Home', shoes ? '/store/shoes' : '/store/clothing', 'M3 10l9-7 9 7v10h-6v-6H9v6H3z'],
    ['Shop', '/collection?world=' + (shoes ? 'shoes' : 'clothing'), 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
    ['Bella', '/bella', 'M5 11l1-7 5 4h2l5-4 1 7c3 8-17 8-14 0z'],
    ['Bag', '/cart', 'M5 8h14l1 13H4zM9 9V6a3 3 0 016 0v3'],
    ['Profile', '/account', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 3-7 8-7s8 2 8 7']
  ];
  return <nav className={styles.nav} aria-label="Quick shopping navigation">{links.map(([label,href,icon]) =>
    <Link key={label} href={href} aria-current={path === href.split('?')[0] ? 'page' : undefined}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={icon} /></svg>{label}</Link>)}</nav>;
}
export default function JourneyMobileNav() { return <Suspense fallback={null}><Navigation /></Suspense>; }
