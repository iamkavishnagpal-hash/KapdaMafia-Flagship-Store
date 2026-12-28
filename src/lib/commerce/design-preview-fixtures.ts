import type { Product } from '@/types/ecommerce';

// Illustrative design studies only. Never imported by the commerce catalog.
const study = (id: string, name: string, world: 'clothing' | 'shoes', image: string, price: number): Product => ({
  id, slug:id, name, storeWorld:world, category:world === 'shoes' ? 'sneakers' : id.includes('hoodie') ? 'hoodies' : id.includes('cargo') ? 'cargos' : id.includes('denim') ? 'denim' : 'tees',
  tagline:'Illustrative design study', description:'Concept artwork for reviewing the shopping interface. This piece is not for sale.',
  fit:world === 'shoes' ? 'REGULAR' : 'OVERSIZED', price, fabricDetails:[], careInstructions:[], rating:0, reviewCount:0,
  variants:[{id:id+'-charcoal',colorName:'Charcoal',colorHex:'#282726',
    images:[{id:id+'-front',view:'front',type:'image',alt:'Illustrative '+name,url:image}],
    sizes:(world === 'shoes' ? ['7','8','9','10','11'] : ['S','M','L','XL','XXL']).map(size=>({size,stock:1,variantId:id+'-'+size,price})) }]
});

export const designStudies: Product[] = [
  study('study-tee','Oversized tee study','clothing','/media/product-tee.png',1490),
  study('study-hoodie','Hoodie study','clothing','/media/product-hoodie.png',2490),
  study('study-tee-ivory','Ivory oversized tee study','clothing','/media/product-tee.png',1290),
  study('study-tee-washed','Washed charcoal tee study','clothing','/media/product-tee.png',1390),
  study('study-tee-graphic','Graphic tee study','clothing','/media/product-tee.png',1590),
  study('study-hoodie-boxy','Boxy hoodie study','clothing','/media/product-hoodie.png',2690),
  study('study-hoodie-heavy','Heavyweight hoodie study','clothing','/media/product-hoodie.png',2890),
  study('study-cargo','Utility cargo study','clothing','/media/product-tee.png',2190),
  study('study-cargo-balloon','Balloon cargo study','clothing','/media/product-tee.png',2390),
  study('study-denim','Baggy denim study','clothing','/media/product-tee.png',2490),
  study('study-denim-wash','Washed denim study','clothing','/media/product-tee.png',2590),
  study('study-vest','Layering vest study','clothing','/media/product-tee.png',1190),
  study('study-jacket','Street jacket study','clothing','/media/product-hoodie.png',3290),
  study('study-low','Low-top sneaker study','shoes','/media/flying-sneaker-3d.jpg',2990),
  study('study-high','High-top sneaker study','shoes','/media/flying-sneaker-3d.jpg',3690),
  study('study-boot','Street boot study','shoes','/media/flying-sneaker-3d.jpg',3990),
  study('study-sneaker','High-top study','shoes','/media/flying-sneaker-3d.jpg',3490)
];

