import { NextResponse } from 'next/server';
import { requirePermission, writeAuditEvent } from '@/lib/bella-os/auth';
import { createVerifiedBackup, ensureBellaSchema, listBackups, type BackupManifest } from '@/lib/bella-os/db';
import { handleBellaApiError } from '@/lib/bella-os/http';
import { AuthorizationError } from '@/lib/bella-os/rbac';

async function requireInstanceOwner() {
  const session = await requirePermission('backup:manage');
  const db = await ensureBellaSchema();
  const missing = await db.execute({
    sql: `SELECT 1 FROM businesses b WHERE NOT EXISTS (
          SELECT 1 FROM memberships m WHERE m.business_id = b.id
          AND m.user_id = ? AND m.is_active = 1 AND m.role = 'owner'
          ) LIMIT 1`,
    args: [session.userId],
  });
  if (missing.rows.length) {
    throw new AuthorizationError('A full database backup requires ownership of every workspace on this instance.');
  }
  return session;
}

function manifestSummary(manifest: BackupManifest) {
  const { fileName, createdAt, sha256, sizeBytes, counts } = manifest;
  return { fileName, createdAt, sha256, sizeBytes, counts };
}

export async function GET() {
  try {
    await requireInstanceOwner();
    return NextResponse.json({ backups: listBackups().map(manifestSummary) });
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST() {
  try {
    const session = await requireInstanceOwner();
    const manifest = await createVerifiedBackup();
    await writeAuditEvent({
      businessId: session.activeBusinessId,
      actorUserId: session.userId,
      action: 'system.backup_created',
      targetType: 'backup',
      targetId: manifest.fileName,
      detail: { sizeBytes: manifest.sizeBytes, sha256: manifest.sha256 },
    });
    return NextResponse.json({ ok: true, manifest: manifestSummary(manifest) }, { status: 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
