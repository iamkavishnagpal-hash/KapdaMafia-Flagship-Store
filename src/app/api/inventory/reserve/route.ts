import { NextResponse } from 'next/server';
export async function POST() {
  return NextResponse.json({ error: 'Legacy reservation endpoint retired. Use the approved commerce contract.' }, { status: 410 });
}
