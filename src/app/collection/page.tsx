import Link from 'next/link';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import styles from '@/components/Collection.module.css';
import RecentlyViewed from '@/components/RecentlyViewed';
import { matchesCatalogQuery, normalizeCatalogQuery } from '@/lib/commerce/catalog-search';
export const dynamic = 'force-dynamic';
const categories = [
  ['all','All'], ['tees','T-shirts'], ['hoodies','Hoodies'], ['cargos','Cargos'], ['denim','Denim'],
  ['jackets','Jackets'], ['sneakers','Sneakers'], ['caps','Caps'], ['accessories','Accessories'],
  ['sport-shoes','Sport shoes'], ['sneaker-shoes','Sneaker shoes'], ['formal-shoes','Formal shoes']
] as const;
export default async function CollectionPage({ searchParams }: { searchParams: Promise<{ category?: string; sort?: string; world?: string; q?: string }> }) {
  const { category, sort, world, q } = await searchParams;
  const query = normalizeCatalogQuery(q);
  const catalog = await readPublishedCatalog();
  const availableCategories = categories.filter(([id]) => id === 'all' || catalog.products.some(p => p.category === id));
  const selected = availableCategories.find(([id]) => id === (typeof category === 'string' ? category.toLowerCase() : ''))?.[0] || 'all';
  const products = catalog.products.filter(p => (world !== 'shoes' || p.storeWorld === 'shoes') && (selected === 'all' || p.category === selected) && matchesCatalogQuery(p, query));
  if (sort === 'price-low') products.sort((a,b) => a.price - b.price);
  if (sort === 'price-high') products.sort((a,b) => b.price - a.price);
  const href = (cat: string, order?: string) => {
    const params = new URLSearchParams();
    if (cat !== 'all') params.set('category', cat);
    if (order) params.set('sort', order);
    if (query) params.set('q', query);
    if (world === 'shoes') params.set('world', 'shoes');
    return '/collection' + (params.size ? '?' + params.toString() : '');
  };
  return <section className={styles.wrap}>
    <p className={styles.kicker}>KAPDA MAFIA / COLLECTION</p><h1>Shop the edit</h1>
    <form className={styles.search} action="/collection" method="get" role="search">
      <label htmlFor="catalog-search">Search collection</label>
      <div><input id="catalog-search" type="search" name="q" defaultValue={query} maxLength={100} placeholder="Try tees, denim or a colour" />
        <button type="submit">Search</button></div>
      {selected !== 'all' && <input type="hidden" name="category" value={selected} />}
      {sort && <input type="hidden" name="sort" value={sort} />}
      {world === 'shoes' && <input type="hidden" name="world" value={world} />}
    </form>
    <div className={styles.filters}><nav aria-label="Filter by category">{availableCategories.map(([id,label]) => <Link key={id} href={href(id,sort)} aria-current={selected === id ? 'page' : undefined}>{label}</Link>)}</nav>
    <nav aria-label="Sort products"><Link href={href(selected)} aria-current={!sort ? 'page' : undefined}>Featured</Link><Link href={href(selected,'price-low')} aria-current={sort === 'price-low' ? 'page' : undefined}>Price low</Link><Link href={href(selected,'price-high')} aria-current={sort === 'price-high' ? 'page' : undefined}>Price high</Link></nav></div>
    {products.length ? <div className={styles.grid}>{products.map(p => {
      const images = p.variants.flatMap(v => v.images);
      const front = images.find(i => i.view === 'front') || images[0];
      const back = images.find(i => i.view === 'back');
      return <Link key={p.id} href={'/product/' + p.slug} className={styles.card}>
        <div className={styles.photo}>{front && <img src={front.url} alt={front.alt} loading="lazy" />}{back && <img className={styles.back} src={back.url} alt="" loading="lazy" />}</div>
        <div className={styles.info}><h2>{p.name}</h2><span>₹{p.price.toLocaleString('en-IN')}</span></div></Link>;
    })}</div> : <div className={styles.empty}><h2>{catalog.status === 'unavailable' ? 'Collection temporarily unavailable' : query ? 'No matching pieces' : 'No pieces to show yet'}</h2><p>{query ? 'Try a different search or clear your filters.' : 'Please check back for the latest published collection.'}</p>
      {query && <Link href="/collection">Clear search and filters</Link>}</div>}
    <RecentlyViewed products={catalog.products.map(p => ({ id: p.id, slug: p.slug, name: p.name, price: p.price,
      image: p.variants[0]?.images.find(i => i.view === 'front') || p.variants[0]?.images[0] }))} />
  </section>;
}
