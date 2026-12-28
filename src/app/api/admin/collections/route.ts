import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import { deleteCollection, listCollections, upsertCollection } from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requirePermission('products.view', req);
  if ('response' in auth) return auth.response;
  const collections = await listCollections();
  return NextResponse.json({ collections });
}

export async function POST(req: Request) {
  const auth = await requirePermission('products.edit', req);
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!body?.title) {
      return NextResponse.json({ error: 'Collection title is required.' }, { status: 400 });
    }
    const collection = await upsertCollection(body);
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'collection.upsert',
      resource: 'os_collections',
      resource_id: collection.id,
      details: { slug: collection.slug, published: collection.published },
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ collection });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save collection' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await requirePermission('products.delete', req);
  if ('response' in auth) return auth.response;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Collection id required' }, { status: 400 });
  await deleteCollection(id);
  return NextResponse.json({ ok: true });
}
