'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { stopMusic, unlockAudio } from './audio';
import { connectPeleja } from './connection';
import { HomeScreen } from './home-screen';
import { MatchScreen } from './match-screen';
import { usePeleja } from './store';
import { Logo, NightScene, Portrait } from './ui';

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
    const query = new URLSearchParams(window.location.search);
    const [code, duo] = [query.get('sala'), query.get('dupla')];
    if (!code && !duo) return;
    window.history.replaceState(null, '', '/peleja');
    const { live: playing, run } = usePeleja.getState();
    if (playing) return;
    void (duo ? run('party_join', { code: duo }) : run('room_join', { code: code! }));
  }, [ready]);

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-[#17123c] select-none">
      <style>{'@keyframes peleja-wiggle{0%,60%,100%{rotate:0deg}70%{rotate:-7deg}80%{rotate:6deg}90%{rotate:-3deg}}'}</style>
      {!me ? (
        <div className="grid h-full place-items-center p-6 text-center text-[#f2f0ff]">
          <NightScene className="absolute inset-0" />
          <div className="relative flex flex-col items-center gap-3">
            <Portrait id="zenite" live className="w-48" />
            <Logo className="text-6xl" />
            <p role="status">{link === 'denied' ? 'Entre com sua conta e escolha um apelido para jogar.' : link === 'offline' ? 'Sem conexão. Tentando de novo…' : 'Abrindo o portal…'}</p>
            <Link href="/" className="min-h-11 px-4 py-2 underline">
              Voltar aos jogos
            </Link>
          </div>
        </div>
      ) : (
        <>
          {live ? <MatchScreen key={live.id} live={live} end={end} /> : <HomeScreen me={me} />}
          {link !== 'online' && (
            <p role="status" className="absolute top-1/2 left-1/2 z-[70] -translate-1/2 rounded-lg border-[3px] border-[#1a1424] bg-white px-5 py-2 font-bold text-[#1a1424]">
              Reconectando…
            </p>
          )}
        </>
      )}
    </div>
  );
}
