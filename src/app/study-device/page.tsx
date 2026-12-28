import { notFound } from 'next/navigation';
import { studyEnabled } from '@/lib/commerce/study-catalog';
import DevicePreview from '@/components/study/DevicePreview';
export default function StudyDevicePage(){
  if(!studyEnabled()) notFound();
  return <DevicePreview/>;
}
