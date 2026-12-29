import { notFound } from 'next/navigation';
import { brawlCodeSchema } from '@/contracts';
import { ArenaBrawlRoomScreen } from '@/features/arena-brawl/room-screen';

export default async function ArenaBrawlRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const parsed = brawlCodeSchema.safeParse((await params).code);
  if (!parsed.success) notFound();
  return <ArenaBrawlRoomScreen code={parsed.data} />;
}
