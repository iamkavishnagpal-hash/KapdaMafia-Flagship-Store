import Link from 'next/link';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import styles from '@/components/Collection.module.css';
import RecentlyViewed from '@/components/RecentlyViewed';
import { matchesCatalogQuery, normalizeCatalogQuery } from '@/lib/commerce/catalog-search';
import { catalogFilterValues, catalogFilterOptions, matchesCatalogFilters } from '@/lib/commerce/catalog-filters';
import { catalogCategories } from '@/lib/commerce/catalog-categories';
export const dynamic = 'force-dynamic';
export default async function CollectionPage({ searchParams }: { searchParams: Promise<{ category?: string; sort?: string; world?: string; q?: string; size?: string; color?: string; fit?: string; available?: string }> }) {
  const input = await searchParams;
  const { category, sort, world, q } = input;
  const filters = catalogFilterValues(input);
  const query = normalizeCatalogQuery(q);
  const catalog = await readPublishedCatalog();
  const availableCategories = catalogCategories.filter(([id]) => id === 'all' || catalog.products.some(p => p.category === id && (world !== 'shoes' && world !== 'clothing' || p.storeWorld === world)));
  const selected = availableCategories.find(([id]) => id === (typeof category === 'string' ? category.toLowerCase() : ''))?.[0] || 'all';
  const candidates = catalog.products.filter(p => (world !== 'shoes' && world !== 'clothing' || p.storeWorld === world) && (selected === 'all' || p.category === selected) && matchesCatalogQuery(p, query));
  const options = catalogFilterOptions(candidates);
  const products = candidates.filter(p => matchesCatalogFilters(p, filters));
  if (sort === 'price-low') products.sort((a,b) => a.price - b.price);
  if (sort === 'price-high') products.sort((a,b) => b.price - a.price);
  const href = (cat: string, order?: string) => {
    const params = new URLSearchParams();
    if (cat !== 'all') params.set('category', cat);
    if (order) params.set('sort', order);
    if (query) params.set('q', query);
    Object.entries(filters).forEach(([key,value]) => { if (value) params.set(key,value); });
    if (world === 'shoes' || world === 'clothing') params.set('world', world);
    return '/collection' + (params.size ? '?' + params.toString() : '');
  };
  return <section className={styles.wrap}>
    <p className={styles.kicker}>{world === 'shoes' ? 'SHOES MAFIA' : 'KAPDA MAFIA'} / COLLECTION</p><h1>Shop the edit</h1>
    <form className={styles.search} action="/collection" method="get" role="search">
      <label htmlFor="catalog-search">Search collection</label>
      <div><input id="catalog-search" type="search" name="q" defaultValue={query} maxLength={100} placeholder="Try tees, denim or a colour" />
        <button type="submit">Search</button></div>
      {selected !== 'all' && <input type="hidden" name="category" value={selected} />}
      {sort && <input type="hidden" name="sort" value={sort} />}
      {Object.entries(filters).map(([key,value]) => value && <input key={key} type="hidden" name={key} value={value} />)}
      {(world === 'shoes' || world === 'clothing') && <input type="hidden" name="world" value={world} />}
    </form>
    <div className={styles.filters}><nav aria-label="Filter by category">{availableCategories.map(([id,label]) => <Link key={id} href={href(id,sort)} aria-current={selected === id ? 'page' : undefined}>{label}</Link>)}</nav>
    <nav aria-label="Sort products"><Link href={href(selected)} aria-current={!sort ? 'page' : undefined}>Featured</Link><Link href={href(selected,'price-low')} aria-current={sort === 'price-low' ? 'page' : undefined}>Price low</Link><Link href={href(selected,'price-high')} aria-current={sort === 'price-high' ? 'page' : undefined}>Price high</Link></nav></div>
    <details className={styles.refine} open={Object.values(filters).some(Boolean) || undefined}>
      <summary>Refine products {Object.values(filters).some(Boolean) && <span>· Active</span>}</summary>
      <form action="/collection" method="get" className={styles.refineForm}>
        {selected !== 'all' && <input type="hidden" name="category" value={selected} />}
        {sort && <input type="hidden" name="sort" value={sort} />}
        {query && <input type="hidden" name="q" value={query} />}
        {(world === 'shoes' || world === 'clothing') && <input type="hidden" name="world" value={world} />}
        {([['size','Size',options.sizes],['color','Colour',options.colors],['fit','Fit',options.fits]] as const).map(([key,label,values]) => {
          const current = filters[key] || '';
          const choices = current && !values.includes(current) ? [...values,current] : values;
          return <label key={key}>{label}<select aria-label={label} name={key} defaultValue={current}>
            <option value="">All {label.toLowerCase()}s</option>
            {choices.map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>;
        })}
        <label className={styles.stockFilter}><input type="checkbox" name="available" value="1" defaultChecked={filters.available === '1'} /> In stock only</label>
        <button type="submit">Apply filters</button>
        <Link href={(() => { const url = new URL(href(selected,sort), 'https://local.invalid'); Object.keys(filters).forEach(key => url.searchParams.delete(key)); return url.pathname + url.search; })()}>Clear filters</Link>
      </form>
    </details>
    <p className={styles.resultCount}>{products.length} {products.length === 1 ? 'piece' : 'pieces'}</p>
    {products.length ? <div className={styles.grid}>{products.map(p => {
      const images = p.variants.flatMap(v => v.images);
      const front = images.find(i => i.view === 'front') || images[0];
      const back = images.find(i => i.view === 'back');
      return <Link key={p.id} href={'/product/' + p.slug + (world === 'shoes' ? '?world=shoes' : '')} className={styles.card}>
        <div className={styles.photo}>{front && <img src={front.url} alt={front.alt} loading="lazy" />}{back && <img className={styles.back} src={back.url} alt="" loading="lazy" />}</div>
        <div className={styles.info}><h2>{p.name}</h2><span>₹{p.price.toLocaleString('en-IN')}</span></div></Link>;
    })}</div> : <div className={styles.empty}><h2>{catalog.status === 'unavailable' ? 'Collection temporarily unavailable' : query || Object.values(filters).some(Boolean) ? 'No matching pieces' : 'No pieces to show yet'}</h2><p>{query || Object.values(filters).some(Boolean) ? 'Try a different search or clear your filters.' : 'Please check back for the latest published collection.'}</p>
      {(query || Object.values(filters).some(Boolean)) && <Link href={world === 'shoes' || world === 'clothing' ? '/collection?world=' + world : '/collection'}>Clear search and filters</Link>}</div>}
    <RecentlyViewed products={catalog.products.map(p => ({ id: p.id, slug: p.slug, name: p.name, price: p.price,
      image: p.variants[0]?.images.find(i => i.view === 'front') || p.variants[0]?.images[0] }))} />
  </section>;
}
