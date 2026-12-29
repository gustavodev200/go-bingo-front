'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConnectionBanner } from '@/features/game/connection-banner';
import { ArenaScreen } from './arena-screen';
import { ArenaBrawlBus } from './bus';
import { useArenaBrawlRoom } from './connection';
import { MatchResultModal } from './match-result-modal';
import { RoomLobby } from './room-lobby';
import { readSavedHero, useArenaBrawlStore, type ArenaExit } from './store';

const EXIT_TITLE: Record<ArenaExit['reason'], string> = {
  not_found: 'Sala não encontrada',
  full: 'Sala cheia',
  in_progress: 'Partida em andamento',
  expired: 'Conexão expirada',
  no_rematch: 'Fora da revanche',
  error: 'Não deu para entrar',
  left: 'Você saiu',
};

function ExitScreen({ exit }: { exit: ArenaExit }) {
  return (
    <main
      role="alert"
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <span aria-hidden className="text-6xl">
        ⚔️
      </span>
      <h1 className="font-display text-marquee text-3xl font-bold">{EXIT_TITLE[exit.reason]}</h1>
      <p className="text-violet-100">{exit.message}</p>
      <Button
        asChild
        size="lg"
        className="bg-primary text-primary-foreground h-12 rounded-xl font-bold shadow-[0_4px_0_var(--primary-shadow)]"
      >
        <Link href="/arena-brawl">
          <ChevronLeft aria-hidden /> Voltar ao Arena Brawl
        </Link>
      </Button>
    </main>
  );
}

/** Uma sala do Arena Brawl: conecta via Socket.IO e alterna lobby, arena e resultado. */
export function ArenaBrawlRoomScreen({ code }: { code: string }) {
  const router = useRouter();
  const connection = useArenaBrawlStore((s) => s.connection);
  const room = useArenaBrawlStore((s) => s.room);
  const mySlot = useArenaBrawlStore((s) => s.mySlot);
  const myUserId = useArenaBrawlStore((s) => s.myUserId);
  const matchStart = useArenaBrawlStore((s) => s.matchStart);
  const matchEnd = useArenaBrawlStore((s) => s.matchEnd);
  const exit = useArenaBrawlStore((s) => s.exit);

  const [bus] = useState(() => new ArenaBrawlBus());
  const actions = useArenaBrawlRoom(code, bus);

  // Hidrata o herói salvo no navegador após montar (evita divergência no SSR).
  useEffect(() => {
    useArenaBrawlStore.getState().setSelectedHero(readSavedHero());
  }, []);

  useEffect(() => {
    if (exit?.reason === 'left') {
      router.replace('/arena-brawl');
    }
  }, [exit, router]);

  if (exit && exit.reason !== 'left') {
    return <ExitScreen exit={exit} />;
  }

  if (room && mySlot === null && myUserId && !exit) {
    return (
      <ExitScreen
        exit={{
          reason: 'error',
          message: 'Você não está mais nesta sala. Entre novamente pelo código.',
        }}
      />
    );
  }

  if (!room || mySlot === null || exit) {
    return (
      <main
        aria-busy="true"
        role="status"
        className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center text-violet-100"
      >
        <span
          aria-hidden
          className="size-7 animate-spin rounded-full border-3 border-amber-300 border-t-transparent"
        />
        <p className="text-sm font-semibold">
          {connection === 'reconnecting' ? 'Reconectando à sala…' : 'Entrando na sala…'}
        </p>
      </main>
    );
  }

  return (
    <>
      <ConnectionBanner status={connection} />

      {room.phase === 'lobby' && (
        <RoomLobby room={room} mySlot={mySlot} actions={actions} />
      )}

      {room.phase !== 'lobby' && !matchStart && (
        <main
          aria-busy="true"
          role="status"
          className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center text-violet-100"
        >
          <span
            aria-hidden
            className="size-7 animate-spin rounded-full border-3 border-amber-300 border-t-transparent"
          />
          <p className="text-sm font-semibold">Carregando arena…</p>
        </main>
      )}

      {room.phase !== 'lobby' && matchStart && (
        <ArenaScreen
          room={room}
          mySlot={mySlot}
          matchStart={matchStart}
          bus={bus}
          connection={connection}
          actions={actions}
        />
      )}

      {matchEnd && (
        <MatchResultModal
          matchEnd={matchEnd}
          room={room}
          mySlot={mySlot}
          actions={actions}
        />
      )}
    </>
  );
}
