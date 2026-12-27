import type { Metadata } from 'next';
import { ReinosGame } from '@/features/reinos/reinos-game';

export const metadata: Metadata = { title: 'Reinos da Mata' };

export default function ReinosPage() {
  return <ReinosGame />;
}
