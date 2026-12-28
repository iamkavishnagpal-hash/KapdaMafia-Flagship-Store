import TrackOrderPage from '@/components/TrackOrderPage';
import StudyStore from '@/components/study/StudyStore';
import { studyEnabled } from '@/lib/commerce/study-catalog';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  if (studyEnabled() && (await searchParams).study === '1') return <StudyStore page="tracking"/>;
  return <TrackOrderPage/>;
}
