import Link from 'next/link';
import { readPublishedCatalog } from '@/lib/commerce/published-catalog';
import styles from '@/components/Collection.module.css';
export const dynamic = 'force-dynamic';
const categories = ['All', 'Tees', 'Hoodies', 'Cargos', 'Denim', 'Jackets', 'Sneakers', 'Caps', 'Accessories', 'Sport-shoes', 'Sneaker-shoes', 'Formal-shoes'];
export default async function CollectionPage({ searchParams }: { searchParams: Promise<{ category?: string; sort?: string; world?: string }> }) {
  const { category, sort, world } = await searchParams;
  const selected = categories.find(c => c.toLowerCase() === category?.toLowerCase()) || 'All';
  const catalog = await readPublishedCatalog();
  const products = catalog.products.filter(p => (world !== 'shoes' || p.storeWorld === 'shoes') && (selected === 'All' || p.category === selected.toLowerCase()));
  if (sort === 'price-low') products.sort((a,b) => a.price - b.price);
  if (sort === 'price-high') products.sort((a,b) => b.price - a.price);
  const href = (cat: string, order?: string) => {
    const params = new URLSearchParams();
    if (cat !== 'All') params.set('category', cat.toLowerCase());
    if (order) params.set('sort', order);
    if (world === 'shoes') params.set('world', 'shoes');
    return '/collection' + (params.size ? '?' + params.toString() : '');
  };
  return <section className={styles.wrap}>
    <p className={styles.kicker}>KAPDA MAFIA / COLLECTION</p><h1>Shop the edit</h1>
    <div className={styles.filters}><nav aria-label="Filter by category">{categories.map(c => <Link key={c} href={href(c,sort)} aria-current={selected === c ? 'page' : undefined}>{c}</Link>)}</nav>
    <nav aria-label="Sort products"><Link href={href(selected)} aria-current={!sort ? 'page' : undefined}>Featured</Link><Link href={href(selected,'price-low')} aria-current={sort === 'price-low' ? 'page' : undefined}>Price low</Link><Link href={href(selected,'price-high')} aria-current={sort === 'price-high' ? 'page' : undefined}>Price high</Link></nav></div>
    {products.length ? <div className={styles.grid}>{products.map(p => {
      const images = p.variants.flatMap(v => v.images);
      const front = images.find(i => i.view === 'front') || images[0];
      const back = images.find(i => i.view === 'back');
      return <Link key={p.id} href={'/product/' + p.slug} className={styles.card}>
        <div className={styles.photo}>{front && <img src={front.url} alt={front.alt} loading="lazy" />}{back && <img className={styles.back} src={back.url} alt="" loading="lazy" />}</div>
        <div className={styles.info}><h2>{p.name}</h2><span>₹{p.price.toLocaleString('en-IN')}</span></div></Link>;
    })}</div> : <div className={styles.empty}><h2>{catalog.status === 'unavailable' ? 'Collection temporarily unavailable' : 'No pieces to show yet'}</h2><p>Please check back for the latest published collection.</p></div>}
  </section>;
}
