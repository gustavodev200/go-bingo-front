'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { stopMusic, unlockAudio } from './audio';
import { connectPeleja } from './connection';
import { HomeScreen } from './home-screen';
import { MatchScreen } from './match-screen';
import { usePeleja } from './store';
import { Portrait, Slab } from './ui';

/** Raiz do jogo: conexão, link de sala e troca de telas. */
export function PelejaGame() {
  const { link, me, live, end } = usePeleja();
  const ready = me !== null;

  useEffect(() => {
    const close = connectPeleja();
    window.addEventListener('pointerdown', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      stopMusic();
      close();
      usePeleja.getState().reset();
    };
  }, []);
  // Veio pelo link de um amigo: entra na sala uma vez só.
  useEffect(() => {
    if (!ready) return;
    const code = new URLSearchParams(window.location.search).get('sala');
    if (!code) return;
    window.history.replaceState(null, '', '/peleja');
    if (!usePeleja.getState().live) void usePeleja.getState().run('room_join', { code });
  }, [ready]);

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#c62f22] select-none">
      <style>{'@keyframes peleja-wiggle{0%,60%,100%{rotate:0deg}70%{rotate:-7deg}80%{rotate:6deg}90%{rotate:-3deg}}'}</style>
      {!me ? (
        <div className="grid h-full place-items-center p-6 text-center text-[#f7e9c9]">
          <div className="flex flex-col items-center gap-3">
            <Portrait id="boi" className="w-44 motion-safe:animate-pulse" />
            <Slab as="h1" className="text-5xl">
              Peleja
            </Slab>
            <p role="status">{link === 'denied' ? 'Entre com sua conta e escolha um apelido para jogar.' : link === 'offline' ? 'Sem conexão. Tentando de novo…' : 'Armando o terreiro…'}</p>
            <Link href="/" className="min-h-11 px-4 py-2 underline">
              Voltar aos jogos
            </Link>
          </div>
        </div>
      ) : (
        <>
          {live ? <MatchScreen key={live.id} live={live} end={end} /> : <HomeScreen me={me} />}
          {link !== 'online' && (
            <p role="status" className="absolute top-1/2 left-1/2 z-[70] -translate-1/2 rounded-lg border-[3px] border-[#1d1411] bg-white px-5 py-2 font-bold text-[#1d1411]">
              Reconectando…
            </p>
          )}
        </>
      )}
    </div>
  );
}
