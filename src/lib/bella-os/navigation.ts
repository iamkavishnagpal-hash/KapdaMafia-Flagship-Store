import type { BellaPermission } from './rbac';

interface BellaModule {
  id: string;
  title: string;
  href: string;
  icon: string;
  category: 'Operations' | 'Intelligence' | 'Governance';
  permission: BellaPermission;
}

export const OS_MODULES: BellaModule[] = [
  { id: 'overview', title: 'Overview', href: '/os/overview', icon: 'LayoutDashboard', category: 'Operations', permission: 'business:read' },
  { id: 'pos', title: 'Point of sale', href: '/os/pos', icon: 'CreditCard', category: 'Operations', permission: 'pos:sell' },
  { id: 'orders', title: 'Orders', href: '/os/orders', icon: 'ShoppingBag', category: 'Operations', permission: 'invoice:read' },
  { id: 'products', title: 'Products', href: '/os/products', icon: 'Shirt', category: 'Operations', permission: 'catalog:read' },
  { id: 'inventory', title: 'Inventory', href: '/os/inventory', icon: 'Boxes', category: 'Operations', permission: 'inventory:read' },
  { id: 'returns', title: 'Returns & shifts', href: '/os/returns', icon: 'RotateCcw', category: 'Operations', permission: 'pos:sell' },
  { id: 'jarvis', title: 'BELLA', href: '/os/jarvis', icon: 'Bot', category: 'Intelligence', permission: 'reports:read' },
  { id: 'customers', title: 'Customers & suppliers', href: '/os/customers', icon: 'Users', category: 'Intelligence', permission: 'accounting:read' },
  { id: 'analytics', title: 'Analytics', href: '/os/analytics', icon: 'BarChart3', category: 'Intelligence', permission: 'reports:read' },
  { id: 'audit', title: 'Audit logs', href: '/os/audit', icon: 'ShieldAlert', category: 'Governance', permission: 'audit:read' },
  { id: 'settings', title: 'Settings', href: '/os/settings', icon: 'Settings', category: 'Governance', permission: 'backup:manage' },
];
