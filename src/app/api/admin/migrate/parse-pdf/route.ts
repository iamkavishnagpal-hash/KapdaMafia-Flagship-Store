import { NextResponse } from 'next/server';
import zlib from 'zlib';
import { requirePermission } from '@/lib/os-db/api-guard';

const MAX_PDF_BYTES = 5 * 1024 * 1024;

function extractPdfTextLines(buf: Buffer): string[] {
  const raw = buf.toString('latin1');
  const chunks: string[] = [];

  // 1. Decompress FlateDecode streams
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    const streamBytes = Buffer.from(match[1], 'latin1');
    try {
      const inflated = zlib.inflateSync(streamBytes).toString('latin1');
      chunks.push(inflated);
    } catch {
      chunks.push(match[1]);
    }
  }
  if (chunks.length === 0) chunks.push(raw);

  // 2. Extract PDF text operators: (text) Tj and [(text)...] TJ
  const lines: string[] = [];
  for (const chunk of chunks) {
    const tjMatches = chunk.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g) || [];
    for (const m of tjMatches) {
      const inner = m.replace(/\)\s*Tj$/, '').slice(1).replace(/\\([()\\])/g, '$1');
      if (inner.trim()) lines.push(inner.trim());
    }
    const arrMatches = chunk.match(/\[(.*?)\]\s*TJ/g) || [];
    for (const m of arrMatches) {
      const parts = m.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
      const joined = parts
        .map((p) => p.slice(1, -1).replace(/\\([()\\])/g, '$1'))
        .join('')
        .trim();
      if (joined) lines.push(joined);
    }
  }
  return lines;
}

export async function POST(req: Request) {
  const auth = await requirePermission('migration.manage', req);
  if ('response' in auth) return auth.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'PDF file is required.' }, { status: 400 });
    }
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: 'PDF exceeds 5 MB limit.' }, { status: 413 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const lines = extractPdfTextLines(buf);

    if (lines.length === 0) {
      return NextResponse.json(
        {
          error:
            'No embedded text found in PDF (likely a scanned image PDF). Export .xlsx or .csv directly from myBillBook/Vyapar for 100% accuracy.',
          scanned: true,
        },
        { status: 422 }
      );
    }

    // Parse lines into structured rows (tab/multi-space/comma separated or line-by-line)
    const rows = lines
      .map((line) => {
        const parts = line.split(/\s{2,}|\t|\|/).map((s) => s.trim()).filter(Boolean);
        return {
          raw_line: line,
          col_1: parts[0] || line,
          col_2: parts[1] || '',
          col_3: parts[2] || '',
          col_4: parts[3] || '',
        };
      })
      .filter((r) => r.raw_line.length > 1);

    return NextResponse.json({ rows, lineCount: lines.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'PDF parsing failed' },
      { status: 500 }
    );
  }
}
