'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import JourneyShell from '@/components/JourneyShell';

function PreviewAwareFrame({children}:{children:React.ReactNode}) {
  const params=useSearchParams();
  if (params.get('study')==='1') return <>{children}</>;
  return <JourneyShell>{children}</JourneyShell>;
}

export function StorefrontFrame({ children }: { children: React.ReactNode; bellaConcept?: boolean }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/collections/') || pathname?.startsWith('/products/')) return <>{children}</>;
  if (pathname === '/' || pathname === '/gateway' || pathname === '/design-preview' || pathname === '/study-device') return <>{children}</>;
  if (pathname?.startsWith('/store/') || pathname === '/track-order') return <Suspense fallback={<>{children}</>}><PreviewAwareFrame>{children}</PreviewAwareFrame></Suspense>;
  if (pathname === '/os' || pathname?.startsWith('/os/')) return <div className="min-h-screen">{children}</div>;
  return <JourneyShell>{children}</JourneyShell>;
}
