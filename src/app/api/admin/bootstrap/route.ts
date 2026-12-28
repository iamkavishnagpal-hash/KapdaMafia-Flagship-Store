import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { getDbStatusInfo } from '@/lib/os-db/client';
import {
  getBusinessProfile,
  getStorefrontCms,
  listExpenses,
  listInvoices,
  listParties,
  listPayments,
  listProducts,
  listPurchases,
  listUsers,
} from '@/lib/os-db/repository';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if ('response' in auth) return auth.response;

  try {
    const [
      products,
      invoices,
      parties,
      purchases,
      expenses,
      payments,
      businessProfile,
      storefrontCms,
      users,
    ] = await Promise.all([
      listProducts(),
      listInvoices({ limit: 300 }),
      listParties(),
      listPurchases(),
      listExpenses(),
      listPayments(),
      getBusinessProfile(),
      getStorefrontCms(),
      listUsers(),
    ]);

    return NextResponse.json({
      user: auth.session,
      dbStatus: getDbStatusInfo(),
      products,
      invoices,
      parties,
      purchases,
      expenses,
      payments,
      businessProfile,
      storefrontCms,
      users,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load OS data' },
      { status: 500 }
    );
  }
}
