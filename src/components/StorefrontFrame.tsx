'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import MobileBottomBar from '@/components/MobileBottomBar';
import CinematicEntrance from '@/components/CinematicEntrance';
import WorldSelectorModal from '@/components/WorldSelectorModal';
import JourneyShell from '@/components/JourneyShell';
import FlagshipGateway from '@/components/FlagshipGateway';

export function StorefrontFrame({ children, bellaConcept = false }: { children: React.ReactNode; bellaConcept?: boolean }) {
  const pathname = usePathname();
  if (pathname === '/design-preview') return <>{children}</>;
  const isJourney = pathname === '/store' || pathname === '/gateway' || pathname?.startsWith('/store/') || pathname === '/' || pathname === '/collection' || pathname === '/shop' || pathname?.startsWith('/product/') || ['/cart', '/checkout', '/track-order', '/wishlist', '/account', '/lookbook', '/ai-fit', '/try-on', '/returns', '/support', '/privacy', '/terms', '/design-preview', '/bella'].includes(pathname || '');
  if (isJourney) return <JourneyShell>{children}{pathname === '/' && <FlagshipGateway bellaConcept={bellaConcept} />}</JourneyShell>;
  const isOsRoute = pathname?.startsWith('/os');

  // If inside the OS Command Centre, bypass storefront chrome entirely
  if (isOsRoute) {
    return <div className="min-h-screen">{children}</div>;
  }

  // Otherwise render full consumer storefront with shutter, nav, and footer
  return (
    <>
      <CinematicEntrance />
      <WorldSelectorModal />
      <Navbar />
      <CartDrawer />
      <main className="min-h-screen pt-[84px] lg:pt-[106px]">{children}</main>
      <Footer />
      <MobileBottomBar />
    </>
  );
}
