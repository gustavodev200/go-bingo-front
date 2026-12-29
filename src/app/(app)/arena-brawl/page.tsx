import type { Metadata } from 'next';
import { ArenaBrawlHome } from '@/features/arena-brawl/arena-brawl-home';

export const metadata: Metadata = {
  title: 'Arena Brawl',
};

export default function ArenaBrawlPage() {
  return <ArenaBrawlHome />;
}
