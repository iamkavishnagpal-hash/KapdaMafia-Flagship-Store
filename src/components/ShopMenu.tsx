'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { catalogCategories } from '@/lib/commerce/catalog-categories';
import styles from './JourneyNav.module.css';

export default function ShopMenu({ world, onNavigate }: { world: 'clothing' | 'shoes'; onNavigate: () => void }) {
  const details = useRef<HTMLDetailsElement>(null);
  const [categories, setCategories] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    if (!details.current?.open || categories || loading) return;
    setLoading(true);
    try {
      const response = await fetch('/api/commerce/navigation?world=' + world);
      if (!response.ok) throw new Error('Unavailable');
      const data: { categories?: unknown } = await response.json();
      if (!Array.isArray(data.categories)) throw new Error('Invalid categories');
      setCategories(data.categories.filter((value): value is string => typeof value === 'string'));
      setFailed(false);
    } catch { setFailed(true); } finally { setLoading(false); }
  };
  const base = '/collection?world=' + world;
  const follow = () => { if (details.current) details.current.open = false; onNavigate(); };
  return <details ref={details} className={styles.shop} onToggle={load} onKeyDown={event => {
    if (event.key === 'Escape' && details.current?.open) {
      details.current.open = false;
      details.current.querySelector('summary')?.focus();
      event.stopPropagation();
    }
  }}>
    <summary>Shop <span aria-hidden="true">⌄</span></summary>
    <div className={styles.shopPanel}>
      <div><p>{world === 'shoes' ? 'SHOES MAFIA' : 'KAPDA MAFIA'}</p>
        <Link href={base} onClick={follow}>All {world === 'shoes' ? 'footwear' : 'clothing'} ↗</Link>
        <Link href={base + '&sort=newest'} onClick={follow}>Browse collection ↗</Link></div>
      <div><p>CATEGORIES</p>
        {loading && <span>Loading categories…</span>}
        {failed && <span>Categories unavailable. Browse the collection above.</span>}
        {!loading && !failed && categories?.length === 0 && <span>No published categories yet.</span>}
        {catalogCategories.filter(([id]) => id !== 'all' && categories?.includes(id)).map(([id, label]) =>
          <Link key={id} href={base + '&category=' + id} onClick={follow}>{label}</Link>)}
      </div>
    </div>
  </details>;
}
