import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export async function POST(req: Request) {
  const auth = await requireAdmin('media.upload');
  if ('response' in auth) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 });
    }

    const ext = path.extname(file.name) || '.webp';
    const safeName = `km-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const bytes = await file.arrayBuffer();

    const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
    if (blobToken) {
      const res = await fetch(`https://blob.vercel-storage.com/${encodeURIComponent(safeName)}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${blobToken}`,
          'x-api-version': '7',
          'content-type': file.type || 'application/octet-stream',
        },
        body: bytes,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Vercel Blob upload failed: ${text}`);
      }
      const data = (await res.json()) as { url: string };
      return NextResponse.json({ url: data.url });
    }

    // Local fallback when BLOB_READ_WRITE_TOKEN is not configured
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    fs.writeFileSync(path.join(uploadDir, safeName), Buffer.from(bytes));
    return NextResponse.json({ url: `/uploads/${safeName}` });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
