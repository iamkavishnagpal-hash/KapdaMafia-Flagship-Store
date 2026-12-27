import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { createCatalogItem } from '@/lib/bella-os/catalog-write';
import { listCatalog } from '@/lib/bella-os/engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission('catalog:read');
    const q = req.nextUrl.searchParams.get('q') ?? undefined;
    const items = await listCatalog(session, q);
    return NextResponse.json({
      businessId: session.activeBusinessId,
      locationId: session.activeLocationId,
      items,
    });
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('catalog:write');
    const body: unknown = await req.json().catch(() => null);
    const result = await createCatalogItem(session, body);
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
