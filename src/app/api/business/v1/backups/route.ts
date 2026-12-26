import { NextResponse } from 'next/server';
import { requirePermission, writeAuditEvent } from '@/lib/bella-os/auth';
import { createVerifiedBackup, listBackups } from '@/lib/bella-os/db';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    await requirePermission('backup:manage');
    return NextResponse.json({ backups: listBackups() });
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST() {
  try {
    const session = await requirePermission('backup:manage');
    const manifest = await createVerifiedBackup();
    await writeAuditEvent({
      businessId: session.activeBusinessId,
      actorUserId: session.userId,
      action: 'system.backup_created',
      targetType: 'backup',
      targetId: manifest.fileName,
      detail: { sizeBytes: manifest.sizeBytes, sha256: manifest.sha256, counts: manifest.counts },
    });
    return NextResponse.json({ ok: true, manifest }, { status: 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
