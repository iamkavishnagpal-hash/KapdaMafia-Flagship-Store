import './globals.css';
import type { Metadata } from 'next';
import { previewEnvironment, siteOrigin } from '@/lib/commerce/seo';
import { StorefrontFrame } from '@/components/StorefrontFrame';
import { AppProviders } from '@/components/AppProviders';

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: 'KAPDA MAFIA × SHOES MAFIA',
  ...(previewEnvironment() ? { robots: { index: false, follow: false } } : {}),
  description: 'Explore Kapda Mafia menswear and Shoes Mafia footwear.',
  icons: { icon: '/brand/kapda-mafia-crest.jpg' },
  openGraph: { title: 'KAPDA MAFIA × SHOES MAFIA', description: 'Kapda Mafia menswear and Shoes Mafia footwear.', siteName: 'KAPDA MAFIA × SHOES MAFIA', locale: 'en_IN', type: 'website' }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" data-scroll-behavior="smooth">
      <body className={`bg-[#080808] text-[#F4F4F4] antialiased`}>
        <AppProviders>
          <StorefrontFrame bellaConcept={process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview'}>
            {children}
          </StorefrontFrame>
        </AppProviders>
      </body>
    </html>
  );
}
