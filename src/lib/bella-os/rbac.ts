export const BELLA_ROLES = ['owner', 'manager', 'cashier', 'accountant', 'stock', 'auditor'] as const;
export type BellaRole = (typeof BELLA_ROLES)[number];

export const BELLA_PERMISSIONS = [
  'business:read',
  'business:create',
  'catalog:read',
  'catalog:write',
  'inventory:read',
  'inventory:adjust',
  'pos:quote',
  'pos:sell',
  'pos:discount_override',
  'invoice:read',
  'returns:write',
  'reports:read',
  'accounting:read',
  'expenses:write',
  'backup:manage',
  'audit:read',
] as const;

export type BellaPermission = (typeof BELLA_PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<BellaRole, readonly BellaPermission[]> = {
  owner: BELLA_PERMISSIONS,
  manager: [
    'business:read',
    'catalog:read',
    'catalog:write',
    'inventory:read',
    'inventory:adjust',
    'pos:quote',
    'pos:sell',
    'pos:discount_override',
    'invoice:read',
    'returns:write',
    'reports:read',
    'accounting:read',
    'expenses:write',
    'audit:read',
  ],
  cashier: ['business:read', 'catalog:read', 'inventory:read', 'pos:quote', 'pos:sell', 'invoice:read'],
  accountant: ['business:read', 'catalog:read', 'inventory:read', 'invoice:read', 'reports:read', 'accounting:read', 'expenses:write', 'audit:read'],
  stock: ['business:read', 'catalog:read', 'catalog:write', 'inventory:read', 'inventory:adjust'],
  auditor: ['business:read', 'catalog:read', 'inventory:read', 'invoice:read', 'reports:read', 'accounting:read', 'audit:read'],
};

export function hasPermission(role: BellaRole, permission: BellaPermission): boolean {
  const allowed = ROLE_PERMISSIONS[role];
  return Array.isArray(allowed) && allowed.includes(permission);
}

export class AuthorizationError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.name = 'AuthorizationError';
    this.status = status;
  }
}

export function assertPermission(role: BellaRole, permission: BellaPermission): void {
  if (!hasPermission(role, permission)) {
    throw new AuthorizationError(`Role "${role}" is not permitted to perform "${permission}"`, 403);
  }
}
