'use client';

import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  PELEJA_CARDS,
  PELEJA_RANKS,
  PELEJA_RARITY_NAMES,
  pelejaLevel,
  pelejaRank,
  pelejaUpgrade,
  type PelejaCardId,
  type PelejaInput,
  type PelejaOp,
  type PelejaOutput,
  type PelejaPack,
  type PelejaRarity,
} from '@/contracts';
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
const RARITY_INK: Record<PelejaRarity, string> = {
  ferro: '#464e63',
  prata: '#2f6390',
  ouro: '#8a5316',
  coroa: '#6a2bb0',
};

/** Enquadramento: largura vista e altura do centro, em unidades do desenho. */
type Framed = Parameters<typeof puppet>[0];
const FRAMING: Partial<Record<Framed, readonly [number, number]>> = {
  heliografa: [150, 62], arrancada: [150, 60], prumo: [146, 64], queimada: [150, 64], zenite: [176, 66], pararraio: [134, 62], garua: [160, 74], furacao: [176, 80], respingos: [104, 42], mergulhao: [140, 52], vigias: [138, 56], atalho: [140, 58], corujas: [122, 46], nocaute: [142, 58], sepulcro: [158, 60], badalada: [150, 66],
  planadores: [150, 66], dirigivel: [156, 52], correnteza: [140, 58], quedalivre: [156, 58], barao: [168, 74], monarca: [204, 64], capangas: [126, 52], guindaste: [156, 52], granada: [152, 68], helice: [186, 58], ninguem: [152, 66], chefona: [168, 76], mudas: [116, 50], casca: [146, 58], espinho: [138, 54], trepadeira: [140, 58], jurema: [170, 62], musgo: [148, 66],
  fagulhas: [110, 46], bigorna: [140, 58], ariete: [128, 48], macarico: [164, 74], vulcanica: [206, 66], voraz: [162, 64], vultos: [106, 42], maquinista: [146, 58], algema: [142, 62], expresso: [168, 50], telhado: [156, 54], coveiro: [150, 64], compressor: [206, 60], robozinhos: [116, 50], chavemestra: [148, 58], bobina: [150, 62], britadeira: [148, 60], frigorifico: [150, 58], monolito: [200, 84],
  dossies: [134, 54], virgula: [146, 60], serena: [138, 62], replay: [150, 58], breu: [156, 58], censora: [162, 74], onca: [168, 54],
  holofote: [172, 76], hangar: [168, 74], morteiro: [142, 46], reator: [156, 68], torreta: [140, 56], antena: [168, 74], torre: [196, 92], castelo: [190, 82],
  aurora: [130, 54], enchente: [136, 52], toque: [132, 58], folego: [138, 54], fumaca: [134, 46], esporos: [130, 54], blindagem: [134, 54], vortice: [136, 56], apagao: [142, 54],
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

const Lock = () => (
  <svg viewBox="0 0 20 22" aria-hidden className="h-[1.7em]">
    <path d="M5 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="#fff" strokeWidth="2.600" />
    <rect x="2.500" y="9.500" width="15" height="11" rx="2.500" fill="#ffd84a" stroke="#1a1424" strokeWidth="2" />
  </svg>
);

/** Carta: moldura do metal da raridade em volta do retrato. Tamanho vem do `text-*` e da largura de fora. */
export function CardFace({
  id,
  locked,
  level,
  copies,
  dim,
  live,
  className,
  children,
}: {
  id: PelejaCardId;
  locked?: string;
  level?: number;
  copies?: number;
  dim?: boolean;
  live?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const def = PELEJA_CARDS[id];
  const need = level !== undefined ? pelejaUpgrade(id, level) : null;
  const ready = need !== null && copies !== undefined && copies >= need.copies;
  return (
    <span className={cn('relative block w-full rounded-lg border-2 border-[#1a1424] p-[3px] text-[#1a1424] shadow-[0_3px_6px_#0009]', className)} style={{ background: RARITY_FRAME[def.rarity] }}>
      <span className="relative block aspect-[1/1.08] overflow-hidden rounded-[5px] border border-[#1a1424]" style={{ background: RARITY_BG[def.rarity] }}>
        <Portrait id={id} live={live} className={cn('absolute inset-x-0 top-[2%] w-full', dim && 'opacity-60 brightness-0')} />
        {locked && (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-[#17123c]/70 px-1 text-center text-[1.05em] leading-tight font-extrabold text-white">
            <Lock />
            {locked}
          </span>
        )}
        {children}
      </span>
      <span className="my-[2px] grid h-[2.3em] place-items-center rounded-[3px] bg-[#f2f0ff] text-center text-[.92em] leading-[1.02] font-extrabold tracking-tight">{def.name}</span>
      {level !== undefined && (
        <span className="relative block h-[1.45em] overflow-hidden rounded-[4px] bg-[#1a1424] text-center text-[.88em] leading-[1.5em] font-bold text-white">
          {copies !== undefined && need && (
            <span
              className={cn('absolute inset-y-0 left-0', ready ? 'bg-[#3c7a47]' : 'bg-[#8f5607]')}
              style={{
                width: `${Math.min(100, (copies / need.copies) * 100)}%`,
              }}
            />
          )}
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
/** Troféu. */
export const Cup = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={cn('inline-block size-5 shrink-0', className)}>
    <path d="M5 5H1.800c0 4 1.500 6.500 5 7M19 5h3.200c0 4-1.500 6.500-5 7" fill="none" stroke="#1a1424" strokeWidth="2.400" />
    <path d="M5 2.500h14c0 7-1.500 11.500-5.500 12.500v3h3.500v3.500H7V18h3.500v-3C6.500 14 5 9.500 5 2.500Z" fill="#f0b840" stroke="#1a1424" strokeWidth="1.800" strokeLinejoin="round" />
    <path d="m12 5 2 2.800-2 3-2-3Z" fill="#d42a48" />
  </svg>
);
/** Cápsula de prêmio: foguetinho com aletas e uma estrela na janela. */
export function Chest({ pack, className }: { pack: PelejaPack; className?: string }) {
  const [shell, dark, trim] = { feira: ['#5aa8ff', '#2456b8', '#ffd84a'], diario: ['#5fdc9a', '#1f7a55', '#ff8a5c'], patente: ['#c07aff', '#5a24a8', '#ffd84a'] }[pack];
  const ink = { stroke: '#1a1424', strokeWidth: 2.4, strokeLinejoin: 'round' } as const;
  return (
    <svg viewBox="0 0 64 72" aria-hidden className={cn('w-16', className)}>
      <path d="M24 58c0 6 4 8 8 13 4-5 8-7 8-13Z" fill="#ff8a2a" {...ink} />
      <path d="M17 36 5 50v13l14-8ZM47 36l12 14v13l-14-8Z" fill={trim} {...ink} />
      <path d="M32 2C19 12 15 24 15 38c0 8 2 15 5 20h24c3-5 5-12 5-20C49 24 45 12 32 2Z" fill={shell} {...ink} />
      <path d="M32 2c-7 5.500-11.500 11.500-14 18h28C43.500 13.500 39 7.500 32 2Z" fill={dark} {...ink} />
      <path d="M20 26c-1.500 7-1.500 15 0 22" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".6" />
      <rect x="19" y="54" width="26" height="6" rx="2" fill={dark} {...ink} />
      <circle cx="33" cy="37" r="11" fill="#17123c" stroke={trim} strokeWidth="3" />
      <path d="m33 29.500 2.300 4.900 5.300.7-3.900 3.700 1 5.300-4.700-2.600-4.700 2.600 1-5.300-3.900-3.700 5.300-.7Z" fill="#fff3b8" />
    </svg>
  );
}

const RANK_TONES = [
  ['#a88a68', '#6b4a30'],
  ['#a9b5c6', '#56617a'],
  ['#8fc0ee', '#2f62d0'],
  ['#8fcf9a', '#2f6b45'],
  ['#f0c25a', '#d42a48'],
  ['#ffd778', '#7d2b8c'],
  ['#e9c6ff', '#4a2a9c'],
  ['#ffe9a0', '#1a1424'],
];
/** Brasão da patente: ganha espadas, coroa e asas conforme sobe. */
export function RankBadge({ trophies, className }: { trophies: number; className?: string }) {
  const { tier, name, division } = pelejaRank(trophies);
  const [metal, field] = RANK_TONES[tier];
  const ink = {
    stroke: '#1a1424',
    strokeWidth: 2.4,
    strokeLinejoin: 'round',
  } as const;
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

/** Escudinho com o nível do jogador. */
export const LevelTag = ({ level, className }: { level: number; className?: string }) => (
  <span
    aria-label={`Nível ${level}`}
    className={cn(
      'inline-grid h-5 min-w-5 shrink-0 place-items-center rounded-t-[4px] rounded-b-[9px] border-2 border-[#1a1424] bg-[#1e9c8f] px-1 text-[11px] leading-none font-black text-white tabular-nums',
      className,
    )}
  >
    {level}
  </span>
);
/** Barra de experiência até o próximo nível. */
export function LevelBar({ xp, className }: { xp: number; className?: string }) {
  const { level, into, need } = pelejaLevel(xp);
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <LevelTag level={level} />
      <span className="h-3 flex-1 overflow-hidden rounded-full border-2 border-[#1a1424] bg-white">
        <span className="block h-full bg-[#1e9c8f] transition-[width] duration-700" style={{ width: `${(into / need) * 100}%` }} />
      </span>
      <span className="text-[11px] font-bold tabular-nums">
        {into}/{need} XP
      </span>
    </span>
  );
}

const TONES = {
  red: 'bg-[linear-gradient(#ff5670,#c01f42)] text-white shadow-[0_4px_0_#6a0c26]',
  blue: 'bg-[linear-gradient(#4f92ff,#2a56c8)] text-white shadow-[0_4px_0_#142e78]',
  gold: 'bg-[linear-gradient(#ffe66a,#ffb02a)] text-[#1a1424] shadow-[0_4px_0_#7a4a12]',
  green: 'bg-[linear-gradient(#2f9a62,#1a6e48)] text-white shadow-[0_4px_0_#0d4028]',
  paper: 'bg-[linear-gradient(#ffffff,#d6d4f4)] text-[#1a1424] shadow-[0_4px_0_#7a76a8]',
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
export const Title = ({ as: As = 'h2', className, children }: { as?: 'h1' | 'h2' | 'h3' | 'p' | 'span'; className?: string; children: ReactNode }) => (
  <As className={cn(royal.className, 'leading-none font-normal', className)}>{children}</As>
);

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
        className={cn(
          'flex max-h-[92%] w-full flex-col rounded-t-2xl border-[3px] border-[#ffc93c] bg-[#f2f0ff] bg-[radial-gradient(circle_at_50%_0,#ffffff,#dcdcff)] text-[#1a1424] shadow-[0_0_0_3px_#1a1424] outline-none motion-safe:animate-in motion-safe:slide-in-from-bottom-10 motion-safe:duration-200 sm:rounded-2xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-xl',
        )}
      >
        <Trim className="-mt-px h-5 shrink-0 rounded-t-xl" />
        <header className="flex items-center gap-3 px-4 pt-1 pb-2">
          <Title className="flex-1 text-2xl text-[#d42a48]">{title}</Title>
          <button
            type="button"
            aria-label="Fechar"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-lg border-[3px] border-[#1a1424] bg-white focus-visible:outline-3 focus-visible:outline-[#2f62d0]"
          >
            <X className="size-5" strokeWidth={3} />
          </button>
        </header>
        {tabs}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}
const LACE = `url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 20'><path d='M0 3h40v7H0Z' fill='#ffc93c' stroke='#1a1424' stroke-width='1.600'/><path d='m20 0 2.600 5 5.600.6-4.200 3.800 1.200 5.600-5.200-2.900-5.200 2.900 1.200-5.600-4.200-3.800 5.600-.6Z' fill='#ff5f8f' stroke='#1a1424' stroke-width='1.600'/><circle cx='0' cy='6.500' r='2.600' fill='#ffe9a0'/><circle cx='40' cy='6.500' r='2.600' fill='#ffe9a0'/></svg>")}")`;
/** Faixa com estrelas: repete na largura que houver. */
export const Trim = ({ className }: { className?: string }) => <div aria-hidden className={cn('w-full bg-repeat-x', className)} style={{ backgroundImage: LACE, backgroundSize: 'auto 100%' }} />;

/** Nome do jogo: capa ao vento atrás das letras, como capa de gibi. */
export const Logo = ({ as: As = 'h1', className }: { as?: 'h1' | 'span'; className?: string }) => (
  <As aria-label="Capas em Duelo" className={cn(royal.className, 'relative inline-flex -rotate-3 flex-col items-center leading-[.84]', className)}>
    <svg aria-hidden viewBox="0 0 200 110" preserveAspectRatio="none" className="absolute -inset-x-[.35em] -inset-y-[.22em] -z-10 h-[calc(100%+.44em)] w-[calc(100%+.7em)]">
      <path d="M8 14 192 4 180 40 196 62 176 74 184 104 128 94 96 108 66 92 14 102 24 66 4 46Z" fill="#e8402a" stroke="#1a1424" strokeWidth="5" strokeLinejoin="round" />
      <path d="M8 14 192 4 180 40 20 52Z" fill="#ff7a3a" opacity=".55" />
    </svg>
    <span className="bg-[linear-gradient(#ffffff,#fff0c0_45%,#ffc23a)] bg-clip-text px-[.1em] text-[1.05em] text-transparent [filter:drop-shadow(0_3px_0_#1a1424)]">CAPAS</span>
    <span className="bg-[linear-gradient(#ffffff,#c8fff4_45%,#3ad0bc)] bg-clip-text px-[.1em] text-[.6em] text-transparent [filter:drop-shadow(0_2px_0_#1a1424)]">EM DUELO</span>
  </As>
);

const STARS = Array.from({ length: 46 }, (_, i) => [(i * 61.8) % 400, (i * 37.7) % 420, 0.5 + ((i * 7) % 5) / 4]);
/** Prédios em silhueta: posição, largura, altura e tipo de telhado. */
const skyline = (seed: number, n: number, low: number, high: number) =>
  Array.from({ length: n }, (_, i) => {
    const w = 400 / n;
    return { x: i * w - 2, w: w + 4, h: low + ((i * seed) % 17) * ((high - low) / 16), top: (i * seed) % 4 };
  });
const FAR = skyline(7, 13, 130, 250);
const NEAR = skyline(5, 9, 70, 170);
const City = ({ list, fill, light }: { list: typeof FAR; fill: string; light: string }) => (
  <>
    {list.map(({ x, w, h, top }, i) => (
      <g key={i}>
        <path
          d={`M${x} 602V${600 - h}${top === 0 ? `l${w / 2}-26 ${w / 2} 26` : top === 1 ? `v-12h${w * 0.55}v12h${w * 0.45}` : top === 2 ? `h${w * 0.45}v-34h4v34h${w * 0.55 - 4}` : `h${w}`}V602Z`}
          fill={fill}
        />
        {Array.from({ length: Math.floor(h / 22) * 3 }, (_, k) =>
          (k * 7 + i * 5) % 4 === 0 ? <path key={k} d={`M${x + w * (0.2 + (k % 3) * 0.24)} ${600 - h + 14 + Math.floor(k / 3) * 22}h5v8h-5Z`} fill={light} opacity=".85" /> : null,
        )}
      </g>
    ))}
  </>
);
/** Cidade no fim da tarde, com retícula de gibi e heróis riscando o céu. */
export function NightScene({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none overflow-hidden', className)}>
      <style>
        {
          '@keyframes peleja-float{from{transform:translateX(-10px)}to{transform:translateX(10px)}}@keyframes peleja-comet{0%{transform:translate(0,0);opacity:0}4%{opacity:1}16%,100%{transform:translate(-70vw,-34vh);opacity:0}}'
        }
      </style>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="peleja-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#10204a" />
            <stop offset=".45" stopColor="#1f5a8c" />
            <stop offset=".74" stopColor="#ff9a5a" />
            <stop offset="1" stopColor="#ffd98a" />
          </linearGradient>
          <pattern id="peleja-dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
            <circle cx="4.500" cy="4.500" r="1.700" fill="#fff" />
          </pattern>
          <linearGradient id="peleja-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset=".3" stopColor="#000" />
            <stop offset=".75" stopColor="#fff" />
          </linearGradient>
          <mask id="peleja-mask">
            <path d="M0 0h400v600H0Z" fill="url(#peleja-fade)" />
          </mask>
        </defs>
        <path d="M0 0h400v600H0Z" fill="url(#peleja-sky)" />
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y * 0.6} r={r} fill="#fff" opacity=".7" />
        ))}
        <circle cx="206" cy="396" r="74" fill="#fff0b8" />
        <path d="M0 0h400v600H0Z" fill="url(#peleja-dots)" opacity=".16" mask="url(#peleja-mask)" />
      </svg>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full motion-safe:animate-[peleja-float_16s_ease-in-out_infinite_alternate]">
        <g fill="#ffe3c0" opacity=".75">
          <path d="M20 270c4-16 26-18 32-6 10-14 34-8 34 6 12 0 14 14 0 14H24c-14 0-16-14-4-14Z" />
          <path d="M292 222c4-14 24-16 30-4 10-12 30-6 30 6 12 0 12 12 0 12h-58c-12 0-14-14-2-14Z" />
        </g>
      </svg>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <City list={FAR} fill="#3a4a86" light="#ffcf8a" />
        <City list={NEAR} fill="#17214e" light="#ffe9a0" />
      </svg>
      {[30, 58, 92].map((y, i) => (
        <span
          key={y}
          className="absolute right-0 h-[4px] w-28 origin-right rotate-[24deg] rounded-full bg-[linear-gradient(90deg,#fff,#ffcf5a99,transparent)] opacity-0 motion-safe:animate-[peleja-comet_9s_linear_infinite]"
          style={{ top: `${y / 1.6}%`, animationDelay: `${i * 3.1}s` }}
        />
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
          className={cn('min-h-11 shrink-0 rounded-lg border-2 border-[#1a1424] px-3.5 text-sm font-extrabold', value === id ? 'bg-[#1a1424] text-[#f2f0ff]' : 'bg-white/60')}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export const Row = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn('flex items-center gap-3 rounded-lg border-2 border-[#1a1424] bg-white/55 p-2.5', className)}>{children}</div>
);
export const Note = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-[#474264]">{children}</p>;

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
