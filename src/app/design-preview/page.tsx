import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import ProductDetail from '@/components/ProductDetail';
import type { Product } from '@/types/ecommerce';
export const dynamic = 'force-dynamic';
// Local design QA only. This route is unavailable in production.
export default async function DesignPreview() {
  if (process.env.NODE_ENV !== 'development' || process.env.ENABLE_LOCAL_DESIGN_PREVIEW !== 'true') notFound();
  const host = (await headers()).get('host') || '';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) notFound();
  const drawing = (back: boolean) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750">
      <defs><pattern id="weave" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0L4 4" stroke="#fff" stroke-opacity=".08"/></pattern></defs>
      <rect width="600" height="750" fill="#ddd7cd"/>
      <path d="M205 130 L255 109 Q300 ${back ? '123' : '165'} 345 109 L395 130 L505 229 L450 307 L406 273 L415 625 Q300 641 185 625 L194 273 L150 307 L95 229Z" fill="#282726" stroke="#181817" stroke-width="3"/>
      <path d="M205 130 L255 109 Q300 ${back ? '123' : '165'} 345 109 L395 130 L505 229 L450 307 L406 273 L415 625 Q300 641 185 625 L194 273 L150 307 L95 229Z" fill="url(#weave)"/>
      <path d="M255 109 Q300 ${back ? '133' : '176'} 345 109 M188 613 Q300 630 412 613 M101 223 L153 300 M499 223 L447 300" fill="none" stroke="#55524e" stroke-width="4"/>
      <text x="30" y="710" font-family="monospace" font-size="13" fill="#514b42">DESIGN QA / ${back ? 'BACK' : 'FRONT'}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  const images = (['front','back'] as const).map(view => ({ id: view, view, type: 'image' as const, alt: 'Garment illustration, ' + view, url: drawing(view === 'back') }));
  const product: Product = { id: 'preview-only', slug: 'preview-only', name: 'Garment design study', tagline: 'Local QA fixture',
    category: 'tees', storeWorld: 'clothing', price: 1500, description: 'Illustration for local interface testing. This piece is not for sale.',
    fit: 'OVERSIZED', fabricDetails: [], careInstructions: [], rating: 0, reviewCount: 0,
    variants: [{ id: 'preview-color', colorName: 'Charcoal', colorHex: '#282726', images,
      sizes: [{ size: 'S', stock: 1, variantId: 'preview-s', price: 1500 }, { size: 'M', stock: 1, variantId: 'preview-m', price: 1500 }] }] };
  return <><p style={{padding:'10px 24px',background:'#a51d26',color:'white',font:'600 13px Arial'}}>Local design QA · Illustrative fixture · Not for sale</p><ProductDetail product={product} preview /></>;
}
