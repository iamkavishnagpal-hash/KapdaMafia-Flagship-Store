import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { CatalogImportConflict, commitCatalogImport, previewCatalogImport } from '@/lib/bella-os/catalog-write';
import { BusinessError } from '@/lib/bella-os/engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

const MAX_REQUEST_BYTES = 256 * 1024;

async function readImportBody(req: NextRequest) {
  const reader = req.body?.getReader();
  if (!reader) throw new BusinessError('A JSON import request is required.');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let body = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_REQUEST_BYTES) {
        await reader.cancel().catch(() => {});
        throw new BusinessError('Catalog import is limited to 256 KiB.', 413, 'CATALOG_IMPORT_TOO_LARGE');
      }
      body += decoder.decode(value, { stream: true });
    }
    const parsed: unknown = JSON.parse(body + decoder.decode());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BusinessError('A JSON import object is required.');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof BusinessError) throw err;
    throw new BusinessError('Catalog import must be valid JSON.');
  } finally {
    reader.releaseLock();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('catalog:write');
    const body = await readImportBody(req);
    if (body.mode === 'preview') {
      return NextResponse.json(await previewCatalogImport(session, body.rows));
    }
    if (body.mode === 'commit') {
      const result = await commitCatalogImport(session, body.rows, body.digest);
      return NextResponse.json(result, { status: result.replayed ? 200 : 201 });
    }
    throw new BusinessError('Choose preview or commit for the import mode.');
  } catch (err) {
    if (err instanceof CatalogImportConflict) {
      return NextResponse.json({ error: err.message, code: err.code, ...err.preview }, { status: err.status });
    }
    return handleBellaApiError(err);
  }
}
