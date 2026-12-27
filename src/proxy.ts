import { NextResponse, type NextRequest } from 'next/server';
import { allowLocalOsPreview } from '@/lib/commerce/os-route-boundary';

export function proxy(request: NextRequest) {
  const privateRuntime = process.env.BELLA_OS_PRIVATE_RUNTIME === '1' && process.env.VERCEL !== '1';
  const localMode = privateRuntime ? 'development' : process.env.NODE_ENV;
  if (allowLocalOsPreview(localMode, request.nextUrl.hostname)) {
    return NextResponse.next({ headers: {
      'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow'
    } });
  }
  return new NextResponse('Not found', { status: 404, headers: {
    'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow'
  } });
}

export const config = { matcher: ['/os/:path*', '/api/os/:path*', '/api/business/:path*'] };
