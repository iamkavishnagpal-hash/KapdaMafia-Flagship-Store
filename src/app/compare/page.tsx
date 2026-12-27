import type { Metadata } from 'next';
import ComparePage from '@/components/ComparePage';

export const metadata: Metadata = { title: 'Compare pieces | Kapda Mafia', robots: { index: false, follow: false } };
export default function Page() { return <ComparePage />; }
