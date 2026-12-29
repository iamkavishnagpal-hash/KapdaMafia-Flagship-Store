export const ALL_PERMISSIONS = [
  'dashboard.view',
  'orders.view',
  'orders.edit',
  'orders.refund',
  'pos.access',
  'products.view',
  'products.edit',
  'products.delete',
  'inventory.adjust',
  'customers.view',
  'customers.edit',
  'discounts.manage',
  'analytics.view',
  'reports.export',
  'online_store.edit',
  'channels.manage',
  'assistant.use',
  'staff.manage',
  'settings.manage',
  'hr.manage',
  'accounting.manage',
  'migration.manage',
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

export const PERMISSION_GROUPS: Array<{
  group: string;
  items: Array<{ key: PermissionKey; label: string }>;
}> = [
  {
    group: 'Home & Analytics',
    items: [
      { key: 'dashboard.view', label: 'View Owner Cockpit & KPIs' },
      { key: 'analytics.view', label: 'View P&L, GSTR-1 & GSTR-3B Reports' },
      { key: 'reports.export', label: 'Export CA Sales CSV & Catalog Excel' },
    ],
  },
  {
    group: 'Orders & POS Billing',
    items: [
      { key: 'pos.access', label: 'Use POS & GST Billing Counter' },
      { key: 'orders.view', label: 'View Orders & Invoices' },
      { key: 'orders.edit', label: 'Fulfill Orders, Add Tracking & Collect Dues' },
      { key: 'orders.refund', label: 'Process Returns, Credit Notes & Refunds' },
    ],
  },
  {
    group: 'Products & Inventory',
    items: [
      { key: 'products.view', label: 'View Products, Collections & Stock' },
      { key: 'products.edit', label: 'Create/Edit Products, Collections & Bulk Import' },
      { key: 'products.delete', label: 'Delete Products & Collections' },
      { key: 'inventory.adjust', label: 'Adjust Stock & Record Purchase Bills' },
    ],
  },
  {
    group: 'Customers & Marketing',
    items: [
      { key: 'customers.view', label: 'View Customers, Parties & Khata' },
      { key: 'customers.edit', label: 'Create Parties & Record Khata Payments' },
      { key: 'discounts.manage', label: 'Manage Discount Codes, Gift Cards & Abandoned Checkouts' },
    ],
  },
  {
    group: 'Online Store, Channels & AI',
    items: [
      { key: 'online_store.edit', label: 'Edit Storefront Theme, Hero & CMS' },
      { key: 'channels.manage', label: 'Manage Amazon, Flipkart, Meesho & WhatsApp' },
      { key: 'assistant.use', label: 'Use AI Business Assistant' },
    ],
  },
  {
    group: 'Administration',
    items: [
      { key: 'accounting.manage', label: 'Double-Entry Accounting, Journals & Trial Balance' },
      { key: 'hr.manage', label: 'Employee HR, Attendance, Leaves & Payroll' },
      { key: 'migration.manage', label: 'Data Import & Migration Centre (myBillBook / Vyapar)' },
      { key: 'staff.manage', label: 'Manage Roles, Staff Permissions & Audit Logs' },
      { key: 'settings.manage', label: 'Edit GSTIN, Shipping Zones & Store Settings' },
    ],
  },
];

export function hasPermission(permissions: string[] | undefined, key: PermissionKey): boolean {
  if (!permissions) return false;
  return permissions.includes(key);
}
