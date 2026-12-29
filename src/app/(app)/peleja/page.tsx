import type { Metadata } from 'next';
import { PelejaGame } from '@/features/peleja/peleja-game';

export const metadata: Metadata = { title: 'Capas em Duelo' };

export default function PelejaPage() {
  return <PelejaGame />;
}
