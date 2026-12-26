import { readCatalogItems } from '@/lib/commerce/catalog-items-server';
export async function GET(request: Request) { return readCatalogItems(request); }
