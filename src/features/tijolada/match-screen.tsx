'use client';

import { BookOpen, DoorOpen, Maximize, Menu, Play, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { TIJO_TEAMS, TIJO_WEAPONS, TIJO_WEAPON_INDEX, tijoTeamOf, type TijoMeEvent, type TijoRoomState } from '@/contracts';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { BuyMenu } from './buy-menu';
import type { TijoActions } from './connection';
import { Ammo, BuyPrompt, KillFeed, Scoreboard, ScoreBar, Slots, Vitals, type FeedItem } from './hud';
import { hudFrom, walletOf, weaponName, type Hud } from './hud-state';
import { TijoInputs } from './input';
import { Manual } from './manual';
import { isMuted, sfx, toggleMute, unlockAudio } from './media/audio';
import { TijoGame, type Quality } from './media/game';
import type { FrameBus } from './netcode';
import { Results } from './results';
import { useSettings } from './settings';
import { TouchControls } from './touch';

const LAST_KEY = 'tijolada.last';
const loadLast = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(LAST_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
};

type Panel = 'buy' | 'menu' | 'manual' | null;
interface Marker {
  id: number;
  kill: boolean;
  head: boolean;
}
interface Hurt {
  id: number;
  /** Graus a partir da frente. */
  angle: number;
}

export interface MatchProps {
  state: TijoRoomState;
  mySeat: number;
  late: boolean;
  actions: TijoActions;
  bus: FrameBus;
}

/** A partida: cena 3D embaixo, painel de React por cima. */
export function MatchScreen({ state, mySeat, late, actions, bus }: MatchProps) {
  const surface = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cross = useRef<HTMLDivElement>(null);
  const scope = useRef<HTMLDivElement>(null);
  const white = useRef<HTMLDivElement>(null);
  const fog = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  const ids = useRef(0);
  const bought = useRef<string[]>([]);
  const [input] = useState(() => new TijoInputs());
  const [hud, setHud] = useState<Hud | null>(() => (bus.latest ? hudFrom(bus.latest) : null));
  const [panel, setPanel] = useState<Panel>(null);
  const greeted = useRef(false);
  const [locked, setLocked] = useState(false);
  const [board, setBoard] = useState(false);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [marker, setMarker] = useState<Marker | null>(null);
  const [hurts, setHurts] = useState<Hurt[]>([]);
  const [killer, setKiller] = useState<FeedItem | null>(null);
  const [muted, setMuted] = useState(isMuted);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState(true);
  const [lateTip, setLateTip] = useState(true);
  const [last, setLast] = useState(loadLast);
  const [touch, setTouch] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
  const touchRef = useRef(touch);
  const settings = useSettings();
  const { mode } = state.rules;
  const over = state.phase === 'FINISHED';

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    touchRef.current = touch;
  }, [touch]);
  useEffect(() => {
    input.setSensitivity(settings.sensitivity);
  }, [input, settings.sensitivity]);

  // Loja só existe enquanto dá para comprar.
  const shop = panel === 'buy' && hud !== null && hud.buy !== null && !over;
  const blocked = shop || panel === 'menu' || panel === 'manual' || over;
  useEffect(() => {
    input.block(blocked);
    if (blocked && document.pointerLockElement) document.exitPointerLock();
  }, [input, blocked]);

  const buy = useCallback(
    (items: string[]) => {
      // Já pede a arma nova na mão; se a compra falhar, o jogo ignora.
      const guns = items.map((id) => TIJO_WEAPONS[TIJO_WEAPON_INDEX[id] ?? -1]).filter(Boolean);
      const main = guns.some((g) => g.kind !== 'pistol');
      void actions.buy(items).then((ok) => {
        sfx(ok ? 'buy' : 'deny');
        if (!ok) return;
        if (main) input.expect(0);
        else if (guns.length && bus.latest && walletOf(bus.latest).body.primary < 0) input.expect(1);
        bought.current = [...new Set([...bought.current, ...items])].slice(-8);
        setLast(bought.current);
        try {
          localStorage.setItem(LAST_KEY, JSON.stringify(bought.current));
        } catch {
          /* storage bloqueado */
        }
      });
    },
    [actions, bus, input],
  );

  const grab = () => {
    if (!touchRef.current) void Promise.resolve(surface.current?.requestPointerLock?.()).catch(() => {});
  };
  const close = () => {
    setPanel(null);
    grab();
  };

  const onAction = useEffectEvent((a: 'buy' | 'rebuy' | 'menu' | 'mute') => {
    if (over) return;
    if (a === 'mute') setMuted(toggleMute());
    else if (a === 'menu') setPanel('menu');
    else if (hud?.buy == null) return;
    else if (a === 'rebuy') {
      if (last.length) buy(last);
    } else if (shop) close();
    else setPanel('buy');
  });

  const onEvent = useEffectEvent((e: TijoMeEvent, at: { x: number; z: number }) => {
    const id = ++ids.current;
    if (e.k === 'spawn') {
      bought.current = [];
      setKiller(null);
    } else if (e.k === 'hit') setMarker({ id, kill: e.kill, head: e.head });
    else {
      const world = Math.atan2(-(e.x - at.x), -(e.z - at.z));
      setHurts((h) => [...h.slice(-3), { id, angle: ((input.yaw - world) * 180) / Math.PI }]);
      if (touch) navigator.vibrate?.(30);
      setTimeout(() => setHurts((h) => h.filter((x) => x.id !== id)), 900);
    }
  });

  useEffect(() => {
    if (!marker) return;
    const t = setTimeout(() => setMarker(null), marker.kill ? 420 : 180);
    return () => clearTimeout(t);
  }, [marker]);

  // O aviso de quem entrou no meio some sozinho.
  useEffect(() => {
    if (!late) return;
    const t = setTimeout(() => setLateTip(false), 7000);
    return () => clearTimeout(t);
  }, [late]);

  // Jogo 3D. Trocar a qualidade monta outro.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    // Canvas novo a cada montagem: o contexto antigo é descartado por inteiro.
    const canvas = document.createElement('canvas');
    canvas.className = 'block size-full';
    el.append(canvas);
    let game: TijoGame;
    let key = '';
    try {
      game = new TijoGame(
        canvas,
        bus,
        input,
        {
          mySeat,
          mode,
          seats: () => stateRef.current.seats.flatMap((s) => (s ? [{ seat: s.seat, nickname: s.nickname }] : [])),
          send: actions.input,
          autoFire: () => useSettings.getState().autoFire,
          touch: () => touchRef.current,
          onView: (v) => {
            const c = cross.current;
            if (c) {
              c.style.setProperty('--gap', `${Math.round(Math.min(90, v.gap) + 3)}px`);
              c.style.color = v.target ? '#ff5148' : '#7dff9b';
              c.style.opacity = v.scope ? '0' : '1';
            }
            if (scope.current) scope.current.style.display = v.scope ? 'block' : 'none';
            if (white.current) white.current.style.opacity = String(v.blind);
            if (fog.current) fog.current.style.opacity = String(v.smoke);
          },
          onHud: (f, body) => {
            const next = hudFrom(f, f.me.dead > 0 ? undefined : body);
            const k = JSON.stringify(next);
            if (k !== key) setHud(next);
            key = k;
            // Acabou o tempo de compra: fecha de vez, para não reabrir na próxima vida.
            if (next.buy === null) setPanel((p) => (p === 'buy' ? null : p));
            // A loja já abre na contagem: é a primeira coisa a fazer.
            if (!greeted.current) {
              greeted.current = true;
              if (f.phase === 'countdown') setPanel('buy');
            }
            setBoard((b) => (touchRef.current ? b : input.scoreboard));
          },
          onEvent: (e, me) => onEvent(e, { x: me.b[0], z: me.b[2] }),
        },
        settings.quality,
      );
    } catch {
      // Sem WebGL.
      canvas.remove();
      queueMicrotask(() => setFailed(true));
      return;
    }
    if (process.env.NODE_ENV !== 'production') (window as unknown as { tijolada?: unknown }).tijolada = { game, input };
    const fit = () => game.resize(el.clientWidth, el.clientHeight);
    fit();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      game.dispose();
      canvas.remove();
    };
  }, [actions, bus, input, mode, mySeat, settings.quality]);

  // Teclado, mouse, som.
  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    input.onActions((a) => onAction(a));
    const detach = input.attach(window, el);
    const unlock = (e: Event) => {
      unlockAudio();
      if (e instanceof PointerEvent && e.pointerType === 'touch') setTouch(true);
    };
    const lock = () => setLocked(document.pointerLockElement === el);
    const hide = () => document.hidden && input.release();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('pointerlockchange', lock);
    document.addEventListener('visibilitychange', hide);
    return () => {
      detach();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('pointerlockchange', lock);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [input]);

  useEffect(
    () =>
      bus.onAnnounce((m) => {
        if (m.event !== 'tijolada:kill') return;
        const item: FeedItem = { id: m.payload.seq, killer: m.payload.killer, victim: m.payload.victim, assist: m.payload.assist, weapon: m.payload.weapon, head: m.payload.head };
        setFeed((f) => [...f.slice(-4), item]);
        if (item.victim === mySeat) setKiller(item);
        setTimeout(() => setFeed((f) => f.filter((x) => x.id !== item.id)), 6000);
      }),
    [bus, mySeat],
  );

  const fullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
      await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape');
    } catch {
      /* iPhone e alguns navegadores não deixam */
    }
  };

  const alive = hud !== null && hud.dead === 0;
  const nameOf = (seat: number) => state.seats[seat]?.nickname ?? '?';
  const paused = !touch && !locked && !blocked && !failed && hud !== null;

  return (
    <main className="fixed inset-0 z-10 overflow-hidden bg-[#8fd0f5] text-white select-none">
      <div ref={surface} className="absolute inset-0">
        <div ref={stage} className="absolute inset-0" />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgb(8_14_30/0.38)_115%)]" />
      <div ref={fog} aria-hidden className="pointer-events-none absolute inset-0 bg-[#c9ced4] opacity-0" />
      <div ref={scope} aria-hidden className="pointer-events-none absolute inset-0 hidden">
        <div className="absolute top-1/2 left-1/2 size-[88vmin] -translate-1/2 rounded-full border-2 border-black shadow-[0_0_0_200vmax_#05070a]" />
        <div className="absolute top-1/2 left-1/2 h-px w-[88vmin] -translate-1/2 bg-black" />
        <div className="absolute top-1/2 left-1/2 h-[88vmin] w-px -translate-1/2 bg-black" />
        <div className="absolute top-1/2 left-1/2 size-1 -translate-1/2 rounded-full bg-red-500" />
      </div>
      {alive && (
        <div ref={cross} aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 text-[#7dff9b] *:absolute *:bg-current *:shadow-[0_0_0_1px_rgb(0_0_0/0.55)]">
          <i className="h-2 w-0.5 -translate-x-1/2" style={{ bottom: 'var(--gap, 6px)' }} />
          <i className="h-2 w-0.5 -translate-x-1/2" style={{ top: 'var(--gap, 6px)' }} />
          <i className="h-0.5 w-2 -translate-y-1/2" style={{ right: 'var(--gap, 6px)' }} />
          <i className="h-0.5 w-2 -translate-y-1/2" style={{ left: 'var(--gap, 6px)' }} />
        </div>
      )}
      {marker && (
        <svg key={marker.id} aria-hidden viewBox="-12 -12 24 24" className={cn('pointer-events-none absolute top-1/2 left-1/2 -translate-1/2', marker.kill ? 'size-11 text-red-500' : marker.head ? 'size-9 text-amber-300' : 'size-8 text-white')}>
          <path d="M-9-9l5 5M9-9l-5 5M-9 9l5-5M9 9l-5-5" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      )}
      {hurts.map((h) => (
        <div key={h.id} aria-hidden className="animate-out fade-out fill-mode-forwards pointer-events-none absolute top-1/2 left-1/2 size-[min(62vmin,420px)] -translate-1/2 duration-900">
          <div className="size-full" style={{ transform: `rotate(${h.angle}deg)` }}>
            <div className="mx-auto h-5 w-28 bg-red-600/85 [clip-path:polygon(50%_0,100%_100%,50%_65%,0_100%)]" />
          </div>
        </div>
      ))}
      {alive && hud.hp <= 30 && <div aria-hidden className="pointer-events-none absolute inset-0 shadow-[inset_0_0_90px_rgb(220_38_38/0.75)]" />}
      <div ref={white} aria-hidden className="pointer-events-none absolute inset-0 z-20 bg-white opacity-0" />

      {hud && (
        <>
          {touch && !blocked && alive && <TouchControls input={input} hud={hud} onBoard={setBoard} />}
          <div className="pointer-events-none absolute inset-0 z-20 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
            <div className="relative size-full">
              <button type="button" aria-label="Menu" onClick={() => setPanel('menu')} className="pointer-events-auto absolute top-2 left-2 grid size-11 place-items-center rounded-md border border-white/20 bg-slate-950/65">
                <Menu aria-hidden className="size-5" />
              </button>
              <div className="absolute top-2 left-1/2 -translate-x-1/2">
                <ScoreBar hud={hud} mode={mode} mySeat={mySeat} limit={state.rules.kills} />
              </div>
              <div className="absolute top-2 right-2 w-[34%] max-w-80 portrait:top-17 portrait:w-[70%]">
                <KillFeed items={feed} state={state} mySeat={mySeat} />
              </div>
              {alive && !over && (
                <>
                  <Vitals hud={hud} className={cn('absolute', touch ? 'top-15 left-1/2 -translate-x-1/2 landscape:top-auto landscape:bottom-2' : 'bottom-3 left-3')} />
                  {touch ? (
                    <Ammo hud={hud} className="absolute top-26 left-1/2 -translate-x-1/2 landscape:top-auto landscape:bottom-13" />
                  ) : (
                    <div className="absolute right-3 bottom-3 flex flex-col items-end gap-1.5">
                      <Slots hud={hud} onPick={(s) => input.pick(s)} />
                      <Ammo hud={hud} />
                    </div>
                  )}
                </>
              )}
              {!shop && !over && (
                <div className={cn('absolute z-10', alive && !touch ? 'bottom-16 left-3' : 'left-1/2 -translate-x-1/2', alive ? touch && 'top-[27%] portrait:top-[36%]' : 'top-[64%]')}>
                  <BuyPrompt hud={hud} touch={touch} onOpen={() => setPanel('buy')} />
                </div>
              )}
              <div aria-live="polite" className="absolute inset-x-4 top-[17%] flex flex-col items-center gap-1 text-center [text-shadow:0_2px_4px_#000] portrait:top-[24%]">
                {hud.phase === 'countdown' && !shop && <p className="font-display text-3xl font-black">Começa em {hud.left}</p>}
                {hud.overtime && hud.clock < 4 && <p className="font-display text-3xl font-black text-amber-300">Prorrogação: a próxima vence</p>}
                {hud.phase === 'countdown' && mode === 'team' && !shop && (
                  <p className="text-lg font-bold">
                    Você é do time <span style={{ color: TIJO_TEAMS[tijoTeamOf(mySeat)].color }}>{TIJO_TEAMS[tijoTeamOf(mySeat)].name}</span>
                  </p>
                )}
                {late && lateTip && <p className="rounded-md bg-slate-950/70 px-2 py-1 text-sm font-semibold">Você entrou no meio: esta não vale moedas nem ranking.</p>}
              </div>
              {!alive && !over && !board && hud.phase !== 'ending' && (
                <div className="absolute inset-x-0 top-[38%] flex flex-col items-center gap-1 bg-slate-950/70 py-3 text-center">
                  <p className="font-display text-2xl font-black">Volta em {hud.dead}</p>
                  {killer && (
                    <p className="text-sm font-semibold">
                      {killer.killer === mySeat ? 'Você se explodiu' : `${nameOf(killer.killer)} te pegou com ${weaponName(killer.weapon)}${killer.head ? ', na cabeça' : ''}`}
                    </p>
                  )}
                </div>
              )}
              {touch && tip && !shop && (
                <div className="pointer-events-auto absolute top-[46%] left-1/2 hidden w-64 -translate-x-1/2 flex-col gap-2 rounded-xl bg-slate-950/90 p-3 text-center text-sm font-semibold portrait:flex">
                  Deitado dá para ver muito mais do mapa.
                  <span className="flex gap-2">
                    <Button variant="secondary" className="h-11 flex-1" onClick={() => setTip(false)}>
                      Assim mesmo
                    </Button>
                    <Button className="h-11 flex-1" onClick={() => void fullscreen()}>
                      Tela cheia
                    </Button>
                  </span>
                </div>
              )}
              {board && !blocked && (
                <div className="absolute inset-0 flex items-center justify-center p-3">
                  <Scoreboard hud={hud} state={state} mySeat={mySeat} />
                </div>
              )}
              {paused && <p className="absolute top-[58%] left-1/2 w-max max-w-full -translate-x-1/2 rounded-md bg-slate-950/80 px-4 py-2 text-center font-bold">Clique na tela para mirar</p>}
            </div>
          </div>
        </>
      )}
      {!hud && !over && (
        <p role="status" className="absolute inset-0 grid place-items-center text-lg font-bold text-slate-900">
          Montando os blocos…
        </p>
      )}
      {failed && (
        <div role="alert" className="absolute inset-0 z-30 grid place-items-center bg-slate-950/90 p-6 text-center">
          <div className="flex flex-col items-center gap-3">
            <p className="font-bold">Este aparelho não conseguiu abrir o 3D. Ative a aceleração de vídeo no navegador ou tente outro.</p>
            <Button onClick={() => void actions.leave()}>Sair da partida</Button>
          </div>
        </div>
      )}

      {shop && bus.latest && hud && <BuyMenu wallet={walletOf(bus.latest)} seconds={hud.buy ?? 0} last={last} onBuy={buy} onClose={close} />}
      {panel === 'menu' && !over && (
        <div role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-0 z-30 flex overflow-y-auto bg-slate-950/65 p-3">
          <div className="m-auto flex w-full max-w-sm flex-col gap-3 rounded-xl border-2 border-slate-950 bg-slate-800 p-4">
            <Button className="h-12 gap-2 text-base" onClick={close}>
              <Play aria-hidden className="fill-current" /> Voltar ao jogo
            </Button>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Sensibilidade da mira: {settings.sensitivity.toFixed(1).replace('.', ',')}
              <input type="range" min={0.2} max={3} step={0.1} value={settings.sensitivity} onChange={(e) => settings.set({ sensitivity: Number(e.target.value) })} className="h-8 accent-amber-400" />
            </label>
            {touch && (
              <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-semibold">
                Tiro automático com o inimigo na mira
                <input type="checkbox" checked={settings.autoFire} onChange={(e) => settings.set({ autoFire: e.target.checked })} className="size-6 accent-amber-400" />
              </label>
            )}
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-sm font-semibold">Gráficos</legend>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['auto', 'Automático'],
                    ['low', 'Leve'],
                    ['high', 'Bonito'],
                  ] as [Quality, string][]
                ).map(([id, label]) => (
                  <label key={id} className="grid min-h-11 cursor-pointer place-items-center rounded-md bg-slate-950/45 text-sm font-bold has-checked:bg-amber-400 has-checked:text-slate-950 has-focus-visible:ring-2">
                    <input type="radio" name="tijolada-quality" className="sr-only" checked={settings.quality === id} onChange={() => settings.set({ quality: id })} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" className="h-11 gap-2" onClick={() => setMuted(toggleMute())}>
                {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />} {muted ? 'Ligar som' : 'Desligar som'}
              </Button>
              <Button variant="secondary" className="h-11 gap-2" onClick={() => setPanel('manual')}>
                <BookOpen aria-hidden /> Manual
              </Button>
              <Button variant="secondary" className="h-11 gap-2" onClick={() => void fullscreen()}>
                <Maximize aria-hidden /> Tela cheia
              </Button>
              <Button
                variant="destructive"
                className="h-11 gap-2"
                onClick={() => {
                  if (window.confirm('Sair da partida?')) void actions.leave();
                }}
              >
                <DoorOpen aria-hidden /> Sair
              </Button>
            </div>
          </div>
        </div>
      )}
      {panel === 'manual' && <Manual onClose={() => setPanel('menu')} />}
      {over && state.result && <Results state={state} mySeat={mySeat} late={late} actions={actions} />}
    </main>
  );
}
