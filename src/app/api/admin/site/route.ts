import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import {
  getSiteStudio, publishSiteDraft, rollbackSiteRevision, saveSiteDraft,
} from '@/lib/os-db/site-studio';

export const dynamic = 'force-dynamic';

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : 'Site Studio request failed.';
  return NextResponse.json({ error: message }, { status: /changed in another session/.test(message) ? 409 : 400 });
}

export async function GET() {
  const auth = await requireAdmin('site.read');
  if ('response' in auth) return auth.response;
  try { return NextResponse.json({ site: await getSiteStudio() }); }
  catch (error) { return errorResponse(error); }
}

export async function PUT(req: Request) {
  const auth = await requireAdmin('site.draft');
  if ('response' in auth) return auth.response;
  try {
    const body = await req.json();
    if (!Number.isSafeInteger(body?.version) || body.version < 0) return NextResponse.json({ error: 'Valid version required.' }, { status: 400 });
    return NextResponse.json({ site: await saveSiteDraft(body.draft, body.version) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(req: Request) {
  const auth = await requireAdmin('site.publish');
  if ('response' in auth) return auth.response;
  if (auth.session.role !== 'owner') return NextResponse.json({ error: 'Owner approval required to publish.' }, { status: 403 });
  try {
    const body = await req.json();
    if (!Number.isSafeInteger(body?.version) || body.version < 0) return NextResponse.json({ error: 'Valid version required.' }, { status: 400 });
    if (body.action === 'publish') return NextResponse.json({ site: await publishSiteDraft(body.version) });
    if (body.action === 'rollback' && typeof body.revisionId === 'string') {
      return NextResponse.json({ site: await rollbackSiteRevision(body.revisionId, body.version) });
    }
    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (error) { return errorResponse(error); }
}
