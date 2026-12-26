'use client';
import { useEffect, useState } from 'react';
import JourneyNav from './JourneyNav';
import Link from 'next/link';
import styles from './JourneyShell.module.css';
export default function JourneyShell({ children }: { children: React.ReactNode }) {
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
    <JourneyNav theme={theme} onToggleTheme={toggle} />
    <main>{children}</main>
    <footer className={styles.footer}><strong>KAPDA MAFIA</strong><Link href="/wishlist">Wishlist ↗</Link></footer>
  </div>;
}
