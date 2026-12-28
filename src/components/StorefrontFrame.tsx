'use client';

import { usePathname } from 'next/navigation';
import JourneyShell from '@/components/JourneyShell';

export function StorefrontFrame({ children }: { children: React.ReactNode; bellaConcept?: boolean }) {
  const pathname = usePathname();
  if (
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/os') ||
    pathname?.startsWith('/collections/') ||
    pathname?.startsWith('/products/') ||
    pathname?.startsWith('/store/') ||
    pathname === '/' ||
    pathname === '/gateway' ||
    pathname === '/design-preview' ||
    pathname === '/study-device' ||
    pathname === '/track-order'
  ) {
    return <>{children}</>;
  }
  return <JourneyShell>{children}</JourneyShell>;
}
