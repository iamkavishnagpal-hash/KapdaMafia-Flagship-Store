'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  FileText,
  ShoppingBag,
  Package,
  Users,
  Wallet,
  BarChart3,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  AlertTriangle,
  Database,
} from 'lucide-react';
import AdminLogin from './AdminLogin';
import PosBillingView from './PosBillingView';
import InvoicesView from './InvoicesView';
import OrdersView from './OrdersView';
import ProductsCmsView from './ProductsCmsView';
import PartiesView from './PartiesView';
import PurchasesExpensesView from './PurchasesExpensesView';
import ReportsView from './ReportsView';
import StorefrontCmsView from './StorefrontCmsView';
import TeamAccessView from './TeamAccessView';
import type {
  BusinessProfileSettings,
  DataReadiness,
  OsExpense,
  OsInvoice,
  OsParty,
  OsPayment,
  OsProduct,
  OsPurchase,
  StorefrontCmsSettings,
  OsUser,
} from '@/lib/os-db/types';
import type { OsPermission } from '@/lib/os-db/permissions';

type TabKey =
  | 'overview'
  | 'pos'
  | 'invoices'
  | 'orders'
  | 'products'
  | 'parties'
  | 'purchases'
  | 'reports'
  | 'settings'
  | 'team';

interface BootstrapData {
  user: { name: string; email: string; role: string };
  permissions: OsPermission[];
  dbStatus: { driver: string; persistent: boolean; label: string };
  products: OsProduct[];
  invoices: OsInvoice[];
  parties: OsParty[];
  purchases: OsPurchase[];
  expenses: OsExpense[];
  payments: OsPayment[];
  businessProfile: BusinessProfileSettings | null;
  storefrontCms: StorefrontCmsSettings | null;
  users: OsUser[];
  dataReadiness: DataReadiness;
}

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; permission: OsPermission }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, permission: 'dashboard.read' },
  { key: 'pos', label: 'POS & GST Billing', icon: Receipt, permission: 'sales.create' },
  { key: 'invoices', label: 'Sales & Invoices', icon: FileText, permission: 'sales.read' },
  { key: 'orders', label: 'Online Orders', icon: ShoppingBag, permission: 'sales.read' },
  { key: 'products', label: 'Products & Catalog', icon: Package, permission: 'catalog.write' },
  { key: 'parties', label: 'Parties & Khata', icon: Users, permission: 'parties.read' },
  { key: 'purchases', label: 'Purchases & Expenses', icon: Wallet, permission: 'purchases.read' },
  { key: 'reports', label: 'Reports & GSTR-1', icon: BarChart3, permission: 'reports.read' },
  { key: 'settings', label: 'Website Studio & Settings', icon: Settings, permission: 'site.read' },
  { key: 'team', label: 'Team & Access', icon: Users, permission: 'team.manage' },
];

export default function AdminShell({ initialAuthenticated }: { initialAuthenticated: boolean }) {
  const [authed, setAuthed] = useState(initialAuthenticated);
  const [tab, setTab] = useState<TabKey>('overview');
  const [mobileNav, setMobileNav] = useState(false);
  const [data, setData] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState(initialAuthenticated);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/bootstrap', { cache: 'no-store' });
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as BootstrapData;
        setData(json);
        setAuthed(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    const timer = setTimeout(() => { void loadData(); }, 0);
    return () => clearTimeout(timer);
  }, [authed, loadData]);

  async function handleLogout() {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthed(false);
    setData(null);
  }

  if (!authed) {
    return <AdminLogin onSuccess={() => setAuthed(true)} />;
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-[#08080a] text-white flex items-center justify-center text-sm">
        Opening BELLA Business OS…
      </div>
    );
  }

  if (!data) {
    return <AdminLogin onSuccess={() => setAuthed(true)} />;
  }

  const today = new Date().toISOString().slice(0, 10);
  const todaySales = data.invoices
    .filter((i) => i.doc_type === 'tax_invoice' && i.created_at.startsWith(today))
    .reduce((s, i) => s + i.grand_total, 0);
  const totalSales = data.invoices
    .filter((i) => i.doc_type === 'tax_invoice')
    .reduce((s, i) => s + i.grand_total, 0);
  const pendingOrders = data.invoices.filter(
    (i) => i.source === 'online' && ['pending', 'confirmed', 'packed'].includes(i.fulfillment_status)
  );
  const toCollect = data.parties.reduce((s, p) => (p.balance > 0 ? s + p.balance : s), 0);
  const lowStockItems = data.products.flatMap((p) =>
    Object.entries(p.stock || {})
      .filter(([, count]) => count <= p.low_stock_threshold)
      .map(([size, count]) => ({ id: p.id, name: p.name, size, count }))
  );
  const can = (permission: OsPermission) => data.permissions.includes(permission);

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f4f4f5] flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[#232329] bg-[#111114]">
        <div className="font-bold tracking-[0.2em] text-sm text-[#ead5b7]">BELLA <span className="text-white/50 text-[10px]">OS</span></div>
        <button aria-label={mobileNav ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileNav} onClick={() => setMobileNav(!mobileNav)} className="p-2 text-white">
          {mobileNav ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          mobileNav ? 'flex flex-col' : 'hidden'
        } md:flex md:w-64 md:flex-col md:sticky md:top-0 md:h-screen md:shrink-0 border-r border-[#232329] bg-[#0c0c0f] z-40`}
      >
        <div className="p-5 border-b border-[#232329] space-y-5">
          <div className="flex items-center gap-3">
            <div aria-hidden="true" className="h-10 w-10 shrink-0 border border-[#bba27f]/50 bg-[#d9c5a5]/10 text-[#ead5b7] flex items-center justify-center font-serif text-2xl">B</div>
            <div>
              <h1 className="text-lg font-semibold tracking-[0.24em] text-[#f3e9d9] leading-none">BELLA</h1>
              <p className="text-[9px] uppercase tracking-[0.22em] text-[#a99b88] mt-1.5">Business OS</p>
            </div>
          </div>
          <div className="border-l border-[#bba27f]/50 pl-3">
            <p className="text-[9px] uppercase tracking-[0.19em] text-[#88888f]">Current workspace</p>
            <p className="text-xs font-semibold text-white mt-1">Kapda Mafia × Shoes Mafia</p>
            <p className="text-[10px] text-[#88888f] mt-1 truncate">{data.user.name} · {data.user.role.replace('_', ' ')}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.filter((item) => can(item.permission)).map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  setTab(item.key);
                  setMobileNav(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#dc2626] text-white font-semibold'
                    : 'text-[#a1a1aa] hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.key === 'orders' && pendingOrders.length > 0 && (
                  <span className="ml-auto bg-white text-black text-[10px] font-bold px-1.5 py-0.5">
                    {pendingOrders.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#232329] space-y-2 text-xs">
          <a
            href="/store/clothing"
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center justify-between px-3 py-2 border border-[#27272a] text-[#e4e4e7] hover:border-white"
          >
            <span>Live Storefront</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-[#a1a1aa] hover:text-red-400 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full">
        {/* Persistence Notice if ephemeral */}
        {!data.dbStatus.persistent && (
          <div className="mb-5 bg-amber-950/40 border border-amber-800/60 text-amber-200 px-4 py-2.5 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                <strong>Storage Notice:</strong> {data.dbStatus.label}
              </span>
            </div>
          </div>
        )}

        {(!data.dataReadiness.catalog || !data.dataReadiness.tax || !data.dataReadiness.accounting) && (
          <div role="status" className="mb-5 border border-[#8b754c]/50 bg-[#2c2418] text-[#ecd8ae] px-4 py-3 text-xs leading-relaxed">
            <strong className="block text-[10px] uppercase tracking-[0.16em] mb-1">Data verification required</strong>
            Catalog stock, legal/GST profile and accounting figures are not reconciled. Review imported records before using POS, filing reports or treating valuations as real.
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold text-white tracking-tight">Business overview</h2>
                <p className="text-xs text-[#a1a1aa]">
                  Storefront, counter sales and operations in one workspace
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {can('sales.create') && <button
                  onClick={() => setTab('pos')}
                  className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold px-4 py-2.5 cursor-pointer"
                >
                  + New GST Bill (POS)
                </button>}
                {can('catalog.write') && <button
                  onClick={() => setTab('products')}
                  className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-4 py-2.5 cursor-pointer"
                >
                  + Publish Product
                </button>}
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {can('sales.read') && <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Today&apos;s Sales</p>
                <p className="text-2xl font-black text-white mt-1 tabular-nums">
                  ₹{todaySales.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-[#71717a] mt-1">Total: ₹{totalSales.toLocaleString('en-IN')}</p>
              </div>}
              {can('parties.read') && <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">To Collect (Khata)</p>
                <p className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
                  ₹{toCollect.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-[#71717a] mt-1">{data.parties.length} active parties</p>
              </div>}
              {can('sales.read') && <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Pending Online Orders</p>
                <p className="text-2xl font-black text-amber-300 mt-1 tabular-nums">{pendingOrders.length}</p>
                <p className="text-[11px] text-[#71717a] mt-1">Ready for pack & dispatch</p>
              </div>}
              {can('catalog.read') && <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Live Catalog</p>
                <p className="text-2xl font-black text-white mt-1 tabular-nums">
                  {data.products.filter((p) => p.status === 'published').length} / {data.products.length}
                </p>
                <p className="text-[11px] text-[#71717a] mt-1">Published catalog records · stock unverified</p>
              </div>}
            </div>

            {/* Low Stock + Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {can('catalog.read') &&
              <div className="bg-[#111114] border border-[#232329] p-4">
                <div className="flex items-center justify-between border-b border-[#232329] pb-2.5 mb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    {data.dataReadiness.catalog ? `Low Stock Alerts (${lowStockItems.length})` : 'Stock alerts pending verification'}
                  </h3>
                  <button onClick={() => setTab(can('catalog.write') ? 'products' : 'overview')} disabled={!can('catalog.write')} className="text-[11px] text-[#a1a1aa] hover:text-white cursor-pointer disabled:opacity-50">
                    Manage →
                  </button>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {!data.dataReadiness.catalog ? <p className="text-[#a1a1aa] py-5">Reconcile opening stock before low-stock alerts are used for replenishment.</p> : lowStockItems.slice(0, 12).map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center border-b border-[#1e1e24] pb-1.5">
                      <span className="text-[#e4e4e7]">
                        {item.name} <strong className="text-[#a1a1aa]">({item.size})</strong>
                      </span>
                      <span className={item.count === 0 ? 'text-red-400 font-bold' : 'text-amber-300 font-bold'}>
                        {item.count === 0 ? 'OUT OF STOCK' : `${item.count} left`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>}

              {can('sales.read') && <div className="bg-[#111114] border border-[#232329] p-4">
                <div className="flex items-center justify-between border-b border-[#232329] pb-2.5 mb-3">
                  <h3 className="text-sm font-bold text-white">Recent Invoices & Online Orders</h3>
                  <button onClick={() => setTab('invoices')} className="text-[11px] text-[#a1a1aa] hover:text-white cursor-pointer">
                    View all →
                  </button>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {data.invoices.length === 0 ? (
                    <p className="text-[#71717a] py-6 text-center">
                      No bills yet. Create a POS bill or place an order on the storefront.
                    </p>
                  ) : (
                    data.invoices.slice(0, 8).map((inv) => (
                      <div key={inv.id} className="flex justify-between items-center border-b border-[#1e1e24] pb-1.5">
                        <div>
                          <span className="font-bold text-white">{inv.invoice_no}</span>
                          <span className="text-[#71717a] ml-2 uppercase text-[10px]">{inv.source}</span>
                          <div className="text-[11px] text-[#a1a1aa]">{inv.customer_name}</div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-bold text-white">₹{inv.grand_total.toLocaleString('en-IN')}</div>
                          <div className="text-[10px] uppercase text-emerald-400">{inv.payment_status}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>}
            </div>
          </div>
        )}

        {tab === 'pos' && can('sales.create') && data.businessProfile && (
          <PosBillingView
            products={data.products}
            parties={data.parties}
            profile={data.businessProfile}
            onRefresh={loadData}
          />
        )}
        {tab === 'invoices' && can('sales.read') && data.businessProfile && (
          <InvoicesView invoices={data.invoices} profile={data.businessProfile} onRefresh={loadData} />
        )}
        {tab === 'orders' && can('sales.read') && data.businessProfile && (
          <OrdersView invoices={data.invoices} profile={data.businessProfile} onRefresh={loadData} />
        )}
        {tab === 'products' && can('catalog.write') && <ProductsCmsView products={data.products} onRefresh={loadData} />}
        {tab === 'parties' && can('parties.read') && (
          <PartiesView parties={data.parties} payments={data.payments} onRefresh={loadData} />
        )}
        {tab === 'purchases' && can('purchases.read') && (
          <PurchasesExpensesView
            purchases={data.purchases}
            expenses={data.expenses}
            products={data.products}
            parties={data.parties}
            onRefresh={loadData}
          />
        )}
        {tab === 'reports' && can('reports.read') && (
          <ReportsView
            invoices={data.invoices}
            products={data.products}
            purchases={data.purchases}
            expenses={data.expenses}
            readiness={data.dataReadiness}
          />
        )}
        {tab === 'settings' && can('site.read') && data.storefrontCms && data.businessProfile && (
          <StorefrontCmsView cms={data.storefrontCms} profile={data.businessProfile} onRefresh={loadData}
            canDraft={can('site.draft')} canPublish={data.user.role === 'owner' && can('site.publish')}
            canManageBusiness={can('business.settings')} />
        )}
        {tab === 'team' && can('team.manage') && <TeamAccessView users={data.users} onRefresh={loadData} />}
      </main>
    </div>
  );
}
