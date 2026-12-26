import FlagshipGateway from '@/components/FlagshipGateway';
export default function GatewayPage() {
  return <FlagshipGateway manual bellaConcept={process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'preview'} />;
}
