import { readCollectionPage } from './collection-page';
import type { Product } from '@/types/ecommerce';

const categories: [RegExp, string][] = [
  [/t[ -]?shirts?|\btees?\b|टी[ -]?शर्ट/i, 'tees'], [/hood(?:ie|ies)|हुडी/i, 'hoodies'],
  [/jeans|denim|जीन्स/i, 'denim'], [/cargos?|कार्गो/i, 'cargos'],
  [/sneakers?|shoes?|जूते|स्नीकर/i, 'sneakers'], [/shirts?|शर्ट/i, 'shirts'],
  [/jackets?|जैकेट/i, 'jackets'], [/trousers|pants|पैंट/i, 'trousers'],
];
const colors: [RegExp, string][] = [[/\bblack\b|काला|काली/i,'Black'],[/\bwhite\b|सफेद/i,'White'],[/\bblue\b|नीला/i,'Blue'],[/\bred\b|लाल/i,'Red'],[/\b(?:grey|gray)\b|ग्रे/i,'Grey'],[/\bgreen\b|हरा/i,'Green']];
export function parseBellaQuery(input: string) {
  const category = categories.find(([pattern]) => pattern.test(input))?.[1] || '';
  const color = colors.find(([pattern]) => pattern.test(input))?.[1] || '';
  const budget = input.match(/(?:under|below|budget(?: of)?|up to|₹|rs\.?|inr)\s*₹?\s*([\d,]{2,9})/i)
    || input.match(/([\d,]{2,9})\s*(?:ke andar|se kam|के अंदर|से कम)/i);
  const maxPrice = budget ? Number(budget[1].replace(/,/g,'')) : undefined;
  const size = input.match(/\b(?:size\s*)?(XXL|XL|XS|S|M|L)\b/i)?.[1]?.toUpperCase()
    || input.match(/(?:UK|size)\s*(\d{1,2}(?:\.5)?)/i)?.[1] || '';
  const fit = /oversized|ओवरसाइज़/i.test(input) ? 'OVERSIZED' : /baggy|बैगी/i.test(input) ? 'BAGGY' : '';
  return { category, color, size, fit, maxPrice: maxPrice && maxPrice <= 1000000 ? maxPrice : undefined };
}
export type BellaPiece = { id: string; name: string; href: string; image: string; price: number; color: string; sizes: string[] };
function pieces(products: Product[], filters: ReturnType<typeof parseBellaQuery>): BellaPiece[] {
  return products.flatMap(p => {
    const variants = p.variants.filter(v => !filters.color || v.colorName.toLowerCase() === filters.color.toLowerCase());
    const available = variants.flatMap(v => v.sizes.filter(s => s.stock > 0 && (!filters.size || s.size.toUpperCase() === filters.size))
      .map(s => ({ size: s.size, color: v.colorName, price: s.price ?? p.price, image: (v.images.find(i => i.view === 'front') || v.images[0])?.url || '' })))
      .filter(s => Number.isFinite(s.price) && s.price > 0 && (!filters.maxPrice || s.price <= filters.maxPrice));
    if (!available.length) return [];
    const cheapest = available.reduce((a,b) => a.price <= b.price ? a : b);
    return [{ id: p.id, name: p.name, href: '/product/' + p.slug + (p.storeWorld === 'shoes' ? '?world=shoes' : ''),
      image: cheapest.image, price: cheapest.price, color: cheapest.color,
      sizes: [...new Set(available.filter(s => s.color === cheapest.color).map(s => s.size))] }];
  });
}
export async function searchBella(input: string, outfit: boolean, interpreted?: Partial<ReturnType<typeof parseBellaQuery>>) {
  const explicit = parseBellaQuery(input);
  // Model output can invent constraints. Until validated on staging, only use
  // filters independently supported by the customer's query.
  const filters = { ...explicit, ...Object.fromEntries(Object.entries(interpreted || {})
    .filter(([key, value]) => value !== '' && value !== undefined && explicit[key as keyof typeof explicit] === value)) };
  if (outfit) {
    const colorsRequested = colors.filter(([pattern]) => pattern.test(input));
    const sizesRequested = new Set((input.match(/\b(?:XXL|XL|XS|S|M|L)\b|(?:UK|size)\s*\d{1,2}(?:\.5)?/gi) || [])
      .map(value => value.toUpperCase().replace(/^(?:UK|SIZE)\s*/, '')));
    if (colorsRequested.length > 1 || sizesRequested.size > 1)
      return { status: 'clarify' as const, pieces: [] as BellaPiece[], total: 0 };
  }
  if (!outfit && !filters.category && !filters.color && !filters.size && !filters.fit && !filters.maxPrice)
    return { status: 'clarify' as const, pieces: [] as BellaPiece[], total: 0 };
  const tops = ['tees','hoodies','shirts','jackets'];
  const bottoms = ['cargos','denim','trousers'];
  const shoes = ['sneakers'];
  const groups = [tops, bottoms, shoes];
  const requests = outfit ? groups.map(group => group.includes(filters.category) ? filters.category : group[0]) : [filters.category];
  const requestFilters = requests.map((category, index) => {
    if (!outfit) return filters;
    const clothingSize = !!filters.size && /^[A-Z]+$/.test(filters.size);
    const size = (index < 2 && clothingSize) || (index === 2 && !clothingSize) ? filters.size : '';
    const fit = (filters.fit === 'OVERSIZED' && index === 0) || (filters.fit === 'BAGGY' && index === 1) ? filters.fit : '';
    const color = !filters.category || filters.category === category ? filters.color : '';
    return { ...filters, size, fit, color };
  });
  const results = await Promise.all(requests.map((category, index) => readCollectionPage({
    category: category || 'all', available: '1', page: '1', sort: 'price-low',
    color: requestFilters[index].color, size: requestFilters[index].size, fit: requestFilters[index].fit
  })));
  if (results.some(r => r.status !== 'ready')) return { status: 'unavailable' as const, pieces: [] as BellaPiece[], total: 0 };
  const matchesByGroup = results.map((r, index) => pieces(r.products, requestFilters[index]).slice(0, 8));
  if (outfit) {
    const fits = matchesByGroup[0].flatMap(a => matchesByGroup[1].flatMap(b => matchesByGroup[2].map(c => [a,b,c])))
      .filter(group => !filters.maxPrice || group.reduce((n,p) => n+p.price,0) <= filters.maxPrice);
    const coordination = (group: BellaPiece[]) => {
      const accents = new Set(group.map(p => p.color).filter(c => !['Black','White','Grey','Blue'].includes(c)));
      return accents.size > 1 ? 4 : accents.size;
    };
    const total = (group: BellaPiece[]) => group.reduce((n,p) => n + p.price, 0);
    const selection = fits.sort((a,b) => coordination(a) - coordination(b) || total(a) - total(b))[0] || [];
    return { status: 'ready' as const, pieces: selection, total: selection.reduce((n,p) => n+p.price,0) };
  }
  const matches = matchesByGroup[0] || [];
  return { status: 'ready' as const, pieces: matches, total: 0 };
}
