import { NextResponse } from 'next/server';
import { getRequestSession } from '@/lib/bella-os/auth';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await getRequestSession();
    if (!session) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }
    return NextResponse.json({
      authenticated: true,
      user: {
        id: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
      },
      activeBusiness: {
        id: session.activeBusinessId,
        name: session.activeBusinessName,
        slug: session.activeBusinessSlug,
        industryPack: session.activeIndustryPack,
        isDemo: session.activeBusinessIsDemo,
        gstin: session.activeBusinessGstin,
        locationId: session.activeLocationId,
        locationName: session.activeLocationName,
      },
      memberships: session.memberships,
    });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
