export const brand = {
  name: 'KAPDA MAFIA',
  footwear: 'SHOES MAFIA',
  announcement: ['INDIAN STREETWEAR', 'CLOTHING + FOOTWEAR', 'EXPLORE THE COLLECTION'],
  menus: [
    { label: 'NEW ARRIVALS', slug: 'new' },
    { label: 'TOPS', slug: 'tops', links: [['Oversized tees','tees'],['Hoodies','hoodies'],['Vests','vests'],['Jackets','jackets']] },
    { label: 'BOTTOMS', slug: 'bottoms', links: [['Baggy pants','pants'],['Denim','denim']] },
    { label: 'BASICS', slug: 'basics' },
    { label: 'FOOTWEAR', slug: 'shoes' },
    { label: 'BUNDLE', slug: 'bundles', links: [['Tee + pants','bundles'],['Complete fits','bundles']] }
  ]
} as const;
