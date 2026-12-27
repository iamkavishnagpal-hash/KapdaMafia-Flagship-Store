'use client';
import Link from 'next/link';
import { useCompare } from '@/lib/commerce/compare';
import styles from './Compare.module.css';

export function CompareToggle({ id, name }: { id: string; name: string }) {
  const { ids, toggle } = useCompare();
  const selected = ids.includes(id);
  return <button type="button" className={styles.toggle} aria-pressed={selected}
    disabled={!selected && ids.length >= 3} aria-label={`${selected ? 'Remove' : 'Compare'} ${name}`}
    onClick={() => toggle(id)}>{selected ? 'Selected' : 'Compare'}</button>;
}
export function CompareBar() {
  const { ids, clear } = useCompare();
  if (!ids.length) return null;
  return <aside className={styles.bar} aria-label="Product comparison">
    <span role="status">{ids.length} of 3 selected</span>
    {ids.length >= 2 ? <Link href="/compare">Compare pieces ↗</Link> : <span>Add one more to compare</span>}
    <button type="button" onClick={clear}>Clear</button>
  </aside>;
}
