import { NextResponse } from 'next/server';
export async function GET() {
  return NextResponse.json({ error: 'Legacy inventory endpoint retired. Use the approved commerce contract.' }, { status: 410 });
}
