import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { getDbStatusInfo } from '@/lib/os-db/client';
import { can, ROLE_PERMISSIONS } from '@/lib/os-db/permissions';
import {
  getBusinessProfile,
  getDataReadiness,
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
  const auth = await requireAdmin('dashboard.read');
  if ('response' in auth) return auth.response;

  try {
    const allowed = (permission: Parameters<typeof can>[1]) => can(auth.session.role, permission);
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
      dataReadiness,
    ] = await Promise.all([
      allowed('catalog.read') ? listProducts() : [],
      allowed('sales.read') ? listInvoices({ limit: 300 }) : [],
      allowed('parties.read') ? listParties() : [],
      allowed('purchases.read') ? listPurchases() : [],
      allowed('reports.read') || allowed('purchases.read') ? listExpenses() : [],
      allowed('payments.record') || allowed('reports.read') ? listPayments() : [],
      allowed('sales.create') || allowed('business.settings') || allowed('reports.read') || allowed('site.read') ? getBusinessProfile() : null,
      allowed('site.read') ? getStorefrontCms() : null,
      allowed('team.manage') ? listUsers() : [],
      getDataReadiness(),
    ]);

    return NextResponse.json({
      user: auth.session,
      permissions: ROLE_PERMISSIONS[auth.session.role],
      dbStatus: getDbStatusInfo(),
      products: allowed('catalog.cost') ? products : products.map((product) => ({ ...product, cost_price: 0 })),
      invoices,
      parties,
      purchases,
      expenses,
      payments,
      businessProfile,
      storefrontCms,
      users,
      dataReadiness,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load OS data' },
      { status: 500 }
    );
  }
}
