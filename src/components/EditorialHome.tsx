import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import styles from './EditorialHome.module.css';

// Only the server's approved catalog supplies product imagery and prices.
export default function EditorialHome({ products, unavailable }: { products: Product[]; unavailable: boolean }) {
  const campaign = products.find(p => p.variants.some(v => v.images.some(i => i.view === 'hero')));
  const hero = campaign?.variants.flatMap(v => v.images).find(i => i.view === 'hero');
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}><span className={styles.line} /> KAPDA MAFIA / MENSWEAR</p>
          <h1 id="hero-title">The streetwear<br /><em>edit.</em></h1>
          <p className={styles.intro}>Explore the Kapda Mafia collection. Find your next fit, one piece at a time.</p>
          <Link className={styles.cta} href="/collection">Explore collection <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.art} aria-hidden="true">
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero.url} alt="" className={styles.heroImage} />
          ) : (
            <div className={styles.brandPlate}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/kapda-mafia-crest.jpg" alt="" />
            </div>
          )}
          <div className={styles.artLabel}><span>KM / STUDIO</span><span>01 — COLLECTION</span></div>
        </div>
      </section>
      <section className={styles.collection} aria-labelledby="collection-title">
        <div className={styles.heading}>
          <div><p className={styles.eyebrow}><span className={styles.line} /> THE COLLECTION</p><h2 id="collection-title">Explore the edit</h2></div>
          <Link className={styles.textLink} href="/collection">View collection <span aria-hidden="true">↗</span></Link>
        </div>
        {products.length ? (
          <div className={styles.grid}>
            {products.slice(0, 8).map(p => {
              const image = p.variants.flatMap(v => v.images).find(i => i.view === 'front') ?? p.variants[0]?.images[0];
              return <Link key={p.id} href={'/product/' + p.slug} className={styles.card}>
                <div className={styles.cardImage}>{image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image.url} alt={image.alt} loading="lazy" />
                )}</div>
                <div className={styles.cardInfo}><h3>{p.name}</h3><span>₹{p.price.toLocaleString('en-IN')}</span></div>
              </Link>;
            })}
          </div>
        ) : <div className={styles.empty}><span className={styles.emptyMark} aria-hidden="true">✳</span>
          <div><h3>{unavailable ? 'Collection temporarily unavailable' : 'Collection coming soon'}</h3>
          <p>{unavailable ? 'Please check back shortly.' : 'Approved pieces will appear here when the collection is published.'}</p></div>
        </div>}
      </section>
    </div>
  );
}
