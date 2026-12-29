'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConnectionBanner } from '@/features/game/connection-banner';
import { useTijoladaRoom, type TijoListeners } from './connection';
import { MatchLazy } from './match-lazy';
import { FrameBus } from './netcode';
import { RoomLobby } from './room-lobby';
import { useTijoladaStore, type TijoExit } from './store';

const EXIT_TITLE: Record<TijoExit['reason'], string> = {
  not_found: 'Sala não encontrada',
  full: 'Sala cheia',
  in_progress: 'Partida em andamento',
  error: 'Não deu para entrar',
  left: 'Você saiu',
};

function ExitScreen({ exit }: { exit: TijoExit }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
      <span aria-hidden className="text-6xl">
        🧱
      </span>
      <h1 className="font-display text-marquee text-3xl font-bold">{EXIT_TITLE[exit.reason]}</h1>
      <p className="text-violet-100">{exit.message}</p>
      <Button asChild size="lg" className="h-12 rounded-xl">
        <Link href="/tijolada">
          <ChevronLeft aria-hidden /> Voltar ao lobby da Tijolada
        </Link>
      </Button>
    </main>
  );
}

/** Uma sala da Tijolada: entra via Socket.IO e mostra o lobby ou a partida. */
export function TijoladaRoomScreen({ code }: { code: string }) {
  const router = useRouter();
  const connection = useTijoladaStore((s) => s.connection);
  const state = useTijoladaStore((s) => s.state);
  const mySeat = useTijoladaStore((s) => s.mySeat);
  const myUserId = useTijoladaStore((s) => s.myUserId);
  const late = useTijoladaStore((s) => s.late);
  const exit = useTijoladaStore((s) => s.exit);
  const [bus] = useState(() => new FrameBus());

  const listeners = useMemo<TijoListeners>(
    () => ({
      onFrame: (frame) => bus.push(frame),
      onAnnouncement: (msg) => bus.announce(msg),
    }),
    [bus],
  );
  const actions = useTijoladaRoom(code, listeners);

  useEffect(() => {
    if (exit?.reason === 'left') router.replace('/tijolada');
  }, [exit, router]);

  if (exit && exit.reason !== 'left') return <ExitScreen exit={exit} />;
  if (state && mySeat === null && myUserId && !exit) return <ExitScreen exit={{ reason: 'error', message: 'Você não está mais nesta sala. Entre de novo pelo código.' }} />;
  if (!state || mySeat === null || exit)
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy="true" role="status">
        {connection === 'reconnecting' ? 'Reconectando à sala…' : 'Entrando na sala…'}
      </div>
    );

  return (
    <>
      <ConnectionBanner status={connection} />
      {state.phase === 'LOBBY' ? <RoomLobby state={state} mySeat={mySeat} actions={actions} /> : <MatchLazy state={state} mySeat={mySeat} late={late} actions={actions} bus={bus} />}
    </>
  );
}
