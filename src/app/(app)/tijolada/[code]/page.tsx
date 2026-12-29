import { notFound } from 'next/navigation';
import { roomCodeSchema } from '@/contracts';
import { TijoladaRoomScreen } from '@/features/tijolada/room-screen';

export default async function TijoladaRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const parsed = roomCodeSchema.safeParse((await params).code);
  if (!parsed.success) notFound();
  return <TijoladaRoomScreen code={parsed.data} />;
}
