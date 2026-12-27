'use client';

import { Biohazard, Droplet, Drumstick, Heart, Radiation, Thermometer, Waves } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MARE_HOTBAR, MARE_ITEMS, MARE_PIECE_INFO, MARE_TIERS, marePieceCost, type MareMe } from '@/contracts';
import { cn } from '@/lib/utils';
import type { Game } from './scene/game';
import { StackFace } from './slots';
import { ItemIcon } from './item-icon';
import { useMareStore, type HammerMode } from './store';

function Gauge({ icon, value, color, label }: { icon: ReactNode; value: number; color: string; label: string }) {
  return (
    <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="flex items-center gap-1.5">
      <span className={cn('text-[#fff4dc]', value <= 25 && 'animate-pulse text-[#ff8a5c]')}>{icon}</span>
      <span className="h-2 w-20 overflow-hidden rounded-full bg-black/45 md:w-28">
        <span className="block h-full rounded-full transition-[width] duration-300" style={{ width: `${value}%`, background: color }} />
      </span>
      <span className="w-6 text-[11px] font-bold text-[#fff4dc] tabular-nums">{value}</span>
    </div>
  );
}

function Alert({ children, tone = 'bg-[#a8362a]/80' }: { children: ReactNode; tone?: string }) {
  return <span className={cn('flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-white', tone)}>{children}</span>;
}

export function Vitals({ me }: { me: MareMe }) {
  const s = me.stats;
  return (
    <div className="flex flex-col gap-1 rounded-2xl rounded-tl-md bg-[#0a2429]/55 px-3 py-2 backdrop-blur-[2px]">
      <Gauge icon={<Heart aria-hidden className="size-4 fill-current" />} value={s.hp} color="#ff7a59" label="Vida" />
      <Gauge icon={<Drumstick aria-hidden className="size-4" />} value={s.food} color="#f0b541" label="Fome" />
      <Gauge icon={<Droplet aria-hidden className="size-4" />} value={s.water} color="#4cc3d9" label="Sede" />
      <div className="flex flex-wrap gap-1 pt-0.5">
        <Alert tone={s.temp < 8 ? 'bg-[#2c6fa8]/85' : s.temp > 36 ? 'bg-[#c4552d]/85' : 'bg-black/30'}>
          <Thermometer aria-hidden className="size-3" />
          {s.temp}°
        </Alert>
        {s.bleed > 0 && (
          <Alert>
            <Droplet aria-hidden className="size-3 fill-current" />
            Sangrando
          </Alert>
        )}
        {s.poison > 0 && (
          <Alert tone="bg-[#5d7f2a]/90">
            <Biohazard aria-hidden className="size-3" />
            Veneno
          </Alert>
        )}
        {s.rad > 5 && (
          <Alert tone={s.rad > 25 ? 'bg-[#8a7a12]' : 'bg-[#8a7a12]/60'}>
            <Radiation aria-hidden className="size-3" />
            {s.rad}
          </Alert>
        )}
      </div>
    </div>
  );
}

export function Hotbar({ me, game }: { me: MareMe; game: Game }) {
  return (
    <div role="toolbar" aria-label="Atalhos" className="pointer-events-auto flex gap-1.5">
      {me.bag.slice(0, MARE_HOTBAR).map((stack, i) => (
        <button
          key={i}
          type="button"
          aria-label={stack ? MARE_ITEMS[stack.i].name : `Atalho ${i + 1} vazio`}
          aria-pressed={me.held === i}
          onPointerDown={(e) => {
            e.preventDefault();
            game.hold(i);
          }}
          className={cn('relative grid size-[clamp(2.75rem,12.5vmin,3.5rem)] touch-none place-items-center rounded-xl border bg-[#0a2429]/60', me.held === i ? '-translate-y-1.5 border-[#f3e3bd] bg-[#1b5058]/85 shadow-lg' : 'border-[#8fd0c8]/25')}
        >
          <span className="absolute top-0.5 left-1.5 text-[9px] font-bold text-[#8fd0c8]/70">{i + 1}</span>
          {stack && <StackFace stack={stack} />}
        </button>
      ))}
    </div>
  );
}

export function hammerLabel(mode: HammerMode): string {
  if (mode === 'repair') return 'Consertar';
  if (mode === 'demolish') return 'Desmontar';
  if (mode.startsWith('upgrade')) return `Melhorar: ${MARE_TIERS[Number(mode[7])].name}`;
  const piece = mode as keyof typeof MARE_PIECE_INFO;
  return `${MARE_PIECE_INFO[piece].name} · ${marePieceCost(piece, 0)} madeira`;
}

/** What is in the hand and how to use it. */
function HeldInfo({ me }: { me: MareMe }) {
  const hammer = useMareStore((s) => s.hammer);
  const stack = me.bag[me.held];
  if (!stack) return null;
  const { gun, name } = MARE_ITEMS[stack.i];
  const ammo = gun ? me.bag.reduce((n, s) => n + (s?.i === gun.ammo ? s.n : 0), 0) : 0;
  return (
    <p className="rounded-full bg-[#0a2429]/60 px-3 py-0.5 text-center text-xs font-semibold text-[#fff4dc]">
      {stack.i === 'hammer' ? hammerLabel(hammer) : name}
      {gun && <b className="ml-2 tabular-nums">{gun.magazine ? `${stack.a ?? 0} / ${ammo}` : ammo}</b>}
    </p>
  );
}

function Compass({ game }: { game: Game }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      const turns = game.input.yaw / (Math.PI * 2);
      if (ref.current) ref.current.style.transform = `translateX(${(turns - Math.floor(turns)) * 320 - 320}px)`;
    }, 50);
    return () => clearInterval(timer);
  }, [game]);
  const marks = ['N', '·', 'L', '·', 'S', '·', 'O', '·'];
  // Turning right moves the strip to the left; three laps so it never runs out.
  return (
    <div aria-hidden className="relative h-6 w-40 overflow-hidden rounded-full bg-[#0a2429]/50 text-xs font-bold text-[#f3e3bd] [mask-image:linear-gradient(90deg,transparent,#000_25%,#000_75%,transparent)] md:w-56">
      <div ref={ref} className="absolute top-1 left-1/2 flex">
        {[...marks, ...marks, ...marks].map((m, i) => (
          <span key={i} className="-ml-5 w-10 shrink-0 text-center first:-ml-5 [&:not(:first-child)]:ml-0">
            {m}
          </span>
        ))}
      </div>
    </div>
  );
}

function Hurt({ game }: { game: Game }) {
  const [hits, setHits] = useState<{ key: number; angle: number | null }[]>([]);
  const [mark, setMark] = useState<{ key: number; kill: boolean; head: boolean } | null>(null);
  useEffect(() => {
    let key = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => timers.add(setTimeout(fn, ms));
    const stop = game.listen({ hurt, mark: hit });
    function hurt(angle: number | null) {
      const id = ++key;
      setHits((h) => [...h, { key: id, angle }].slice(-4));
      later(() => setHits((h) => h.filter((x) => x.key !== id)), 900);
    }
    function hit(kill: boolean, head: boolean) {
      const id = ++key;
      setMark({ key: id, kill, head });
      later(() => setMark((m) => (m?.key === id ? null : m)), 180);
    }
    return () => {
      stop();
      for (const t of timers) clearTimeout(t);
    };
  }, [game]);
  return (
    <div aria-hidden className="absolute inset-0">
      {hits.length > 0 && <div className="absolute inset-0 shadow-[inset_0_0_90px_20px_rgb(190_40_25/0.55)]" />}
      {hits.map((h) =>
        h.angle === null ? null : (
          <div key={h.key} className="absolute top-1/2 left-1/2 size-52 -translate-1/2" style={{ rotate: `${(-h.angle * 180) / Math.PI}deg` }}>
            <span className="absolute top-0 left-1/2 h-3 w-16 -translate-x-1/2 rounded-full bg-[#ff5a3c]/80 blur-[2px]" />
          </div>
        ),
      )}
      {mark && <span className={cn('absolute top-1/2 left-1/2 -translate-1/2 rotate-45 text-3xl font-light', mark.kill ? 'text-[#ff5a3c]' : mark.head ? 'text-[#ffd98a]' : 'text-white')}>+</span>}
    </div>
  );
}

export function ChatFeed() {
  const chat = useMareStore((s) => s.chat);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <ul aria-live="polite" className="flex max-w-72 flex-col gap-0.5 text-xs">
      {chat
        .filter((m) => now - m.at < 7000)
        .slice(-4)
        .map((m) => (
          <li key={m.key} className="rounded-md bg-black/40 px-2 py-0.5 break-words text-[#fff4dc]">
            <b className={cn(m.to === 'team' ? 'text-[#7ef0c2]' : m.to === 'me' ? 'text-[#f7b7e3]' : m.to === 'system' ? 'text-[#ffb347]' : 'text-[#8fd0e8]')}>{m.from}:</b> {m.text}
          </li>
        ))}
    </ul>
  );
}

export function Hud({ game, touch }: { game: Game; touch: boolean }) {
  const me = useMareStore((s) => s.me);
  const focus = useMareStore((s) => s.focus);
  const gains = useMareStore((s) => s.gains);
  const invite = me?.invite;
  if (!me) return null;
  const job = me.queue[0];
  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none">
      <Hurt game={game} />
      <div aria-hidden className="absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full bg-white/85 shadow-[0_0_3px_#000]" />
      <div className="absolute top-[calc(0.6rem+env(safe-area-inset-top))] left-[calc(0.7rem+env(safe-area-inset-left))] flex flex-col gap-2">
        <Vitals me={me} />
        <ChatFeed />
      </div>
      <div className="absolute top-[calc(0.6rem+env(safe-area-inset-top))] left-1/2 flex -translate-x-1/2 flex-col items-center gap-1 portrait:top-[calc(4.2rem+env(safe-area-inset-top))] portrait:left-auto portrait:right-3 portrait:translate-x-0">
        <Compass game={game} />
        {me.owner === 'mine' && <Alert tone="bg-[#2f7d5b]/80">Seu território</Alert>}
        {me.owner === 'other' && <Alert>Território alheio</Alert>}
      </div>
      {focus && (
        <div className="absolute top-1/2 left-1/2 mt-3 ml-10 text-sm font-semibold text-[#fff4dc] [text-shadow:0_1px_3px_#000]">
          {!touch && focus.verb && <kbd className="mr-1.5 rounded border border-[#f3e3bd]/60 bg-black/50 px-1.5 text-xs">E</kbd>}
          {!touch && focus.verb ? `${focus.verb} · ` : ''}
          {focus.label}
        </div>
      )}
      <ul aria-live="polite" className="absolute right-[calc(0.8rem+env(safe-area-inset-right))] bottom-[14rem] flex flex-col items-end gap-1 text-sm font-bold text-[#fff4dc] md:bottom-24">
        {gains.map((g) => (
          <li key={g.key} className="rounded-lg bg-[#0a2429]/60 px-2 py-0.5">
            +{g.n} <ItemIcon id={g.item} /> {MARE_ITEMS[g.item].name}
          </li>
        ))}
        {job && (
          <li className="rounded-lg bg-[#7a4a1c]/75 px-2 py-0.5 text-xs">
            🛠 {MARE_ITEMS[job.item].name} · {Math.ceil(job.left)}s{me.queue.length > 1 ? ` (+${me.queue.length - 1})` : ''}
          </li>
        )}
      </ul>
      <div className="absolute bottom-[calc(0.6rem+env(safe-area-inset-bottom))] left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <HeldInfo me={me} />
        <div className="h-1 w-32 overflow-hidden rounded-full bg-black/40">
          <Stamina game={game} />
        </div>
        <Hotbar me={me} game={game} />
      </div>
      {invite && (
        <div className="pointer-events-auto absolute top-24 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-[#123c42]/95 p-3 text-sm text-[#fff4dc] shadow-xl">
          <Waves aria-hidden className="size-4" />
          <span>
            <b>{invite.from}</b> chamou você para o clã
          </span>
          <button type="button" className="min-h-10 rounded-lg bg-[#2f7d5b] px-3 font-bold" onClick={() => game.act({ t: 'team', do: 'accept' })}>
            Entrar
          </button>
          <button type="button" className="min-h-10 rounded-lg bg-white/10 px-3" onClick={() => game.act({ t: 'team', do: 'refuse' })}>
            Recusar
          </button>
        </div>
      )}
    </div>
  );
}

function Stamina({ game }: { game: Game }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      if (ref.current) ref.current.style.width = `${game.world.body.stamina}%`;
    }, 100);
    return () => clearInterval(timer);
  }, [game]);
  return <span ref={ref} className="block h-full bg-[#f3e3bd]/80" />;
}
