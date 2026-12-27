'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './CatalogSearchInput.module.css';

type Suggestion = { name: string; slug: string; world: 'clothing' | 'shoes' };
export default function CatalogSearchInput({ initial, world }: { initial: string; world?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initial);
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const q = query.trim();
    if (!focused || q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q });
        if (world === 'clothing' || world === 'shoes') params.set('world', world);
        const response = await fetch('/api/commerce/search-suggestions?' + params, { signal: controller.signal });
        if (!response.ok) return;
        const body: { suggestions?: unknown } = await response.json();
        if (controller.signal.aborted || !Array.isArray(body.suggestions)) return;
        setResults(body.suggestions.filter((s): s is Suggestion => !!s && typeof s.name === 'string' &&
          typeof s.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.slug) &&
          (s.world === 'clothing' || s.world === 'shoes')).slice(0, 6));
      } catch { /* Search submission remains available. */ }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, focused, world]);
  const open = focused && results.length > 0;
  const select = (item: Suggestion) => {
    setFocused(false); setResults([]); setActive(-1);
    router.push('/product/' + item.slug + (item.world === 'shoes' ? '?world=shoes' : ''));
  };
  return <div className={styles.field}>
    <input id="catalog-search" type="search" role="combobox" name="q" value={query} maxLength={100}
      placeholder={world === 'shoes' ? 'Try sneakers, a size or a colour' : 'Try tees, denim or a colour'}
      aria-autocomplete="list" aria-expanded={open} aria-controls={open ? 'catalog-suggestions' : undefined}
      aria-activedescendant={open && active >= 0 ? 'catalog-option-' + active : undefined}
      onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setActive(-1); }}
      onChange={event => { setQuery(event.target.value); setFocused(true); setResults([]); setActive(-1); }}
      onKeyDown={event => {
        if (event.key === 'Escape') { setFocused(false); setActive(-1); }
        if (!open) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          setActive(i => event.key === 'ArrowDown' ? (i + 1) % results.length : (i <= 0 ? results.length - 1 : i - 1));
        } else if (event.key === 'Enter' && active >= 0) { event.preventDefault(); select(results[active]); }
      }} />
    {open && <ul id="catalog-suggestions" role="listbox" aria-label="Product suggestions" className={styles.list}>
      {results.map((item, index) => <li key={item.slug + item.world} id={'catalog-option-' + index} role="option"
        aria-selected={active === index} onMouseDown={event => event.preventDefault()} onClick={() => select(item)}>{item.name}</li>)}
    </ul>}
  </div>;
}
