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
  Globe,
  MessageCircle,
  Bot,
  ShieldCheck,
  Layers,
  Tag,
  Warehouse,
  BookOpen,
  UserCheck,
  FileSpreadsheet,
} from 'lucide-react';
import { hasPermission, type PermissionKey } from '@/lib/os-db/permissions';
import AdminLogin from './AdminLogin';
import PosBillingView from './PosBillingView';
import InvoicesView from './InvoicesView';
import OrdersView from './OrdersView';
import ProductsCmsView from './ProductsCmsView';
import CollectionsView from './CollectionsView';
import DiscountsView from './DiscountsView';
import PartiesView from './PartiesView';
import PurchasesExpensesView from './PurchasesExpensesView';
import ReportsView from './ReportsView';
import StorefrontCmsView from './StorefrontCmsView';
import ChannelsView from './ChannelsView';
import WhatsAppView from './WhatsAppView';
import AssistantView from './AssistantView';
import StaffAuditView from './StaffAuditView';
import WarehousesPoView from './WarehousesPoView';
import AccountingView from './AccountingView';
import HrPayrollView from './HrPayrollView';
import MigrationCentreView from './MigrationCentreView';
import type {
  BusinessProfileSettings,
  OsAbandonedCheckout,
  OsCollection,
  OsDiscount,
  OsExpense,
  OsGiftCard,
  OsInvoice,
  OsParty,
  OsPayment,
  OsProduct,
  OsPurchase,
  OsRole,
  ShippingZoneSettings,
  StorefrontCmsSettings,
} from '@/lib/os-db/types';

type TabKey =
  | 'overview'
  | 'pos'
  | 'invoices'
  | 'orders'
  | 'products'
  | 'collections'
  | 'discounts'
  | 'parties'
  | 'purchases'
  | 'warehouses'
  | 'accounting'
  | 'hr'
  | 'migration'
  | 'reports'
  | 'channels'
  | 'whatsapp'
  | 'assistant'
  | 'security'
  | 'settings';

interface BootstrapData {
  user: { name: string; email: string; role: string };
  permissions: string[];
  dbStatus: { driver: string; persistent: boolean; label: string };
  products: OsProduct[];
  invoices: OsInvoice[];
  parties: OsParty[];
  purchases: OsPurchase[];
  expenses: OsExpense[];
  payments: OsPayment[];
  roles: OsRole[];
  collections: OsCollection[];
  discounts: OsDiscount[];
  giftCards: OsGiftCard[];
  abandonedCheckouts: OsAbandonedCheckout[];
  shippingZones: ShippingZoneSettings;
  businessProfile: BusinessProfileSettings;
  storefrontCms: StorefrontCmsSettings;
}

const NAV_ITEMS: Array<{
  key: TabKey;
  label: string;
  permission: PermissionKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'overview', label: 'Overview', permission: 'dashboard.view', icon: LayoutDashboard },
  { key: 'pos', label: 'POS & GST Billing', permission: 'pos.access', icon: Receipt },
  { key: 'invoices', label: 'Sales & Invoices', permission: 'orders.view', icon: FileText },
  { key: 'orders', label: 'Omnichannel Orders', permission: 'orders.view', icon: ShoppingBag },
  { key: 'products', label: 'Products & Catalog', permission: 'products.view', icon: Package },
  { key: 'collections', label: 'Collections', permission: 'products.view', icon: Layers },
  { key: 'discounts', label: 'Discounts & Gift Cards', permission: 'discounts.manage', icon: Tag },
  { key: 'parties', label: 'Parties & Khata', permission: 'customers.view', icon: Users },
  { key: 'purchases', label: 'Purchases & Expenses', permission: 'inventory.adjust', icon: Wallet },
  { key: 'warehouses', label: 'Warehouses, PO & Shifts', permission: 'inventory.adjust', icon: Warehouse },
  { key: 'accounting', label: 'Accounting & Ledger', permission: 'accounting.manage', icon: BookOpen },
  { key: 'hr', label: 'HR & Payroll', permission: 'hr.manage', icon: UserCheck },
  { key: 'migration', label: 'Data Migration Centre', permission: 'migration.manage', icon: FileSpreadsheet },
  { key: 'reports', label: 'Reports & GSTR-1', permission: 'analytics.view', icon: BarChart3 },
  { key: 'channels', label: 'Channels & Sync', permission: 'channels.manage', icon: Globe },
  { key: 'whatsapp', label: 'WhatsApp Commerce', permission: 'channels.manage', icon: MessageCircle },
  { key: 'assistant', label: 'AI Assistant', permission: 'assistant.use', icon: Bot },
  { key: 'security', label: 'Roles, Staff & Audit', permission: 'staff.manage', icon: ShieldCheck },
  { key: 'settings', label: 'Storefront & Settings', permission: 'online_store.edit', icon: Settings },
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
    if (authed) {
      loadData();
    }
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
        Loading Kapda Mafia Live OS…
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

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f4f4f5] flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[#232329] bg-[#111114]">
        <div className="font-bold tracking-wider text-sm">KAPDA MAFIA OS</div>
        <button onClick={() => setMobileNav(!mobileNav)} className="p-1.5 text-white">
          {mobileNav ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          mobileNav ? 'flex flex-col' : 'hidden'
        } md:flex md:w-64 md:flex-col md:sticky md:top-0 md:h-screen md:shrink-0 border-r border-[#232329] bg-[#0c0c0f] z-40`}
      >
        <div className="p-5 border-b border-[#232329]">
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#dc2626] font-bold">
            Live Retail & Billing OS
          </p>
          <h1 className="text-base font-black tracking-tight text-white mt-0.5">
            KAPDA MAFIA × SHOES
          </h1>
          <p className="text-[11px] text-[#71717a] mt-1 truncate">{data.user.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.filter((item) => hasPermission(data.permissions, item.permission)).map((item) => {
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

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black text-white tracking-tight">Owner Cockpit</h2>
                <p className="text-xs text-[#a1a1aa]">
                  Unified Shopify Storefront Control + MyBillBook GST Billing & Khata
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setTab('pos')}
                  className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-bold px-4 py-2.5 cursor-pointer"
                >
                  + New GST Bill (POS)
                </button>
                <button
                  onClick={() => setTab('products')}
                  className="bg-[#1c1c21] hover:bg-[#27272a] border border-[#27272a] text-white text-xs font-semibold px-4 py-2.5 cursor-pointer"
                >
                  + Publish Product
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Today&apos;s Sales</p>
                <p className="text-2xl font-black text-white mt-1 tabular-nums">
                  ₹{todaySales.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-[#71717a] mt-1">Total: ₹{totalSales.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">To Collect (Khata)</p>
                <p className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
                  ₹{toCollect.toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-[#71717a] mt-1">{data.parties.length} active parties</p>
              </div>
              <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Pending Online Orders</p>
                <p className="text-2xl font-black text-amber-300 mt-1 tabular-nums">{pendingOrders.length}</p>
                <p className="text-[11px] text-[#71717a] mt-1">Ready for pack & dispatch</p>
              </div>
              <div className="bg-[#111114] border border-[#232329] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">Live Catalog</p>
                <p className="text-2xl font-black text-white mt-1 tabular-nums">
                  {data.products.filter((p) => p.status === 'published').length} / {data.products.length}
                </p>
                <p className="text-[11px] text-[#71717a] mt-1">Published SKUs on storefront</p>
              </div>
            </div>

            {/* Channel-wise Sales Breakdown */}
            <div className="bg-[#111114] border border-[#232329] p-4">
              <div className="flex items-center justify-between border-b border-[#232329] pb-2.5 mb-3">
                <h3 className="text-sm font-bold text-white">Channel-wise Sales (Omnichannel)</h3>
                <button onClick={() => setTab('channels')} className="text-[11px] text-[#a1a1aa] hover:text-white cursor-pointer">
                  Manage Channels →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                {[
                  ['pos', 'Store POS'],
                  ['online', 'Website'],
                  ['amazon', 'Amazon'],
                  ['flipkart', 'Flipkart'],
                  ['meesho', 'Meesho'],
                  ['whatsapp', 'WhatsApp'],
                ].map(([src, label]) => {
                  const sum = data.invoices
                    .filter((i) => i.doc_type === 'tax_invoice' && i.source === src)
                    .reduce((s, i) => s + i.grand_total, 0);
                  return (
                    <div key={src} className="bg-[#09090b] border border-[#1e1e24] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[#a1a1aa]">{label}</p>
                      <p className="text-base font-bold text-white mt-1 tabular-nums">
                        ₹{sum.toLocaleString('en-IN')}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Low Stock + Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-[#111114] border border-[#232329] p-4">
                <div className="flex items-center justify-between border-b border-[#232329] pb-2.5 mb-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    Low Stock Alerts ({lowStockItems.length})
                  </h3>
                  <button onClick={() => setTab('products')} className="text-[11px] text-[#a1a1aa] hover:text-white cursor-pointer">
                    Manage →
                  </button>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {lowStockItems.slice(0, 12).map((item, idx) => (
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
              </div>

              <div className="bg-[#111114] border border-[#232329] p-4">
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
              </div>
            </div>
          </div>
        )}

        {tab === 'pos' && (
          <PosBillingView
            products={data.products}
            parties={data.parties}
            profile={data.businessProfile}
            onRefresh={loadData}
          />
        )}
        {tab === 'invoices' && (
          <InvoicesView invoices={data.invoices} profile={data.businessProfile} onRefresh={loadData} />
        )}
        {tab === 'orders' && (
          <OrdersView invoices={data.invoices} profile={data.businessProfile} onRefresh={loadData} />
        )}
        {tab === 'products' && <ProductsCmsView products={data.products} onRefresh={loadData} />}
        {tab === 'collections' && (
          <CollectionsView collections={data.collections || []} products={data.products} onRefresh={loadData} />
        )}
        {tab === 'discounts' && (
          <DiscountsView
            discounts={data.discounts || []}
            giftCards={data.giftCards || []}
            abandonedCheckouts={data.abandonedCheckouts || []}
            onRefresh={loadData}
          />
        )}
        {tab === 'parties' && (
          <PartiesView parties={data.parties} payments={data.payments} onRefresh={loadData} />
        )}
        {tab === 'purchases' && (
          <PurchasesExpensesView
            purchases={data.purchases}
            expenses={data.expenses}
            products={data.products}
            parties={data.parties}
            onRefresh={loadData}
          />
        )}
        {tab === 'warehouses' && (
          <WarehousesPoView products={data.products} parties={data.parties} onRefresh={loadData} />
        )}
        {tab === 'accounting' && <AccountingView />}
        {tab === 'hr' && <HrPayrollView />}
        {tab === 'migration' && <MigrationCentreView onRefresh={loadData} />}
        {tab === 'reports' && (
          <ReportsView
            invoices={data.invoices}
            products={data.products}
            purchases={data.purchases}
            expenses={data.expenses}
          />
        )}
        {tab === 'channels' && <ChannelsView products={data.products} onRefresh={loadData} />}
        {tab === 'whatsapp' && <WhatsAppView products={data.products} />}
        {tab === 'assistant' && <AssistantView />}
        {tab === 'security' && (
          <StaffAuditView currentUserRole={data.user.role} roles={data.roles || []} onRefresh={loadData} />
        )}
        {tab === 'settings' && (
          <StorefrontCmsView
            cms={data.storefrontCms}
            profile={data.businessProfile}
            shippingZones={data.shippingZones}
            onRefresh={loadData}
          />
        )}
      </main>
    </div>
  );
}
