import Link from 'next/link';
import type { Product } from '@/types/ecommerce';
import type { HomeCampaign } from '@/lib/commerce/home-campaign';
import { categoryLabel } from '@/lib/commerce/catalog-categories';
import styles from './EditorialHome.module.css';
import { responsiveMedia } from '@/lib/commerce/responsive-media';
import CatalogCard from './CatalogCard';
import SocialFeatures from './SocialFeatures';
import AskBellaButton from './AskBellaButton';
import BellaPortrait from './BellaPortrait';
import type { SocialFeature } from '@/lib/commerce/social-features';

// Only the server's approved catalog supplies product imagery and prices.
export default function EditorialHome({ products, unavailable, campaign, social = [], world = 'clothing', showroomConcept = false }: { products: Product[]; unavailable: boolean; campaign?: HomeCampaign | null; social?: SocialFeature[]; world?: 'clothing' | 'shoes'; showroomConcept?: boolean }) {
  const collectionUrl = world === 'shoes' ? '/collection?world=shoes' : '/collection?world=clothing';
  const productUrl = (slug: string) => '/product/' + slug + (world === 'shoes' ? '?world=shoes' : '');
  const productHero = products.find(p => p.variants.some(v => v.images.some(i => i.view === 'hero')));
  const hero = productHero?.variants.flatMap(v => v.images).find(i => i.view === 'hero');
  const railAllowed = process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'development' ||
    process.env.KM_RAIL_CONCEPT_APPROVED === 'true' ||
    (process.env.VERCEL_ENV !== 'production' && process.env.KM_RAIL_CONCEPT_PREVIEW === '1');
  const showRail = world === 'clothing' && !campaign && !hero && railAllowed;
  const categoryPieces = Array.from(new Map(products.map(p => [p.category, p])).entries());
  const prices = products.flatMap(p => p.variants.flatMap(v => v.sizes.map(s => s.price ?? p.price))).filter(p => p > 0);
  const sizes = [...new Set(products.flatMap(p => p.variants.flatMap(v => v.sizes.map(s => s.size))))];
  const fabrics = [...new Set(products.flatMap(p => p.fabricDetails || []).filter(Boolean))].slice(0, 3);
  const money = (value: number) => '₹' + value.toLocaleString('en-IN');
  return (
    <div className={styles.page} data-world={world}>
      <section className={styles.hero} data-has-image={Boolean(campaign || hero || showroomConcept || showRail)} data-rail={showRail} aria-labelledby="hero-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}><span className={styles.line} /> {world === 'shoes' ? 'SHOES MAFIA / FOOTWEAR' : 'KAPDA MAFIA / MENSWEAR'}</p>
          <h1 id="hero-title">{campaign ? campaign.headline : world === 'shoes' ? <>Footwear<br /><em>collection.</em></> : <>The streetwear<br />{' '}<em>rack.</em></>}</h1>
          <p className={styles.intro}>{campaign ? campaign.description : world === 'shoes' ? 'Explore the Shoes Mafia footwear collection.' : 'Explore the Kapda Mafia collection. Find your next fit, one piece at a time.'}</p>
          <Link className={styles.cta} href={campaign ? productUrl(campaign.productSlug) : collectionUrl}>
            {campaign ? 'Explore the piece' : 'Explore collection'} <span aria-hidden="true">↗</span></Link>
          {campaign && <Link className={styles.textLink} href={'/lookbook?world=' + world}>View lookbook ↗</Link>}
        </div>
        {(campaign || hero || showroomConcept || showRail) && <div className={styles.art}>
          {campaign ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={campaign.imageUrl} {...responsiveMedia(campaign.imageUrl, "(max-width: 760px) 100vw, 65vw")} decoding="async" alt={campaign.imageAlt} fetchPriority="high" className={styles.heroImage} />
          ) : hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero.url} {...responsiveMedia(hero.url, "(max-width: 760px) 100vw, 65vw")} decoding="async" alt={hero.alt} fetchPriority="high" className={styles.heroImage} />
          ) : showRail ? (
            // Concept artwork only. Actual products and prices come from the catalog below.
            // eslint-disable-next-line @next/next/no-img-element
            <><img src="/media/clothing-rail.webp" alt="Concept showroom rail with hanging shirts and tees" width={1400} height={933} fetchPriority="high" className={styles.railImage} />
              <span className={styles.conceptLabel}>Showroom concept</span></>
          ) : showroomConcept ? (
            <div className={styles.conceptArt} role="img" aria-label={world === 'shoes' ? 'Footwear showroom concept artwork' : 'Clothing showroom concept artwork'}>
              <span>Showroom concept</span>
            </div>
          ) : null}
        </div>}
      </section>
      <section className={styles.collection} aria-labelledby="collection-title">
        <div className={styles.heading}>
          <div><p className={styles.eyebrow}><span className={styles.line} /> THE COLLECTION</p><h2 id="collection-title">The collection</h2></div>
          <Link className={styles.textLink} href={collectionUrl}>View collection <span aria-hidden="true">↗</span></Link>
        </div>
        {products.length ? (
          <div className={styles.grid}>
            {products.slice(0, 8).map(p => <CatalogCard key={p.id} product={p} heading="h3" />)}
          </div>
        ) : <div className={styles.empty}>
          <div><h3>{unavailable ? 'Collection temporarily unavailable' : 'Collection coming soon'}</h3>
          <p>{unavailable ? 'Please check back shortly.' : 'Approved pieces will appear here when the collection is published.'}</p></div>
        </div>}
      </section>
      <section className={styles.brandStory} aria-labelledby="brand-story-title">
        <div><p className={styles.eyebrow}><span className={styles.line} /> THE LABEL</p>
          <h2 id="brand-story-title">{world === 'shoes' ? 'The footwear edit' : 'Indian streetwear, by Kapda Mafia'}</h2></div>
        <div>
          <p>{world === 'shoes'
            ? 'Shoes Mafia is the footwear destination within the Mafia collection. Explore men’s styles by silhouette, colour and size, with product details to help you choose your pair.'
            : 'Kapda Mafia is an Indian menswear streetwear label shaped by the culture of everyday dressing. Explore relaxed silhouettes and expressive details, from the first layer to the finishing piece.'}</p>
          {(prices.length > 0 || sizes.length > 0 || fabrics.length > 0) && <dl className={styles.facts}>
            {prices.length > 0 && <div><dt>Featured price range</dt><dd>{money(Math.min(...prices))} – {money(Math.max(...prices))}</dd></div>}
            {sizes.length > 0 && <div><dt>Featured sizes</dt><dd>{sizes.join(', ')}</dd></div>}
            {fabrics.length > 0 && <div><dt>Featured materials</dt><dd>{fabrics.join(' · ')}</dd></div>}
          </dl>}
        </div>
      </section>
      {categoryPieces.length > 0 && <section className={styles.categories} aria-labelledby="category-title">
        <div className={styles.heading}><div><p className={styles.eyebrow}><span className={styles.line} /> DISCOVER</p>
          <h2 id="category-title">Shop by category</h2></div></div>
        {categoryPieces.length <= 2 ? <div className={styles.categoryList}>{categoryPieces.map(([category]) =>
          <Link key={category} href={collectionUrl + '&category=' + encodeURIComponent(category)}>{categoryLabel(category)} <span aria-hidden="true">↗</span></Link>)}</div> :
        <div className={styles.categoryGrid}>{categoryPieces.map(([category, product]) => {
          const image = product.variants.flatMap(v => v.images).find(i => i.view === 'front') || product.variants[0]?.images[0];
          return <Link key={category} href={collectionUrl + '&category=' + encodeURIComponent(category)} className={styles.categoryCard}>
            <div className={styles.categoryImage}>{image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image.url} {...responsiveMedia(image.url, "(max-width: 760px) 48vw, 25vw")} decoding="async" alt="" loading="lazy" />
            )}</div>
            <div><h3>{categoryLabel(category)}</h3><span aria-hidden="true">↗</span></div>
          </Link>;
        })}</div>}
      </section>}
      <SocialFeatures features={social} world={world} />
    {showroomConcept && <aside className={styles.bellaNote}>
        <BellaPortrait /><div><p className={styles.eyebrow}>THE LITTLE BOSS / BELLA</p>
          <p>Need a hand finding your fit?</p><AskBellaButton /></div>
      </aside>}
    </div>
  );
}
