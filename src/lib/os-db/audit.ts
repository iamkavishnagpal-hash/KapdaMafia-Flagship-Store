import crypto from 'crypto';
import { dbAll, dbExec } from './client';

export interface OsAuditLog {
  id: string;
  actor_email: string;
  actor_role: string;
  action: string;
  resource: string;
  resource_id: string;
  details: Record<string, unknown>;
  ip_address: string;
  created_at: string;
}

export async function logAudit(input: {
  actor_email: string;
  actor_role: string;
  action: string;
  resource: string;
  resource_id?: string;
  details?: Record<string, unknown>;
  ip_address?: string;
}): Promise<void> {
  try {
    const id = `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = new Date().toISOString();
    await dbExec(
      `INSERT INTO os_audit_logs (id, actor_email, actor_role, action, resource, resource_id, details_json, ip_address, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.actor_email,
        input.actor_role,
        input.action,
        input.resource,
        input.resource_id || '',
        JSON.stringify(input.details || {}),
        input.ip_address || '',
        now,
      ]
    );
  } catch {
    // Audit logging should never crash a primary operation, but is best-effort guaranteed
  }
}

export async function listAuditLogs(limit = 100): Promise<OsAuditLog[]> {
  const safeLimit = Math.min(250, Math.max(1, limit));
  const rows = await dbAll<Record<string, unknown>>(
    `SELECT * FROM os_audit_logs ORDER BY created_at DESC LIMIT ${safeLimit}`
  );
  return rows.map((r) => {
    let details: Record<string, unknown> = {};
    try {
      details = typeof r.details_json === 'string' ? JSON.parse(r.details_json) : {};
    } catch {}
    return {
      id: String(r.id),
      actor_email: String(r.actor_email),
      actor_role: String(r.actor_role),
      action: String(r.action),
      resource: String(r.resource),
      resource_id: String(r.resource_id || ''),
      details,
      ip_address: String(r.ip_address || ''),
      created_at: String(r.created_at),
    };
  });
}
