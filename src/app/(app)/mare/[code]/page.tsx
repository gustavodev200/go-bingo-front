import { notFound } from 'next/navigation';
import { roomCodeSchema } from '@/contracts';
import { MareScreenLazy } from '@/features/mare/mare-lazy';

export default async function MareWorldPage({ params }: { params: Promise<{ code: string }> }) {
  const parsed = roomCodeSchema.safeParse((await params).code);
  if (!parsed.success) notFound();
  return <MareScreenLazy code={parsed.data} />;
}
