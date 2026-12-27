import StudyStore from '@/components/study/StudyStore';
import { studyEnabled } from '@/lib/commerce/study-catalog';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import FlagshipGateway from '@/components/FlagshipGateway';
import type { Metadata } from 'next';
import { organizationStructuredData, safeJsonLd, siteOrigin } from '@/lib/commerce/seo';
import { approvedBellaPath, approvedFoyerPath, showroomConceptEnabled } from '@/lib/commerce/showroom-concept';

export const metadata: Metadata = {
  title: 'Kapda Mafia × Shoes Mafia | Indian Menswear & Footwear',
  description: 'Explore Kapda Mafia menswear and Shoes Mafia footwear. Choose a store to browse streetwear, clothing and sneakers.',
  alternates: { canonical: '/' }
};

export default async function GatewayHome({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  if (studyEnabled() && (await searchParams).study === '1') return <StudyStore page="home"/>;
  const preferred = (await cookies()).get('km_preferred_store')?.value;
  if (preferred === 'clothing' || preferred === 'shoes') redirect('/store/' + preferred);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationStructuredData(siteOrigin())) }} />
    <FlagshipGateway bellaConcept={process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview'}
      showroomConcept={showroomConceptEnabled()} approvedFoyer={approvedFoyerPath()} approvedBella={approvedBellaPath()} />
  </>;
}
