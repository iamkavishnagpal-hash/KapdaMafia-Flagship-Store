import { studyEnabled } from '@/lib/commerce/study-catalog';
import StudyStore from '@/components/study/StudyStore';
import { notFound } from 'next/navigation';
export default async function CollectionStudy({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  if (!studyEnabled()) notFound();
  return <StudyStore page="collection" slug={slug}/>;
}
