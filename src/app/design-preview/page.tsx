import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import JourneyPreview from '@/components/JourneyPreview';
import { designStudies } from '@/lib/commerce/design-preview-fixtures';
export const dynamic = 'force-dynamic';

// Explicit opt-in, loopback-only development workspace. Never served in production.
export default async function DesignPreview() {
  if (process.env.VERCEL_ENV === 'preview') return <JourneyPreview products={designStudies} />;
  if (process.env.NODE_ENV !== 'development' || process.env.ENABLE_LOCAL_DESIGN_PREVIEW !== 'true') notFound();
  const host = (await headers()).get('host') || '';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) notFound();
  return <JourneyPreview products={designStudies} />;
}
