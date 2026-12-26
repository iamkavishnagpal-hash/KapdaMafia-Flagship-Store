import Link from 'next/link';
import type { SocialFeature } from '@/lib/commerce/social-features';
import styles from './EditorialHome.module.css';

export default function SocialFeatures({ features, world }: { features: SocialFeature[]; world: 'clothing' | 'shoes' }) {
  if (!features.length) return null;
  return <section className={styles.social} aria-labelledby="social-title">
    <div className={styles.heading}>
      <div><p className={styles.eyebrow}><span className={styles.line} /> THE EDIT</p>
      <h2 id="social-title">Seen in motion</h2></div>
    </div>
    <div className={styles.socialGrid}>{features.map(feature => <article key={feature.id} className={styles.socialItem}>
      <a href={feature.reelUrl} target="_blank" rel="noopener noreferrer" className={styles.socialImage}
        aria-label={'Watch on Instagram: ' + feature.caption + ' (opens a new tab)'}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={feature.imageUrl} alt={feature.imageAlt} loading="lazy" />
        <span>Watch reel ↗</span>
      </a>
      <h3>{feature.caption}</h3>
      <Link href={'/product/' + feature.productSlug + (world === 'shoes' ? '?world=shoes' : '')} className={styles.textLink}>Shop the piece ↗</Link>
    </article>)}</div>
  </section>;
}
