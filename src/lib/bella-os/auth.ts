import crypto from 'crypto';
import { cookies } from 'next/headers';
import { ensureBellaSchema } from './db';
import { bellaUserEnabled } from './demo';
import { assertPermission, AuthorizationError, type BellaPermission, type BellaRole } from './rbac';

export const SESSION_COOKIE_NAME = 'bella_os_session';
const SESSION_TTL_HOURS = 12;

export function hashPassword(password: string): string {
  if (password.length < 10) {
    throw new Error('Password must be at least 10 characters');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export interface SessionContext {
  tokenHash: string;
  userId: string;
  email: string;
  fullName: string;
  activeBusinessId: string;
  activeBusinessName: string;
  activeBusinessSlug: string;
  activeIndustryPack: string;
  activeBusinessIsDemo: boolean;
  activeBusinessGstin: string | null;
  activeBusinessStateCode: string;
  activeLocationId: string;
  activeLocationName: string;
  role: BellaRole;
  memberships: Array<{
    businessId: string;
    businessName: string;
    businessSlug: string;
    industryPack: string;
    isDemo: boolean;
    role: BellaRole;
  }>;
}

export async function createSession(userId: string, businessId: string, locationId?: string | null): Promise<{ token: string; expiresAt: string }> {
  const db = await ensureBellaSchema();
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_HOURS * 60 * 60 * 1000).toISOString();

  await db.execute({
    sql: `INSERT INTO sessions (token_hash, user_id, active_business_id, active_location_id, expires_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [tokenHash, userId, businessId, locationId ?? null, expiresAt, now.toISOString()],
  });

  return { token, expiresAt };
}

export async function revokeSession(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const db = await ensureBellaSchema();
  await db.execute({
    sql: 'DELETE FROM sessions WHERE token_hash = ?',
    args: [hashSessionToken(rawToken)],
  });
}

export async function resolveSessionByToken(rawToken: string | undefined): Promise<SessionContext | null> {
  if (!rawToken) return null;
  const db = await ensureBellaSchema();
  const tokenHash = hashSessionToken(rawToken);
  const res = await db.execute({
    sql: `SELECT s.token_hash, s.user_id, s.active_business_id, s.active_location_id, s.expires_at,
                 u.email, u.full_name, u.is_active as user_active,
                 b.name as biz_name, b.slug as biz_slug, b.industry_pack, b.is_demo, b.gstin, b.state_code as biz_state_code,
                 m.role, m.default_location_id, m.is_active as mem_active
          FROM sessions s
          JOIN users u ON u.id = s.user_id
          JOIN memberships m ON m.user_id = s.user_id AND m.business_id = s.active_business_id
          JOIN businesses b ON b.id = s.active_business_id
          WHERE s.token_hash = ?`,
    args: [tokenHash],
  });

  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  if (Number(row.user_active) !== 1 || Number(row.mem_active) !== 1 || !bellaUserEnabled(String(row.user_id))) return null;
  if (new Date(String(row.expires_at)).getTime() <= Date.now()) {
    await db.execute({ sql: 'DELETE FROM sessions WHERE token_hash = ?', args: [tokenHash] });
    return null;
  }

  const businessId = String(row.active_business_id);
  const locIdCandidate = row.active_location_id ?? row.default_location_id;
  let locRes = locIdCandidate
    ? await db.execute({
        sql: 'SELECT id, name FROM locations WHERE id = ? AND business_id = ?',
        args: [String(locIdCandidate), businessId],
      })
    : { rows: [] };
  if (locRes.rows.length === 0) {
    locRes = await db.execute({
      sql: 'SELECT id, name FROM locations WHERE business_id = ? ORDER BY is_default DESC, created_at ASC LIMIT 1',
      args: [businessId],
    });
  }
  const activeLocationId = String(locRes.rows[0]?.id ?? '');
  const activeLocationName = String(locRes.rows[0]?.name ?? 'Main Location');

  const memRes = await db.execute({
    sql: `SELECT b.id, b.name, b.slug, b.industry_pack, b.is_demo, m.role
          FROM memberships m
          JOIN businesses b ON b.id = m.business_id
          WHERE m.user_id = ? AND m.is_active = 1
          ORDER BY b.created_at ASC`,
    args: [String(row.user_id)],
  });

  return {
    tokenHash,
    userId: String(row.user_id),
    email: String(row.email),
    fullName: String(row.full_name),
    activeBusinessId: businessId,
    activeBusinessName: String(row.biz_name),
    activeBusinessSlug: String(row.biz_slug),
    activeIndustryPack: String(row.industry_pack),
    activeBusinessIsDemo: Number(row.is_demo) === 1,
    activeBusinessGstin: row.gstin ? String(row.gstin) : null,
    activeBusinessStateCode: String(row.biz_state_code),
    activeLocationId,
    activeLocationName,
    role: String(row.role) as BellaRole,
    memberships: memRes.rows.map((m) => ({
      businessId: String(m.id),
      businessName: String(m.name),
      businessSlug: String(m.slug),
      industryPack: String(m.industry_pack),
      isDemo: Number(m.is_demo) === 1,
      role: String(m.role) as BellaRole,
    })),
  };
}

export async function getRequestSession(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveSessionByToken(raw);
}

export async function requireSession(): Promise<SessionContext> {
  const session = await getRequestSession();
  if (!session) {
    throw new AuthorizationError('Authentication required', 401);
  }
  return session;
}

export async function requirePermission(permission: BellaPermission): Promise<SessionContext> {
  const session = await requireSession();
  assertPermission(session.role, permission);
  return session;
}

export function buildSessionCookieOptions(expiresAt: string) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production' && process.env.BELLA_OS_ALLOW_INSECURE_COOKIE !== '1',
    path: '/',
    expires: new Date(expiresAt),
  };
}

export async function writeAuditEvent(params: {
  businessId?: string | null;
  actorUserId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  detail?: Record<string, unknown>;
}): Promise<void> {
  const db = await ensureBellaSchema();
  await db.execute({
    sql: `INSERT INTO audit_events (id, business_id, actor_user_id, action, target_type, target_id, detail_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      `aud_${crypto.randomUUID()}`,
      params.businessId ?? null,
      params.actorUserId ?? null,
      params.action,
      params.targetType,
      params.targetId,
      JSON.stringify(params.detail ?? {}),
      new Date().toISOString(),
    ],
  });
}
