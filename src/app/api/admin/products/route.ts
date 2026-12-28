import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import { adjustProductStock, deleteProduct, upsertProduct } from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export async function POST(req: Request) {
  const auth = await requireAdmin(['owner', 'manager'], req);
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!body?.name) {
      return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
    }
    const product = await upsertProduct(body);
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'product.upsert',
      resource: 'os_products',
      resource_id: product.id,
      details: { name: product.name, price: product.price, status: product.status },
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save product' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(['owner', 'manager', 'cashier'], req);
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
  const auth = await requireAdmin(['owner', 'manager'], req);
  if ('response' in auth) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Product id is required.' }, { status: 400 });
  }
  await deleteProduct(id);
  await logAudit({
    actor_email: auth.session.email,
    actor_role: auth.session.role,
    action: 'product.delete',
    resource: 'os_products',
    resource_id: id,
    ip_address: getClientIp(req),
  });
  return NextResponse.json({ ok: true });
}
