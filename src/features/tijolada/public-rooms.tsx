'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { TIJO_MODE_NAMES, TIJO_SEATS, type TijoPublicRoom } from '@/contracts';
import { Avatar } from '@/components/stage/avatar';
import { Coins } from '@/components/stage/coin';

/** Salas públicas com lugar para gente (quem chega toma o lugar de uma CPU). */
export function PublicRooms({ rooms }: { rooms: TijoPublicRoom[] | null }) {
  if (rooms === null)
    return (
      <p aria-busy="true" className="text-muted-foreground text-sm">
        Procurando salas…
      </p>
    );
  if (rooms.length === 0) return <p className="text-muted-foreground rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm">Nenhuma sala pública agora. Toque em Jogar agora e abra a primeira.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {rooms.map((room) => (
        <li key={room.code}>
          <Link
            href={`/tijolada/${room.code}`}
            aria-label={`Entrar na sala de ${room.hostNickname}, ${room.humans} de ${TIJO_SEATS} jogadores${room.playing ? ', partida andando' : ''}`}
            className="glass group flex min-h-11 items-center gap-3 rounded-2xl px-4 py-3 transition hover:border-amber-300/60"
          >
            <Avatar id={room.code} character={room.hostCharacter} className="w-9" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate font-semibold">Sala de {room.hostNickname}</span>
              <span className="flex flex-wrap gap-1 text-[11px] font-semibold">
                <span className="rounded-full bg-white/10 px-2">{TIJO_MODE_NAMES[room.rules.mode]}</span>
                <span className="rounded-full bg-white/10 px-2">{room.rules.minutes} min</span>
                {room.playing && <span className="rounded-full bg-emerald-400/20 px-2 text-emerald-200">jogando agora</span>}
                {room.bots > 0 && <span className="rounded-full bg-white/10 px-2">{room.bots} CPU</span>}
              </span>
            </span>
            {room.stake > 0 && <Coins amount={room.stake} className="rounded-full bg-amber-300/15 px-2 py-0.5 text-xs text-amber-200" />}
            <span aria-hidden className="text-sm font-black tabular-nums">
              {room.humans}/{TIJO_SEATS}
            </span>
            <ChevronRight aria-hidden className="size-5 text-amber-300" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
