import Link from 'next/link';
import { COLLECTION_PAGE_SIZE, collectionPageNumber, readCollectionPage } from '@/lib/commerce/collection-page';
import styles from '@/components/Collection.module.css';
import RecentlyViewed from '@/components/RecentlyViewed';
import CatalogCard from '@/components/CatalogCard';
import CatalogSearchInput from '@/components/CatalogSearchInput';
import { CompareBar } from '@/components/CompareControls';
import CollectionRefine from '@/components/CollectionRefine';
import { normalizeCatalogQuery } from '@/lib/commerce/catalog-search';
import { catalogFilterValues } from '@/lib/commerce/catalog-filters';
import { catalogCategories } from '@/lib/commerce/catalog-categories';
import StoreTrail from '@/components/StoreTrail';
export const dynamic = 'force-dynamic';
export default async function CollectionPage({ searchParams }: { searchParams: Promise<{ category?: string; sort?: string; world?: string; q?: string; size?: string; color?: string; fit?: string; available?: string; page?: string }> }) {
  const input = await searchParams;
  const { category, sort, world, q } = input;
  const filters = catalogFilterValues(input);
  const query = normalizeCatalogQuery(q);
  const page = collectionPageNumber(input.page);
  const selected = catalogCategories.find(([id]) => id === (typeof category === 'string' ? category.toLowerCase() : ''))?.[0] || 'all';
  const catalog = await readCollectionPage({ world: world === 'shoes' || world === 'clothing' ? world : '',
    category: selected, q: query, sort: typeof sort === 'string' ? sort : '', page: String(page),
    size: filters.size || '', color: filters.color || '', fit: filters.fit || '', available: filters.available || '' });
  const availableCategories = catalogCategories.filter(([id]) => id === 'all' || id === selected || catalog.categories.includes(id));
  const options = catalog;
  const products = catalog.products;
  const pages = Math.ceil(catalog.total / COLLECTION_PAGE_SIZE);
  const href = (cat: string, order?: string, targetPage?: number) => {
    const params = new URLSearchParams();
    if (cat !== 'all') params.set('category', cat);
    if (order) params.set('sort', order);
    if (targetPage && targetPage > 1) params.set('page', String(targetPage));
    if (query) params.set('q', query);
    Object.entries(filters).forEach(([key,value]) => { if (value) params.set(key,value); });
    if (world === 'shoes' || world === 'clothing') params.set('world', world);
    return '/collection' + (params.size ? '?' + params.toString() : '');
  };
  return <section className={styles.wrap} data-world={world === 'shoes' ? 'shoes' : 'clothing'}>
    <StoreTrail world={world === 'shoes' || world === 'clothing' ? world : undefined} />
    <p className={styles.kicker}>{world === 'shoes' ? 'SHOES MAFIA' : 'KAPDA MAFIA'} / COLLECTION</p>
    <h1>{world === 'shoes' ? 'Footwear edit' : world === 'clothing' ? 'Streetwear edit' : 'Shop the edit'}</h1>
    <form className={styles.search} action="/collection" method="get" role="search">
      <label htmlFor="catalog-search">Search collection</label>
      <div><CatalogSearchInput key={(world || '') + ':' + query} initial={query} world={world} />
        <button type="submit">Search</button></div>
      {selected !== 'all' && <input type="hidden" name="category" value={selected} />}
      {sort && <input type="hidden" name="sort" value={sort} />}
      {Object.entries(filters).map(([key,value]) => value && <input key={key} type="hidden" name={key} value={value} />)}
      {(world === 'shoes' || world === 'clothing') && <input type="hidden" name="world" value={world} />}
    </form>
    <div className={styles.filters}><nav aria-label="Filter by category">{availableCategories.map(([id,label]) => <Link key={id} href={href(id,sort)} aria-current={selected === id ? 'page' : undefined}>{label}</Link>)}</nav>
    <nav aria-label="Sort products"><Link href={href(selected)} aria-current={!sort ? 'page' : undefined}>Featured</Link><Link href={href(selected,'price-low')} aria-current={sort === 'price-low' ? 'page' : undefined}>Price low</Link><Link href={href(selected,'price-high')} aria-current={sort === 'price-high' ? 'page' : undefined}>Price high</Link></nav></div>
    <CollectionRefine active={Object.values(filters).some(Boolean)}>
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
    </CollectionRefine>
    <p className={styles.resultCount}>{catalog.total} {catalog.total === 1 ? 'piece' : 'pieces'}</p>
    <CompareBar />
    {products.length ? <div className={styles.grid}>{products.map(p =>
      <CatalogCard key={p.id} product={p} compare />)}</div> : <div className={styles.empty}><h2>{catalog.status === 'unavailable' ? 'Collection temporarily unavailable' : query || Object.values(filters).some(Boolean) ? 'No matching pieces' : 'No pieces to show yet'}</h2><p>{query || Object.values(filters).some(Boolean) ? 'Try a different search or clear your filters.' : 'Please check back for the latest published collection.'}</p>
      {(query || Object.values(filters).some(Boolean)) && <Link href={world === 'shoes' || world === 'clothing' ? '/collection?world=' + world : '/collection'}>Clear search and filters</Link>}</div>}
    {(pages > 1 || page > 1) && <nav className={styles.pagination} aria-label="Collection pages">
      {page > 1 && <Link href={href(selected, sort, Math.min(page - 1, Math.max(1,pages)))}>← Previous</Link>}
      <span>Page {page} of {Math.max(1,pages)}</span>
      {page < pages && <Link href={href(selected, sort, page + 1)}>Next →</Link>}
    </nav>}
    <RecentlyViewed />
  </section>;
}
