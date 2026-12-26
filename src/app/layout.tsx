import './globals.css';
import type { Metadata } from 'next';
import { StorefrontFrame } from '@/components/StorefrontFrame';
import { AppProviders } from '@/components/AppProviders';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://kapdamafia.vercel.app'),
  title: 'KAPDA MAFIA | Menswear',
  description: 'Explore the Kapda Mafia menswear collection.',
  icons: { icon: '/brand/kapda-mafia-crest.jpg' },
  openGraph: { title: 'KAPDA MAFIA', description: 'The Kapda Mafia menswear collection.', siteName: 'KAPDA MAFIA', locale: 'en_IN', type: 'website' }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`bg-[#080808] text-[#F4F4F4] antialiased`}>
        <AppProviders>
          <StorefrontFrame>
            {children}
          </StorefrontFrame>
        </AppProviders>
      </body>
    </html>
  );
}
