import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import type { HomeCampaign } from '@/lib/commerce/home-campaign';
import { categoryLabel } from '@/lib/commerce/catalog-categories';
import styles from './EditorialHome.module.css';

// Only the server's approved catalog supplies product imagery and prices.
export default function EditorialHome({ products, unavailable, campaign }: { products: Product[]; unavailable: boolean; campaign?: HomeCampaign | null }) {
  const productHero = products.find(p => p.variants.some(v => v.images.some(i => i.view === 'hero')));
  const hero = productHero?.variants.flatMap(v => v.images).find(i => i.view === 'hero');
  const categoryPieces = Array.from(new Map(products.map(p => [p.category, p])).entries());
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}><span className={styles.line} /> KAPDA MAFIA / MENSWEAR</p>
          <h1 id="hero-title">{campaign ? campaign.headline : <>Streetwear<br /><em>essentials.</em></>}</h1>
          <p className={styles.intro}>{campaign ? campaign.description : 'Explore the Kapda Mafia collection. Find your next fit, one piece at a time.'}</p>
          <Link className={styles.cta} href={campaign ? '/product/' + campaign.productSlug : '/collection'}>
            {campaign ? 'Explore the piece' : 'Explore collection'} <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.art}>
          {campaign ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={campaign.imageUrl} alt={campaign.imageAlt} fetchPriority="high" className={styles.heroImage} />
          ) : hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero.url} alt={hero.alt} fetchPriority="high" className={styles.heroImage} />
          ) : (
            <div className={styles.poster} aria-hidden="true">
              <div className={styles.posterWords}><span>KAPDA</span><span>MAFIA</span></div>
              <div className={styles.posterFoot}><span>MENSWEAR</span><span>KM</span></div>
            </div>
          )}
        </div>
      </section>
      <section className={styles.collection} aria-labelledby="collection-title">
        <div className={styles.heading}>
          <div><p className={styles.eyebrow}><span className={styles.line} /> THE COLLECTION</p><h2 id="collection-title">The collection</h2></div>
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
        ) : <div className={styles.empty}>
          <div><h3>{unavailable ? 'Collection temporarily unavailable' : 'Collection coming soon'}</h3>
          <p>{unavailable ? 'Please check back shortly.' : 'Approved pieces will appear here when the collection is published.'}</p></div>
        </div>}
      </section>
      {categoryPieces.length > 0 && <section className={styles.categories} aria-labelledby="category-title">
        <div className={styles.heading}><div><p className={styles.eyebrow}><span className={styles.line} /> DISCOVER</p>
          <h2 id="category-title">Shop by category</h2></div></div>
        <div className={styles.categoryGrid}>{categoryPieces.map(([category, product]) => {
          const image = product.variants.flatMap(v => v.images).find(i => i.view === 'front') || product.variants[0]?.images[0];
          return <Link key={category} href={'/collection?category=' + encodeURIComponent(category)} className={styles.categoryCard}>
            <div className={styles.categoryImage}>{image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image.url} alt="" loading="lazy" />
            )}</div>
            <div><h3>{categoryLabel(category)}</h3><span aria-hidden="true">↗</span></div>
          </Link>;
        })}</div>
      </section>}
    </div>
  );
}
