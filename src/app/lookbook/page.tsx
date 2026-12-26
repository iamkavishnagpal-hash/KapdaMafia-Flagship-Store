import Link from 'next/link';
import { readHomeCampaign } from '@/lib/commerce/home-campaign';
import { readPublishedProduct } from '@/lib/commerce/published-catalog';
import styles from '@/components/Journey.module.css';
export const dynamic = 'force-dynamic';
export default async function LookbookPage({ searchParams }: { searchParams: Promise<{ world?: string }> }) {
  const world = (await searchParams).world === 'shoes' ? 'shoes' : 'clothing';
  const campaign = await readHomeCampaign(world);
  const product = campaign && (await readPublishedProduct(campaign.productSlug)).product;
  return <div className={styles.wrap}><p className={styles.kicker}>KAPDA MAFIA × SHOES MAFIA / EDITORIAL</p><h1>Lookbook</h1>
    {campaign && product?.storeWorld === world ? <article className={styles.panel}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={campaign.imageUrl} alt={campaign.imageAlt} style={{width:'100%',height:'auto'}} />
      <h2>{campaign.headline}</h2><p>{campaign.description}</p>
      <Link className={styles.button} href={'/product/' + product.slug}>Explore the piece ↗</Link>
    </article> : <section className={styles.panel}><h2>Editorial coming soon</h2><p>Published campaigns will appear here.</p>
      <Link className={styles.button} href="/collection">Explore collection ↗</Link></section>}
  </div>;
}
