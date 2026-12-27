'use client';

import { Loader2, WifiOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MareMe, MareServerPayloads, MareSnapshot } from '@/contracts';
import { useMareWorld, type MareActions, type MareListener } from './connection';
import { Hud } from './hud';
import { Btn, Panels } from './panels';
import { Game } from './scene/game';
import { useMareStore } from './store';
import { TouchControls } from './touch';

/** Connects the socket to whichever Game is running; a rejoin replaces it. */
class Bridge implements MareListener {
  private game: Game | null = null;
  private host: HTMLElement | null = null;
  private net: MareActions | null = null;
  private changed: (game: Game | null) => void = () => {};

  mount(host: HTMLElement, changed: (game: Game | null) => void): () => void {
    this.host = host;
    this.changed = changed;
    return () => {
      this.stop();
      this.host = null;
    };
  }
  connect(net: MareActions): void {
    this.net = net;
  }

  start(snapshot: MareSnapshot): void {
    this.stop();
    if (!this.host || !this.net) return;
    this.game = new Game(this.host, snapshot, this.net);
    this.changed(this.game);
  }
  private stop(): void {
    this.game?.dispose();
    this.game = null;
    this.changed(null);
  }
  frame(f: MareServerPayloads['mare:frame']): void {
    this.game?.onFrame(f);
  }
  world(d: MareServerPayloads['mare:world']): void {
    this.game?.onWorld(d);
  }
  fx(list: MareServerPayloads['mare:fx']): void {
    this.game?.onFx(list);
  }
}

function DeathScreen({ me, game }: { me: MareMe; game: Game }) {
  const dead = useMareStore((s) => s.dead);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 300);
    return () => clearInterval(timer);
  }, []);
  const wait = Math.max(0, Math.ceil(((dead?.until ?? 0) - now) / 1000));
  return (
    <div role="alertdialog" aria-label="Você morreu" className="absolute inset-0 z-50 grid place-items-center bg-[radial-gradient(circle,rgb(60_12_8/0.35),rgb(20_5_5/0.85))] p-4 text-[#fff4dc]">
      <div className="flex w-full max-w-sm flex-col gap-3 text-center">
        <h2 className="font-display text-3xl font-bold">A maré levou você</h2>
        <p className="text-sm">
          Causa: <b>{dead?.by ?? 'a ilha'}</b>. Seus itens ficaram no corpo por 15 minutos.
        </p>
        <Btn tone="go" disabled={wait > 0} onClick={() => game.act({ t: 'respawn', bed: null })}>
          {wait > 0 ? `Acordar em ${wait}s` : 'Acordar numa praia'}
        </Btn>
        {me.beds.map((b, i) => (
          <Btn key={b.id} disabled={wait > 0 || b.readyIn > 0} onClick={() => game.act({ t: 'respawn', bed: b.id })}>
            🛏️ Esteira {i + 1}
            {b.readyIn > 0 && ' (sendo arrumada)'}
          </Btn>
        ))}
      </div>
    </div>
  );
}

export default function MareScreen({ code }: { code: string }) {
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const [bridge] = useState(() => new Bridge());
  const [game, setGame] = useState<Game | null>(null);
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
  // Declared before the connection so the canvas has a home when the first snapshot lands.
  useEffect(() => bridge.mount(host.current!, setGame), [bridge]);
  const net = useMareWorld(code, bridge);
  useEffect(() => bridge.connect(net), [bridge, net]);

  const me = useMareStore((s) => s.me);
  const connection = useMareStore((s) => s.connection);
  const exit = useMareStore((s) => s.exit);
  const info = useMareStore((s) => s.info);
  const leave = useCallback(() => router.push('/mare'), [router]);

  const immersive = () => {
    // Best effort: iPhone Safari has neither, and the game also works without them.
    if (!touch || document.fullscreenElement) return;
    void document.documentElement
      .requestFullscreen?.({ navigationUI: 'hide' })
      .then(() => (screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> }).lock?.('landscape'))
      .catch(() => {});
  };
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    },
    [],
  );

  return (
    <main className="fixed inset-0 z-50 overflow-hidden overscroll-none bg-[#0a2429] text-[#fff4dc]" onClickCapture={immersive}>
      <div ref={host} className="absolute inset-0" aria-label="Ilha em primeira pessoa" />
      {game && me && !me.dead && <Hud game={game} touch={touch} />}
      {game && me && !me.dead && touch && <TouchControls game={game} />}
      {game && me && !me.dead && <Panels me={me} game={game} onLeave={leave} />}
      {game && me?.dead && <DeathScreen me={me} game={game} />}
      {game && me && !touch && <MouseHint />}
      {connection === 'reconnecting' && !exit && (
        <p role="status" className="absolute top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#a8362a] px-4 py-2 text-sm font-bold">
          <WifiOff aria-hidden className="size-4" />
          Reconectando…
        </p>
      )}
      {!game && !exit && (
        <div role="status" className="absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 aria-hidden className="size-8 animate-spin text-[#e8743c]" />
            <p className="font-display text-xl font-bold">Remando até {info?.name ?? 'a ilha'}…</p>
          </div>
        </div>
      )}
      {exit && (
        <div role="alertdialog" aria-label="Fim da conexão" className="absolute inset-0 z-[60] grid place-items-center bg-[#0a2429]/90 p-6 text-center">
          <div className="flex flex-col gap-4">
            <p className="font-display text-2xl font-bold">{exit}</p>
            <Btn tone="go" onClick={() => location.reload()}>
              Entrar de novo
            </Btn>
            <Btn onClick={leave}>Ver outros servidores</Btn>
          </div>
        </div>
      )}
    </main>
  );
}

function MouseHint() {
  const panel = useMareStore((s) => s.panel);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const change = () => setLocked(!!document.pointerLockElement);
    document.addEventListener('pointerlockchange', change);
    return () => document.removeEventListener('pointerlockchange', change);
  }, []);
  if (locked || panel) return null;
  return <p className="pointer-events-none absolute top-[62%] left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#0a2429]/80 px-4 py-2 text-center text-sm font-semibold">Clique para olhar com o mouse · Tab abre a mochila</p>;
}
