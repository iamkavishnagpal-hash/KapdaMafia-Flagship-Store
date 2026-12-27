import StudyGateway from '@/components/study/StudyGateway';
import { studyEnabled } from '@/lib/commerce/study-catalog';
import StoreEntrance from '@/components/StoreEntrance';
import { showroomConceptEnabled } from '@/lib/commerce/showroom-concept';
import type { Metadata } from 'next';
import { organizationStructuredData, safeJsonLd, siteOrigin } from '@/lib/commerce/seo';

export const metadata: Metadata = {
  title: 'Kapda Mafia × Shoes Mafia | Indian Menswear & Footwear',
  description: 'Explore Kapda Mafia menswear and Shoes Mafia footwear. Choose a store to browse streetwear, clothing and sneakers.',
  alternates: { canonical: '/' }
};

export default async function GatewayHome({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  if (studyEnabled() && (await searchParams).study === '1') return <StudyGateway/>;
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationStructuredData(siteOrigin())) }} />
    <StoreEntrance conceptArt={showroomConceptEnabled()} />
  </>;
}
