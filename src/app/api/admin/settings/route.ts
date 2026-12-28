import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { saveBusinessProfile, saveStorefrontCms } from '@/lib/os-db/repository';

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (body?.businessProfile) {
      const businessProfile = await saveBusinessProfile(body.businessProfile);
      return NextResponse.json({ businessProfile });
    }
    if (body?.storefrontCms) {
      const storefrontCms = await saveStorefrontCms(body.storefrontCms);
      return NextResponse.json({ storefrontCms });
    }
    return NextResponse.json({ error: 'No settings payload provided.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save settings' },
      { status: 500 }
    );
  }
}
