import { getStorefrontCms, listProducts } from './repository';

export async function getLiveStorefrontData() {
  const [products, cms] = await Promise.all([
    listProducts({ publishedOnly: true }),
    getStorefrontCms(),
  ]);
  return { products, cms };
}
