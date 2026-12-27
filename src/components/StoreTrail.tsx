import Link from 'next/link';
import { categoryLabel } from '@/lib/commerce/catalog-categories';
import styles from './StoreTrail.module.css';

export default function StoreTrail({ world, product, category }: {
  world?: 'clothing' | 'shoes'; product?: string; category?: string;
}) {
  const collection = world ? '/collection?world=' + world : '/collection';
  return <nav className={styles.trail} aria-label="Store breadcrumb">
    <ol>
      {world && <li><Link href={'/store/' + world}>{world === 'shoes' ? 'Shoes Mafia' : 'Kapda Mafia'}</Link></li>}
      <li>{product ? <Link href={collection}>Collection</Link> : <span aria-current="page">Collection</span>}</li>
      {product && category && <li><Link href={collection + (world ? '&' : '?') + 'category=' + encodeURIComponent(category)}>{categoryLabel(category)}</Link></li>}
      {product && <li><span aria-current="page">{product}</span></li>}
    </ol>
  </nav>;
}
