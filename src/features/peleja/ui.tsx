'use client';

import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PELEJA_CARDS, PELEJA_RANKS, PELEJA_RARITY_NAMES, pelejaRank, pelejaUpgrade, type PelejaCardId, type PelejaInput, type PelejaOp, type PelejaOutput, type PelejaPack, type PelejaRarity } from '@/contracts';
import { cn } from '@/lib/utils';
import { puppet } from './art/puppets';
import type { Pose } from './art/rig';
import { sfx } from './audio';
import { call } from './connection';
import { royal } from './fonts';
import { usePeleja } from './store';

export const RARITY_BG: Record<PelejaRarity, string> = {
  ferro: 'radial-gradient(circle at 50% 35%,#8f9bb0,#4a5268)',
  prata: 'radial-gradient(circle at 50% 35%,#a9dcf2,#3a6f9e)',
  ouro: 'radial-gradient(circle at 50% 35%,#ffe08a,#b0641f)',
  coroa: 'radial-gradient(circle at 50% 40%,#ffb3f0cc,transparent 60%),repeating-conic-gradient(from 0deg at 50% 60%,#8a3fd0 0 12deg,#6a2bb0 12deg 24deg)',
};
const RARITY_FRAME: Record<PelejaRarity, string> = {
  ferro: 'linear-gradient(145deg,#c3cad6,#59617a 45%,#2f3448)',
  prata: 'linear-gradient(145deg,#ffffff,#9db9d2 40%,#4b6f93)',
  ouro: 'linear-gradient(145deg,#fff0b0,#e0a63a 40%,#8a5316)',
  coroa: 'linear-gradient(145deg,#ffe9a0,#c46cff 38%,#5a2496 70%,#ffd778)',
};
const RARITY_INK: Record<PelejaRarity, string> = { ferro: '#464e63', prata: '#2f6390', ouro: '#8a5316', coroa: '#6a2bb0' };

/** Enquadramento: largura vista e altura do centro, em unidades do desenho. */
type Framed = Parameters<typeof puppet>[0];
const FRAMING: Partial<Record<Framed, readonly [number, number]>> = {
  cavaleiro: [160, 66], princesa: [166, 72], cervo: [166, 72], dragao: [204, 62], javali: [138, 46], corvos: [124, 50], reiladrao: [142, 60], bruxa: [136, 60], piromante: [134, 58], torre: [186, 86], castelo: [178, 76], taverna: [172, 62], balista: [140, 52], rei: [138, 58], carrasco: [156, 54], gargula: [138, 54], lobisomem: [136, 54], dancarina: [132, 50], frasco: [128, 46], raizes: [132, 52], estrelas: [148, 52], bencao: [136, 54], braseiro: [146, 60], arquimago: [152, 66],
}; // prettier-ignore
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Retrato com a mesma arte do campo; `live` respira e, de vez em quando, mostra o golpe. */
export function Portrait({ id, side = 0, className, live, mirror }: { id: Framed; side?: 0 | 1; className?: string; live?: boolean; mirror?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    canvas.width = canvas.height = 260;
    const [view, mid] = FRAMING[id] ?? [120, 52];
    const k = 260 / view;
    const paint = (pose?: Pose) => {
      const s = puppet(id, side, 1.75, pose);
      c.clearRect(0, 0, 260, 260);
      c.drawImage(s.image, 130 - s.ox * k, 130 - (s.oy - mid) * k, s.w * k, s.h * k);
    };
    paint();
    if (!live || still()) return;
    const from = performance.now();
    const timer = setInterval(() => {
      if (document.hidden) return;
      const t = (performance.now() - from) % 4200;
      paint(t > 3300 ? { k: 'hit', f: Math.min(0.99, (t - 3300) / 900) } : { k: 'idle', f: (t / 1100) % 1 });
    }, 80);
    return () => clearInterval(timer);
  }, [id, side, live]);
  return <canvas ref={ref} aria-hidden className={cn('aspect-square', mirror && '-scale-x-100', className)} />;
}

/** Cristal com o custo em mana. */
export const CostTag = ({ cost, className }: { cost: number; className?: string }) => (
  <span className={cn(royal.className, 'relative grid size-[2.1em] place-items-center text-white [text-shadow:0_1px_2px_#1a1424]', className)}>
    <svg viewBox="0 0 24 24" aria-hidden className="absolute inset-0 size-full">
      <path d="M12 1.200 21.500 7v10L12 22.800 2.500 17V7Z" fill="#6a45d6" stroke="#1a1424" strokeWidth="2.200" strokeLinejoin="round" />
      <path d="M12 3.500 4.800 7.900 12 12l7.200-4.100Z" fill="#b49bff" opacity=".75" />
    </svg>
    <span className="relative">{cost}</span>
  </span>
);

/** Carta: moldura do metal da raridade em volta do retrato. Tamanho vem do `text-*` e da largura de fora. */
export function CardFace({ id, level, copies, dim, live, className, children }: { id: PelejaCardId; level?: number; copies?: number; dim?: boolean; live?: boolean; className?: string; children?: ReactNode }) {
  const def = PELEJA_CARDS[id];
  const need = level !== undefined ? pelejaUpgrade(id, level) : null;
  const ready = need !== null && copies !== undefined && copies >= need.copies;
  return (
    <span className={cn('relative block w-full rounded-lg border-2 border-[#1a1424] p-[3px] text-[#1a1424] shadow-[0_3px_6px_#0009]', className)} style={{ background: RARITY_FRAME[def.rarity] }}>
      <span className="relative block aspect-[1/1.08] overflow-hidden rounded-[5px] border border-[#1a1424]" style={{ background: RARITY_BG[def.rarity] }}>
        <Portrait id={id} live={live} className={cn('absolute inset-x-0 top-[2%] w-full', dim && 'opacity-60 brightness-0')} />
        {children}
      </span>
      <span className="my-[2px] grid h-[2.3em] place-items-center rounded-[3px] bg-[#efe0bd] text-center text-[.92em] leading-[1.02] font-extrabold tracking-tight">{def.name}</span>
      {level !== undefined && (
        <span className="relative block h-[1.45em] overflow-hidden rounded-[4px] bg-[#1a1424] text-center text-[.88em] leading-[1.5em] font-bold text-white">
          {copies !== undefined && need && <span className={cn('absolute inset-y-0 left-0', ready ? 'bg-[#3c7a47]' : 'bg-[#8f5607]')} style={{ width: `${Math.min(100, (copies / need.copies) * 100)}%` }} />}
          <span className="relative">{copies === undefined ? `Nível ${level}` : need ? `Nv ${level} · ${copies}/${need.copies}` : `Nv ${level} · máx`}</span>
        </span>
      )}
      <CostTag cost={def.cost} className="absolute -top-2 -left-2" />
    </span>
  );
}
export const RarityName = ({ rarity }: { rarity: PelejaRarity }) => (
  <span className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: RARITY_INK[rarity] }}>
    {PELEJA_RARITY_NAMES[rarity]}
  </span>
);

export const Coin = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={cn('inline-block size-5 shrink-0', className)}>
    <circle cx="12" cy="12" r="10" fill="#d99a2e" stroke="#1a1424" strokeWidth="2" />
    <circle cx="12" cy="12" r="7" fill="#ffd778" stroke="#8a5316" strokeWidth="1.200" />
    <path d="M7.500 15.500 7 9.500l2.800 2L12 8l2.200 3.500 2.800-2-.5 6Z" fill="#8a5316" />
  </svg>
);
/** Troféu: cálice real. */
export const Cup = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={cn('inline-block size-5 shrink-0', className)}>
    <path d="M5 5H1.800c0 4 1.500 6.500 5 7M19 5h3.200c0 4-1.500 6.500-5 7" fill="none" stroke="#1a1424" strokeWidth="2.400" />
    <path d="M5 2.500h14c0 7-1.500 11.500-5.500 12.500v3h3.500v3.500H7V18h3.500v-3C6.500 14 5 9.500 5 2.500Z" fill="#f0b840" stroke="#1a1424" strokeWidth="1.800" strokeLinejoin="round" />
    <path d="m12 5 2 2.800-2 3-2-3Z" fill="#a3222f" />
  </svg>
);
export function Chest({ pack, className }: { pack: PelejaPack; className?: string }) {
  const [wood, dark, band, gem] = { feira: ['#a86a3a', '#6b3d22', '#aeb9c9', '#3f7fe0'], diario: ['#5a8a62', '#33543d', '#e0b04a', '#ff9d3c'], patente: ['#8a4fc8', '#4f2688', '#ffd778', '#ff5470'] }[pack];
  return (
    <svg viewBox="0 0 64 52" aria-hidden className={cn('w-16', className)}>
      <path d="M6 24h52v22a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z" fill={dark} stroke="#1a1424" strokeWidth="2.600" strokeLinejoin="round" />
      <path d="M5 25C5 11 13 4 21 4h22c8 0 16 7 16 21Z" fill={wood} stroke="#1a1424" strokeWidth="2.600" strokeLinejoin="round" />
      <path d="M13 6.500C10 10 9.500 17 9.500 24.500V48h7V24.500c0-8 .8-15 4-20M51 6.500c3 3.500 3.500 10.500 3.500 18V48h-7V24.500c0-8-.8-15-4-20" fill={band} stroke="#1a1424" strokeWidth="1.800" />
      <path d="M4.500 22.500h55v6h-55Z" fill={band} stroke="#1a1424" strokeWidth="2" />
      <path d="M32 17.500 40 25l-3 10H27l-3-10Z" fill={band} stroke="#1a1424" strokeWidth="2" strokeLinejoin="round" />
      <path d="m32 21 4 5-4 6-4-6Z" fill={gem} stroke="#1a1424" strokeWidth="1.200" />
    </svg>
  );
}

const RANK_TONES = [
  ['#a88a68', '#6b4a30'],
  ['#a9b5c6', '#56617a'],
  ['#8fc0ee', '#2b5cab'],
  ['#8fcf9a', '#2f6b45'],
  ['#f0c25a', '#a3222f'],
  ['#ffd778', '#7d2b8c'],
  ['#e9c6ff', '#4a2a9c'],
  ['#ffe9a0', '#1a1424'],
];
/** Brasão da patente: ganha espadas, coroa e asas conforme sobe. */
export function RankBadge({ trophies, className }: { trophies: number; className?: string }) {
  const { tier, name, division } = pelejaRank(trophies);
  const [metal, field] = RANK_TONES[tier];
  const ink = { stroke: '#1a1424', strokeWidth: 2.4, strokeLinejoin: 'round' } as const;
  return (
    <svg viewBox="0 0 80 80" role="img" aria-label={`Patente ${name} ${division}`} className={cn('size-16 shrink-0', className)}>
      {tier >= 6 && <path d="M22 30C10 26 4 16 2 8c-3 20 4 38 20 42ZM58 30c12-4 18-14 20-22 3 20-4 38-20 42Z" fill={metal} {...ink} />}
      {tier >= 2 && (
        <g fill="#dfe6f0" {...ink}>
          <path d="m9 72-3-4 46-56 8-4-2 9ZM71 72l3-4L28 12l-8-4 2 9Z" />
        </g>
      )}
      <path d="M17 20h46v24c0 16-10 25-23 31-13-6-23-15-23-31Z" fill={metal} {...ink} />
      <path d="M22.500 25.500h35V44c0 12.500-7.500 19.500-17.500 24.500C30 63.500 22.500 56.500 22.500 44Z" fill={field} stroke="#1a1424" strokeWidth="1.600" />
      {tier % 2 === 1 && <path d="M22.500 25.500h17.500v43C30 63.500 22.500 56.500 22.500 44Z" fill="#fff" opacity=".13" />}
      {tier >= 4 && <path d="M22 20 19 3l11 8 10-10 10 10 11-8-3 17Z" fill="#ffd778" {...ink} />}
      {tier >= 1 && tier < 4 && <circle cx="40" cy="19" r="4.500" fill={metal} {...ink} />}
      <text x="40" y={division ? 52 : 54} textAnchor="middle" fontSize={division === 'III' ? 18 : 22} fontWeight="900" fill="#fff" fontFamily="serif">
        {division || '★'}
      </text>
    </svg>
  );
}
export const rankLabel = (trophies: number) => {
  const r = pelejaRank(trophies);
  return `${r.name}${r.division ? ` ${r.division}` : ''}`;
};
export const RANKS = PELEJA_RANKS;

const TONES = {
  red: 'bg-[linear-gradient(#cf3a44,#8a1a27)] text-white shadow-[0_4px_0_#4a0c16]',
  blue: 'bg-[linear-gradient(#3f7bd4,#234a8f)] text-white shadow-[0_4px_0_#11264f]',
  gold: 'bg-[linear-gradient(#ffe08a,#d0912c)] text-[#1a1424] shadow-[0_4px_0_#7a4a12]',
  green: 'bg-[linear-gradient(#4a9458,#2c6138)] text-white shadow-[0_4px_0_#143520]',
  paper: 'bg-[linear-gradient(#f8edd2,#dcc896)] text-[#1a1424] shadow-[0_4px_0_#7d6a45]',
} as const;
export function Btn({ tone = 'red', className, children, onClick, ...props }: React.ComponentProps<'button'> & { tone?: keyof typeof TONES }) {
  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        sfx('tap');
        onClick?.(e);
      }}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-[#1a1424] px-4 py-1.5 text-sm font-extrabold transition active:translate-y-1 active:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#ffd778] disabled:opacity-55 disabled:grayscale',
        TONES[tone],
        className,
      )}
    >
      {children}
    </button>
  );
}
export const Title = ({ as: As = 'h2', className, children }: { as?: 'h1' | 'h2' | 'h3' | 'p' | 'span'; className?: string; children: ReactNode }) => <As className={cn(royal.className, 'leading-none font-normal', className)}>{children}</As>;

/** Janela: gaveta no celular, folha central no computador. */
export function Sheet({ title, onClose, children, tabs, wide }: { title: string; onClose(): void; children: ReactNode; tabs?: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      before?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0b0714]/75 sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('flex max-h-[92%] w-full flex-col rounded-t-2xl border-[3px] border-[#c99a3f] bg-[#efe0bd] bg-[radial-gradient(circle_at_50%_0,#fbf2da,#e6d3a6)] text-[#1a1424] shadow-[0_0_0_3px_#1a1424] outline-none motion-safe:animate-in motion-safe:slide-in-from-bottom-10 motion-safe:duration-200 sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-xl')}
      >
        <Trim className="-mt-px h-5 shrink-0 rounded-t-xl" />
        <header className="flex items-center gap-3 px-4 pt-1 pb-2">
          <Title className="flex-1 text-2xl text-[#a3222f]">{title}</Title>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-11 place-items-center rounded-lg border-[3px] border-[#1a1424] bg-white focus-visible:outline-3 focus-visible:outline-[#2b5cab]">
            <X className="size-5" strokeWidth={3} />
          </button>
        </header>
        {tabs}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}
const LACE = `url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 20'><path d='M0 3h40v7H0Z' fill='#c99a3f' stroke='#1a1424' stroke-width='1.600'/><path d='m20 0 7 6.500-7 11-7-11Z' fill='#a3222f' stroke='#1a1424' stroke-width='1.600'/><path d='m20 3 3.500 3.500L20 12l-3.500-5.500Z' fill='#ff8a7a'/><circle cx='0' cy='6.500' r='2.600' fill='#ffe9a0'/><circle cx='40' cy='6.500' r='2.600' fill='#ffe9a0'/></svg>")}")`;
/** Galão dourado com pedras: repete na largura que houver. */
export const Trim = ({ className }: { className?: string }) => <div aria-hidden className={cn('w-full bg-repeat-x', className)} style={{ backgroundImage: LACE, backgroundSize: 'auto 100%' }} />;

/** Nome do jogo em ouro, com a coroa em cima. */
export const Logo = ({ as: As = 'h1', className }: { as?: 'h1' | 'span'; className?: string }) => (
  <As className={cn(royal.className, 'inline-flex flex-col items-center leading-[.86] font-black', className)}>
    <svg viewBox="0 0 60 30" aria-hidden className="-mb-[.06em] w-[.9em]">
      <path d="M6 27 2 7l14 9L30 2l14 14L58 7l-4 20Z" fill="#ffd778" stroke="#1a1424" strokeWidth="3" strokeLinejoin="round" />
      <path d="m30 14 4 5-4 6-4-6Z" fill="#ff5a3c" />
    </svg>
    <span className="bg-[linear-gradient(#fff6d0,#f0bd4e_52%,#a8601c)] bg-clip-text text-transparent [filter:drop-shadow(0_2px_0_#1a1424)_drop-shadow(0_0_10px_#ff7a2466)]">Coroa</span>
    <span className="-mt-[.1em] text-[.5em] tracking-[.06em] text-[#f3e6c8] [text-shadow:0_2px_0_#1a1424,0_0_12px_#ff7a24]">de Cinzas</span>
  </As>
);

const towers = (x: number, base: number, s: number) =>
  [[-46, 60, 20], [-18, 96, 26], [16, 74, 22], [44, 52, 18]].map(([dx, h, w]) => `M${x + (dx - w / 2) * s} ${base}V${base - h * s}h${-3 * s}v${-8 * s}h${(w + 6) * s}v${8 * s}h${-3 * s}V${base}ZM${x + (dx - w / 2 - 3) * s} ${base - (h + 8) * s}l${(w / 2 + 3) * s} ${-24 * s} ${(w / 2 + 3) * s} ${24 * s}Z`).join('') + `M${x - 60 * s} ${base}v${-34 * s}h${118 * s}v${34 * s}Z`;
const STARS = Array.from({ length: 34 }, (_, i) => [(i * 61.8) % 400, (i * 37.7) % 190, 0.5 + ((i * 7) % 5) / 4]);
/** Noite no reino: lua, castelos ao longe, névoa e brasas no ar. */
export function NightScene({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none overflow-hidden', className)}>
      <style>{'@keyframes peleja-mist{from{transform:translateX(-6%)}to{transform:translateX(6%)}}@keyframes peleja-ember{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translate(18px,-70vh);opacity:0}}'}</style>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="peleja-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#120c26" />
            <stop offset=".55" stopColor="#3b2562" />
            <stop offset=".82" stopColor="#a2455a" />
            <stop offset="1" stopColor="#f08a4a" />
          </linearGradient>
          <radialGradient id="peleja-moon">
            <stop offset="0" stopColor="#fff3d6" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d="M0 0h400v600H0Z" fill="url(#peleja-sky)" />
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity=".75" />
        ))}
        <circle cx="306" cy="112" r="96" fill="url(#peleja-moon)" />
        <circle cx="306" cy="112" r="30" fill="#fff3d6" />
        <path d="M0 470 60 400l50 44 70-84 62 78 58-56 100 92v126H0Z" fill="#4a2c62" />
        <path d={towers(292, 468, 1)} fill="#3a2354" />
        <path d={towers(92, 498, 1.350)} fill="#281a42" />
        <path d="M0 505c60-30 120-14 190-4s140-26 210-6v105H0Z" fill="#281a42" />
        {[[70, 470], [118, 452], [88, 430], [276, 440], [300, 452]].map(([x, y]) => (
          <path key={x} d={`M${x} ${y}v-8q3-5 6 0v8Z`} fill="#ffcf6b" />
        ))}
        <path d="M0 560c80-34 150-10 230-18s120-20 170-6v64H0Z" fill="#170f2a" />
      </svg>
      <div className="absolute inset-x-[-10%] bottom-[8%] h-[18%] bg-[radial-gradient(closest-side,#ffffff24,transparent)] motion-safe:animate-[peleja-mist_14s_ease-in-out_infinite_alternate]" />
      {[12, 28, 47, 63, 81, 92].map((x, i) => (
        <span key={x} className="absolute bottom-[6%] size-1.5 rounded-full bg-[#ff9a3c] opacity-0 shadow-[0_0_8px_2px_#ff7a24] motion-safe:animate-[peleja-ember_9s_linear_infinite]" style={{ left: `${x}%`, animationDelay: `${i * -1.700}s` }} />
      ))}
    </div>
  );
}
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: readonly (readonly [NoInfer<T>, string])[]; onChange(v: NoInfer<T>): void }) {
  return (
    <div role="tablist" className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-2">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => {
            sfx('tap');
            onChange(id);
          }}
          className={cn('min-h-11 shrink-0 rounded-lg border-2 border-[#1a1424] px-3.5 text-sm font-extrabold', value === id ? 'bg-[#1a1424] text-[#efe0bd]' : 'bg-white/60')}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export const Row = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn('flex items-center gap-3 rounded-lg border-2 border-[#1a1424] bg-white/55 p-2.5', className)}>{children}</div>;
export const Note = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-[#57452f]">{children}</p>;

/** Consulta ao servidor quando o painel abre (e quando `key` muda). */
export function useQuery<K extends PelejaOp>(op: K, input: PelejaInput<K>, key: string | number = '') {
  const [data, setData] = useState<PelejaOutput<K> | undefined>();
  const [error, setError] = useState<string | null>(null);
  const body = JSON.stringify(input);
  const link = usePeleja((s) => s.link);
  useEffect(() => {
    if (link !== 'online') return;
    let alive = true;
    void call(op, JSON.parse(body) as PelejaInput<K>).then((res) => {
      if (!alive) return;
      if (res.ok) setData(res.data);
      setError(res.ok ? null : res.error.message);
    });
    return () => {
      alive = false;
    };
  }, [op, body, key, link]);
  const put = useCallback((v: PelejaOutput<K>) => setData(v), []);
  return { data, error, put };
}
