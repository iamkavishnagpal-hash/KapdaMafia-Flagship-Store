'use client';

import { usePathname } from 'next/navigation';
import JourneyShell from '@/components/JourneyShell';
import FlagshipGateway from '@/components/FlagshipGateway';

export function StorefrontFrame({ children, bellaConcept = false }: { children: React.ReactNode; bellaConcept?: boolean }) {
  const pathname = usePathname();
  if (pathname === '/design-preview') return <>{children}</>;
  if (pathname === '/os' || pathname?.startsWith('/os/')) return <div className="min-h-screen">{children}</div>;
  return <JourneyShell>
    {children}
    {pathname === '/' && <FlagshipGateway bellaConcept={bellaConcept} />}
  </JourneyShell>;
}
