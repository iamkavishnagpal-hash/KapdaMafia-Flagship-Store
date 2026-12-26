import { readCollectionPage } from './collection-page';
import type { Product } from '@/types/ecommerce';

const categories: [RegExp, string][] = [
  [/t[ -]?shirts?|\btees?\b|टी[ -]?शर्ट/i, 'tees'], [/hood(?:ie|ies)|हुडी/i, 'hoodies'],
  [/jeans|denim|जीन्स/i, 'denim'], [/cargos?|कार्गो/i, 'cargos'],
  [/sneakers?|shoes?|जूते|स्नीकर/i, 'sneakers'], [/shirts?|शर्ट/i, 'shirts'],
  [/jackets?|जैकेट/i, 'jackets'], [/trousers|pants|पैंट/i, 'trousers']
];
const colors: [RegExp, string][] = [[/black|काला|काली/i,'Black'],[/white|सफेद/i,'White'],[/blue|नीला/i,'Blue'],[/red|लाल/i,'Red'],[/grey|gray|ग्रे/i,'Grey'],[/green|हरा/i,'Green']];
export function parseBellaQuery(input: string) {
  const category = categories.find(([pattern]) => pattern.test(input))?.[1] || '';
  const color = colors.find(([pattern]) => pattern.test(input))?.[1] || '';
  const budget = input.match(/(?:under|below|budget(?: of)?|up to|के अंदर|से कम|₹|rs\.?|inr)\s*₹?\s*([\d,]{2,9})/i);
  const maxPrice = budget ? Number(budget[1].replace(/,/g,'')) : undefined;
  const size = input.match(/\b(?:size\s*)?(XXL|XL|XS|S|M|L)\b/i)?.[1]?.toUpperCase()
    || input.match(/(?:UK|size)\s*(\d{1,2}(?:\.5)?)/i)?.[1] || '';
  const fit = /oversized|ओवरसाइज़/i.test(input) ? 'OVERSIZED' : /baggy|बैगी/i.test(input) ? 'BAGGY' : '';
  return { category, color, size, fit, maxPrice: maxPrice && maxPrice <= 1000000 ? maxPrice : undefined };
}
export type BellaPiece = { id: string; name: string; href: string; image: string; price: number; sizes: string[] };
function pieces(products: Product[], filters: ReturnType<typeof parseBellaQuery>): BellaPiece[] {
  return products.flatMap(p => {
    const variants = p.variants.filter(v => !filters.color || v.colorName.toLowerCase() === filters.color.toLowerCase());
    const available = variants.flatMap(v => v.sizes.filter(s => s.stock > 0 && (!filters.size || s.size.toUpperCase() === filters.size))
      .map(s => ({ size: s.size, price: s.price ?? p.price, image: v.images.find(i => i.type === 'image')?.url || '' })))
      .filter(s => Number.isFinite(s.price) && s.price > 0 && (!filters.maxPrice || s.price <= filters.maxPrice));
    if (!available.length) return [];
    const cheapest = available.reduce((a,b) => a.price <= b.price ? a : b);
    return [{ id: p.id, name: p.name, href: '/product/' + p.slug + (p.storeWorld === 'shoes' ? '?world=shoes' : ''),
      image: cheapest.image, price: cheapest.price, sizes: [...new Set(available.map(s => s.size))] }];
  });
}
export async function searchBella(input: string, outfit: boolean, interpreted?: Partial<ReturnType<typeof parseBellaQuery>>) {
  const explicit = parseBellaQuery(input);
  const filters = { ...interpreted, ...Object.fromEntries(Object.entries(explicit).filter(([,v]) => v !== '' && v !== undefined)) } as ReturnType<typeof parseBellaQuery>;
  if (outfit && (filters.color || filters.size || filters.fit))
    return { status: 'clarify' as const, pieces: [] as BellaPiece[], total: 0 };
  if (!outfit && !filters.category && !filters.color && !filters.size && !filters.fit && !filters.maxPrice)
    return { status: 'clarify' as const, pieces: [] as BellaPiece[], total: 0 };
  const requests = outfit ? ['tees','cargos','sneakers'] : [filters.category];
  const results = await Promise.all(requests.map(category => readCollectionPage({
    category: category || 'all', available: '1', page: '1', sort: 'price-low',
    color: filters.color, size: outfit ? '' : filters.size, fit: outfit ? '' : filters.fit
  })));
  if (results.some(r => r.status !== 'ready')) return { status: 'unavailable' as const, pieces: [] as BellaPiece[], total: 0 };
  const groups = results.map(r => pieces(r.products, outfit ? { ...filters, color: '', size: '', fit: '', maxPrice: undefined } : filters).slice(0, 8));
  if (outfit) {
    const fits = groups[0].flatMap(a => groups[1].flatMap(b => groups[2].map(c => [a,b,c])))
      .filter(group => !filters.maxPrice || group.reduce((n,p) => n+p.price,0) <= filters.maxPrice);
    const selection = fits.sort((a,b) => a.reduce((n,p) => n+p.price,0) - b.reduce((n,p) => n+p.price,0))[0] || [];
    return { status: 'ready' as const, pieces: selection, total: selection.reduce((n,p) => n+p.price,0) };
  }
  const matches = groups[0] || [];
  return { status: 'ready' as const, pieces: matches, total: 0 };
}
