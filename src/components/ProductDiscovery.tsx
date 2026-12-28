import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import { readCollectionPage } from '@/lib/commerce/collection-page';
import CatalogCard from './CatalogCard';
import styles from './ProductDiscovery.module.css';

export default async function ProductDiscovery({ product }: { product: Product }) {
  const world = product.storeWorld === 'shoes' ? 'shoes' : 'clothing';
  const other = world === 'shoes' ? 'clothing' : 'shoes';
  const query = (target: string, category: string) => ({
    world: target, category, q: '', sort: '', page: '1', size: '', color: '', fit: '', available: '1'
  });
  const [related, pairing] = await Promise.all([
    readCollectionPage(query(world, product.category)),
    readCollectionPage(query(other, 'all'))
  ]);
  const available = (items: Product[], target: string) => items.filter(p =>
    p.id !== product.id && p.storeWorld === target && p.variants.some(v => v.sizes.some(s => s.stock > 0))).slice(0, 4);
  const groups = [
    { title: 'More from this collection', world, products: available(related.products, world) },
    { title: world === 'shoes' ? 'Explore clothing' : 'Explore footwear', world: other, products: available(pairing.products, other) }
  ];
  return <>{groups.filter(group => group.products.length).map(group =>
    <section className={styles.section} key={group.world}>
      <div className={styles.heading}><h2>{group.title}</h2>
        <Link href={'/collection?world=' + group.world}>View collection ↗</Link></div>
      <div className={styles.grid}>{group.products.map(p => <CatalogCard key={p.id} product={p} heading="h3" />)}</div>
    </section>)}</>;
}
