import type { Metadata } from 'next';
import { PelejaGame } from '@/features/peleja/peleja-game';

export const metadata: Metadata = { title: 'Coroa de Cinzas' };

export default function PelejaPage() {
  return <PelejaGame />;
}
