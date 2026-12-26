import Link from 'next/link';
import type { Metadata } from 'next';
import BellaPortrait from '@/components/BellaPortrait';
import BellaWorldGames from '@/components/BellaWorldGames';
import AskBellaButton from '@/components/AskBellaButton';
import styles from '@/components/BellaExperience.module.css';
import CatalogCard from '@/components/CatalogCard';
import { rpc, uuid } from '@/lib/commerce/checkout-server';
import { parsePublishedCatalog } from '@/lib/commerce/published-catalog';
export const metadata: Metadata = { title: 'Bella’s World | Kapda Mafia' };
export const dynamic = 'force-dynamic';
async function readPicks() {
  const ids = (process.env.BELLA_PICK_PRODUCT_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
  if (!ids.length || ids.length > 8 || !ids.every(uuid)) return [];
  const result = await rpc('commerce_recent_v1', { p_ids: [...new Set(ids)] });
  if (!result.ok) return [];
  try { return parsePublishedCatalog(result.data); } catch { return []; }
}
export default async function BellaWorld() {
  const picks = await readPicks();
  const concept = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview';
  return <div className={styles.world}>
    <header className={styles.lead}>
      <div><p className={styles.kicker}>Kapda Mafia / Bella’s World</p><h1>Bella’s World</h1>
        <p>The Little Boss of Mafia.</p><p>Every Mafia has a boss. Ours has paws.</p></div>
      {concept && <div><BellaPortrait /><small>Character concept</small></div>}
    </header>
    <section><h2>Meet Bella</h2><p>Bella is the owner’s black Persian cat. His curious, playful personality inspires this corner of the store.</p></section>
    <section><h2>Play with Bella</h2><p>Take a short break with two optional, fictional games.</p><BellaWorldGames concept={concept} /></section>
    <section><h2>Bella’s Picks</h2>
      {picks.length ? <div className={styles.worldGrid}>{picks.map(product => <CatalogCard key={product.id} product={product} />)}</div> :
        <p>Explore the published collections across both stores.</p>}
      <p><Link href="/collection?world=clothing">Clothing collection ↗</Link> · <Link href="/collection?world=shoes">Footwear collection ↗</Link></p></section>
    <section><h2>Cat notes</h2><p>Cats benefit from places to rest and opportunities to play. Keep play safe and supervise toys with strings.</p>
      <a href="https://www.rspca.org.uk/adviceandwelfare/pets/cats/behaviour">Read RSPCA guidance ↗</a></section>
    <section><h2>Ask Bella</h2><p>Get catalogue-guided help or review your current bag.</p><AskBellaButton /></section>
  </div>;
}
