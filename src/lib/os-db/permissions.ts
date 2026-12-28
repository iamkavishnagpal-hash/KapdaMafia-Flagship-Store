export const OS_ROLES = [
  'owner', 'manager', 'cashier', 'accountant', 'stock',
  'fulfillment', 'marketer', 'website_editor', 'auditor',
] as const;

export type OsRole = (typeof OS_ROLES)[number];
export type OsPermission =
  | 'dashboard.read' | 'catalog.read' | 'catalog.cost' | 'catalog.write' | 'stock.adjust'
  | 'sales.read' | 'sales.create' | 'orders.update'
  | 'parties.read' | 'parties.write' | 'payments.record'
  | 'purchases.read' | 'purchases.write' | 'reports.read'
  | 'site.read' | 'site.draft' | 'site.publish'
  | 'business.settings' | 'team.manage' | 'media.upload';

const ALL: OsPermission[] = [
  'dashboard.read', 'catalog.read', 'catalog.cost', 'catalog.write', 'stock.adjust',
  'sales.read', 'sales.create', 'orders.update', 'parties.read',
  'parties.write', 'payments.record', 'purchases.read', 'purchases.write',
  'reports.read', 'site.read', 'site.draft', 'site.publish',
  'business.settings', 'team.manage', 'media.upload',
];

export const ROLE_PERMISSIONS: Record<OsRole, readonly OsPermission[]> = {
  owner: ALL,
  manager: ALL.filter((permission) => permission !== 'team.manage' && permission !== 'site.publish' && permission !== 'catalog.write'),
  cashier: ['dashboard.read', 'catalog.read', 'sales.read', 'sales.create', 'parties.read'],
  accountant: ['dashboard.read', 'catalog.read', 'catalog.cost', 'sales.read', 'parties.read', 'payments.record', 'purchases.read', 'purchases.write', 'reports.read'],
  stock: ['dashboard.read', 'catalog.read', 'catalog.cost', 'stock.adjust', 'purchases.read'],
  fulfillment: ['dashboard.read', 'catalog.read', 'sales.read', 'orders.update'],
  marketer: ['dashboard.read', 'catalog.read', 'site.read', 'site.draft', 'media.upload'],
  website_editor: ['dashboard.read', 'catalog.read', 'site.read', 'site.draft', 'media.upload'],
  auditor: ['dashboard.read', 'catalog.read', 'catalog.cost', 'sales.read', 'parties.read', 'purchases.read', 'reports.read', 'site.read'],
};

export function isOsRole(value: unknown): value is OsRole {
  return typeof value === 'string' && OS_ROLES.some((role) => role === value);
}

export function can(role: OsRole, permission: OsPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
