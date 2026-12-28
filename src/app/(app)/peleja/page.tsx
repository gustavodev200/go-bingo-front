import type { Metadata } from 'next';
import { PelejaGame } from '@/features/peleja/peleja-game';

export const metadata: Metadata = { title: 'Peleja' };

export default function PelejaPage() {
  return <PelejaGame />;
}
