export const catalogCategories = [
  ['all','All'], ['tees','T-shirts'], ['hoodies','Hoodies'], ['cargos','Cargos'], ['denim','Denim'],
  ['jackets','Jackets'], ['sneakers','Sneakers'], ['caps','Caps'], ['accessories','Accessories'],
  ['shirts','Shirts'], ['overshirts','Overshirts'], ['sweatshirts','Sweatshirts'],
  ['trousers','Trousers'], ['shorts','Shorts'], ['high-tops','High tops'],
  ['low-tops','Low tops'], ['lifestyle-shoes','Lifestyle footwear'],
  ['sport-shoes','Sport shoes'], ['sneaker-shoes','Sneaker shoes'], ['formal-shoes','Formal shoes']
] as const;

export function categoryLabel(id: string): string {
  return catalogCategories.find(([key]) => key === id)?.[1] || id;
}
