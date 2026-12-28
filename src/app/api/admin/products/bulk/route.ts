import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { upsertProduct } from '@/lib/os-db/repository';
import type { OsProduct } from '@/lib/os-db/types';

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as { products?: Array<Partial<OsProduct> & { name: string }> };
    if (!Array.isArray(body?.products) || body.products.length === 0) {
      return NextResponse.json({ error: 'No products provided for bulk import.' }, { status: 400 });
    }

    const imported: OsProduct[] = [];
    for (const row of body.products) {
      if (!row?.name || !String(row.name).trim()) continue;
      const saved = await upsertProduct({
        ...row,
        name: String(row.name).trim(),
      });
      imported.push(saved);
    }

    return NextResponse.json({ count: imported.length, products: imported });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bulk import failed' },
      { status: 500 }
    );
  }
}
