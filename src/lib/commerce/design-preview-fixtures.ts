import type { Product } from '@/types/ecommerce';

// Illustrative design studies only. Never imported by the commerce catalog.
const study = (id: string, name: string, world: 'clothing' | 'shoes', image: string, price: number): Product => ({
  id, slug:id, name, storeWorld:world, category:world === 'shoes' ? 'sneakers' : id === 'study-hoodie' ? 'hoodies' : 'tees',
  tagline:'Illustrative design study', description:'Concept artwork for reviewing the shopping interface. This piece is not for sale.',
  fit:world === 'shoes' ? 'REGULAR' : 'OVERSIZED', price, fabricDetails:[], careInstructions:[], rating:0, reviewCount:0,
  variants:[{id:id+'-charcoal',colorName:'Charcoal',colorHex:'#282726',
    images:[{id:id+'-front',view:'front',type:'image',alt:'Illustrative '+name,url:image}],
    sizes:(world === 'shoes' ? ['9','10'] : ['S','M','L']).map(size=>({size,stock:1,variantId:id+'-'+size,price})) }]
});

export const designStudies: Product[] = [
  study('study-tee','Oversized tee study','clothing','/media/product-tee.png',1490),
  study('study-hoodie','Hoodie study','clothing','/media/product-hoodie.png',2490),
  study('study-sneaker','High-top study','shoes','/media/flying-sneaker-3d.jpg',3490)
];
