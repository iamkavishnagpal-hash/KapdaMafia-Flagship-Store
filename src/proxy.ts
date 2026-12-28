import { NextResponse, type NextRequest } from 'next/server';
import { allowLocalOsPreview } from '@/lib/commerce/os-route-boundary';

export function proxy(request: NextRequest) {
  // The OS team must supply staff authentication and per-operation authorization
  // before this production boundary can be replaced.
  if (allowLocalOsPreview(process.env.NODE_ENV, request.nextUrl.hostname)) return NextResponse.next();
  return new NextResponse('Not found', { status: 404, headers: {
    'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow'
  } });
}

export const config = { matcher: ['/os/:path*', '/api/os/:path*'] };
