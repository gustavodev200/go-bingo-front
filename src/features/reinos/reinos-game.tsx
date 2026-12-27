'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { stopAmbient, unlockAudio } from './audio';
import { BattleScreen, ScoutScreen, VisitScreen } from './battle-screen';
import { call, connectReinos } from './connection';
import { useReinos } from './store';
import { Portrait } from './ui';
import { VillageScreen } from './village-screen';

/** Raiz do jogo: conexão, retomada de batalha aberta e troca de telas. */
export function ReinosGame() {
  const link = useReinos((s) => s.link);
  const ready = useReinos((s) => s.snap !== null);
  const battleId = useReinos((s) => s.snap?.battleId ?? null);
  const view = useReinos((s) => s.view);

  useEffect(() => {
    const close = connectReinos();
    window.addEventListener('pointerdown', unlockAudio);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      stopAmbient();
      close();
      useReinos.getState().reset();
    };
  }, []);
  // Caiu no meio de uma invasão: volta direto para ela.
  useEffect(() => {
    if (!battleId || view.kind !== 'home' || link !== 'online') return;
    let alive = true;
    void call('battle_resume', {}).then((res) => {
      if (!alive || !res.ok) return;
      if (res.data) useReinos.getState().show({ kind: 'battle', live: res.data });
      else void useReinos.getState().refresh();
    });
    return () => {
      alive = false;
    };
  }, [battleId, view.kind, link]);

  const source = useMemo(() => (view.kind === 'battle' ? { live: view.live } : view.kind === 'replay' ? { replay: view.replay } : null), [view]);
  return (
    <main className="fixed inset-0 z-40 overflow-hidden bg-[#2f5a34] select-none">
      {!ready ? (
        <div className="grid h-full place-items-center p-6 text-center text-white">
          <div className="flex flex-col items-center gap-2">
            <Portrait building="tree" level={4} size={180} className="motion-safe:animate-pulse" />
            <h1 className="font-display text-4xl font-bold">Reinos da Mata</h1>
            <p role="status">{link === 'denied' ? 'Entre com sua conta e escolha um apelido para jogar.' : link === 'offline' ? 'Sem conexão. Tentando de novo…' : 'Abrindo a clareira…'}</p>
            <Link href="/" className="mt-3 min-h-11 px-4 py-2 underline">
              Voltar aos jogos
            </Link>
          </div>
        </div>
      ) : (
        <>
          {view.kind === 'home' && <VillageScreen />}
          {view.kind === 'scout' && <ScoutScreen opponent={view.opponent} warSlot={view.warSlot} />}
          {source && <BattleScreen source={source} />}
          {view.kind === 'visit' && <VisitScreen visit={view.visit} />}
          {link !== 'online' && (
            <p role="status" className="absolute top-1/2 left-1/2 z-50 -translate-1/2 rounded-full bg-[#1b2f1f] px-5 py-2 font-bold text-white shadow-xl">
              Reconectando…
            </p>
          )}
        </>
      )}
    </main>
  );
}
