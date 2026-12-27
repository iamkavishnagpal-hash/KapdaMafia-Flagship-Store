'use client';

import { usePathname } from 'next/navigation';
import JourneyShell from '@/components/JourneyShell';

export function StorefrontFrame({ children }: { children: React.ReactNode; bellaConcept?: boolean }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/collections/') || pathname?.startsWith('/products/')) return <>{children}</>;
  if (pathname === '/' || pathname === '/gateway' || pathname === '/design-preview') return <>{children}</>;
  if (pathname === '/os' || pathname?.startsWith('/os/')) return <div className="min-h-screen">{children}</div>;
  return <JourneyShell>{children}</JourneyShell>;
}
