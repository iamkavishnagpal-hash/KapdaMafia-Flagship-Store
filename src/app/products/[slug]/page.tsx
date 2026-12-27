import { studyEnabled, studyCatalog } from '@/lib/commerce/study-catalog';
import StudyStore from '@/components/study/StudyStore';
import { notFound } from 'next/navigation';
export default async function ProductStudy({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  if (!studyEnabled() || !studyCatalog.some(p=>p.id===slug)) notFound();
  return <StudyStore page="product" slug={slug}/>;
}
