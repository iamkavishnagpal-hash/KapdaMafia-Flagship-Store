import { NextResponse } from 'next/server';
import { getBusinessProfile, getStorefrontCms, listProducts } from '@/lib/os-db/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [products, cms, profile] = await Promise.all([
      listProducts({ publishedOnly: true }),
      getStorefrontCms(),
      getBusinessProfile(),
    ]);
    return NextResponse.json({
      products,
      cms,
      store: {
        trade_name: profile.trade_name,
        address: cms.store_address || profile.address,
        hours: cms.store_hours,
        email: cms.support_email || profile.email,
        whatsapp: cms.support_whatsapp || profile.whatsapp,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load catalog' },
      { status: 500 }
    );
  }
}
