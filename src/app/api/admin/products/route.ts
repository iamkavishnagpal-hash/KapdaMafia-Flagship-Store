import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { adjustProductStock, getProductById, upsertProduct } from '@/lib/os-db/repository';

export async function POST(req: Request) {
  const auth = await requireAdmin('catalog.write');
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!body?.name) {
      return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
    }
    const product = await upsertProduct(body);
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save product' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin('stock.adjust');
  if ('response' in auth) return auth.response;

  try {
    const body = (await req.json()) as {
      product_id: string;
      size: string;
      delta: number;
      reason?: string;
    };
    await adjustProductStock(
      body.product_id,
      body.size,
      Number(body.delta),
      body.reason || 'manual_adjustment',
      '',
      auth.session.email
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Stock adjustment failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin('catalog.write');
  if ('response' in auth) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Product id is required.' }, { status: 400 });
  }
  const product = await getProductById(id);
  if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  await upsertProduct({ ...product, status: 'archived' });
  return NextResponse.json({ ok: true, archived: true });
}
