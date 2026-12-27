import FlagshipGateway from '@/components/FlagshipGateway';
import { approvedBellaPath, approvedFoyerPath, showroomConceptEnabled } from '@/lib/commerce/showroom-concept';
export default function GatewayPage() {
  const concept = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview';
  return <FlagshipGateway manual bellaConcept={concept} showroomConcept={showroomConceptEnabled()} approvedFoyer={approvedFoyerPath()} approvedBella={approvedBellaPath()} />;
}
