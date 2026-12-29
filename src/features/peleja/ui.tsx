'use client';

import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  PELEJA_CARDS,
  PELEJA_RANKS,
  PELEJA_RARITY_NAMES,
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
  astra: [150, 62], nilo: [150, 60], vega: [146, 64], eclipse: [150, 64], zenite: [176, 66], trovao: [134, 62], moncao: [160, 74], tufao: [176, 80], goteiras: [104, 42], poca: [140, 52], ponteiros: [138, 56], tique: [140, 58], cuco: [122, 46], iris: [142, 58], ampulheta: [158, 60], meianoite: [150, 66],
  pipas: [150, 66], baleote: [156, 52], arpao: [140, 58], ciro: [156, 58], nimbo: [168, 74], leviata: [204, 64], palhacos: [126, 52], forcudo: [156, 52], malabar: [152, 68], lola: [186, 58], mascara: [152, 66], rainha: [168, 76], brotos: [116, 50], cacto: [146, 58], rosa: [138, 54], erva: [140, 58], jade: [170, 62], orquidea: [148, 66],
  pimentas: [110, 46], rolo: [140, 58], bolinho: [128, 48], wok: [164, 74], caramelo: [206, 66], gula: [162, 64], lanternas: [106, 42], brasa: [146, 58], sonia: [142, 62], vagao: [168, 50], gato: [156, 54], condutor: [150, 64], locomotiva: [206, 60], parafusos: [116, 50], bia: [148, 58], ima: [150, 62], britadeira: [148, 60], geladeira: [150, 58], mega: [200, 84],
  origamis: [134, 54], marcador: [146, 60], poeta: [138, 62], rascunho: [150, 58], borrao: [156, 58], pagina: [162, 74], louva: [168, 54],
  farol: [172, 76], ninho: [168, 74], canhao: [142, 46], estufa: [156, 68], torreta: [140, 56], estante: [168, 74], torre: [196, 92], castelo: [190, 82],
  pacote: [130, 54], enxurrada: [136, 52], pausa: [132, 58], hora: [138, 54], confete: [134, 46], polen: [130, 54], sopa: [134, 54], tunel: [136, 56], curto: [142, 54],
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

/** Nome do jogo, inclinado como título de episódio. */
export const Logo = ({ as: As = 'h1', className }: { as?: 'h1' | 'span'; className?: string }) => (
  <As className={cn(royal.className, 'inline-flex -rotate-3 flex-col items-center leading-[.84]', className)}>
    <span className="bg-[linear-gradient(#ffffff,#ffe14a_45%,#ff7a2a)] bg-clip-text px-[.1em] text-[1.15em] text-transparent [filter:drop-shadow(0_3px_0_#1a1424)_drop-shadow(0_0_12px_#ff5fa8aa)]">
      DEZ
    </span>
    <span className="bg-[linear-gradient(#ffffff,#8fe9ff_45%,#5a7aff)] bg-clip-text px-[.1em] text-[.78em] text-transparent [filter:drop-shadow(0_3px_0_#1a1424)_drop-shadow(0_0_12px_#59a8ffaa)]">
      MUNDOS
    </span>
  </As>
);

const STARS = Array.from({ length: 46 }, (_, i) => [(i * 61.8) % 400, (i * 37.7) % 420, 0.5 + ((i * 7) % 5) / 4]);
/** Ilha solta no céu: cada uma leva um pedaço de mundo. */
const Island = ({ x, y, s, top, rock, children }: { x: number; y: number; s: number; top: string; rock: string; children?: ReactNode }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-62 0C-50 26-26 34-14 62-6 78 6 78 14 58 24 34 52 26 62 0Z" fill={rock} />
    <path d="M-20 12-8 44 0 14ZM14 10 20 36 32 8Z" fill="#fff" opacity=".1" />
    <path d="M-66 0C-60-14-30-16 0-15S60-14 66 0C40 12-40 12-66 0Z" fill={top} />
    {children}
  </g>
);
/** Céu entre os mundos: planeta, ilhas soltas e cometas passando. */
export function NightScene({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none overflow-hidden', className)}>
      <style>
        {
          '@keyframes peleja-float{from{transform:translateY(-7px)}to{transform:translateY(7px)}}@keyframes peleja-comet{0%{transform:translate(0,0);opacity:0}4%{opacity:1}16%,100%{transform:translate(-70vw,42vh);opacity:0}}'
        }
      </style>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="peleja-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#130f3a" />
            <stop offset=".45" stopColor="#3a2a8c" />
            <stop offset=".78" stopColor="#c04a9c" />
            <stop offset="1" stopColor="#ff9a6a" />
          </linearGradient>
          <linearGradient id="peleja-planet" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffe6b0" />
            <stop offset="1" stopColor="#e0609a" />
          </linearGradient>
        </defs>
        <path d="M0 0h400v600H0Z" fill="url(#peleja-sky)" />
        {STARS.map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity=".8" />
        ))}
        <circle cx="318" cy="104" r="40" fill="url(#peleja-planet)" />
        <ellipse cx="318" cy="104" rx="66" ry="13" transform="rotate(-18 318 104)" fill="none" stroke="#ffe9c4" strokeWidth="5" opacity=".85" />
        <path d="M282 98a40 40 0 0 1 74-8" fill="none" stroke="url(#peleja-planet)" strokeWidth="9" />
      </svg>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMinYMax meet" className="absolute inset-0 size-full motion-safe:animate-[peleja-float_7s_ease-in-out_infinite_alternate]">
        <Island x={66} y={232} s={0.62} top="#6fd08a" rock="#5a3f8c">
          <path d="M-24-12v-34h12v34ZM-32-44l14-20 14 20Z" fill="#ff7a8a" />
          <circle cx="24" cy="-30" r="17" fill="#3fa87a" />
        </Island>
        <Island x={48} y={420} s={0.86} top="#9fe8ff" rock="#3f3a80">
          <path d="M-18-12v-46h36v46ZM-24-58 0-82l24 24Z" fill="#6a7ae0" />
          <circle cy="-44" r="11" fill="#fff6d8" />
          <path d="M0-52v8l6 4" stroke="#1a1424" strokeWidth="2.500" fill="none" />
        </Island>
      </svg>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMaxYMax meet" className="absolute inset-0 size-full motion-safe:animate-[peleja-float_9s_ease-in-out_infinite_alternate]">
        <Island x={344} y={318} s={0.72} top="#ffcf6b" rock="#4a357c">
          <path d="M-34-12C-34-48 34-48 34-12Z" fill="#e2445c" />
          <path d="M-12-38C-14-28-14-20-12-12h24c2-8 2-16 0-26Z" fill="#fff" />
          <path d="M0-40v-20l18 7-18 6" fill="#ffe14a" />
        </Island>
      </svg>
      <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        {[
          [30, 572, 58, '#fff1fa'],
          [104, 590, 66, '#ffe0f0'],
          [186, 584, 58, '#fff1fa'],
          [262, 594, 70, '#ffe0f0'],
          [348, 578, 64, '#fff1fa'],
        ].map(([x, y, r, c]) => (
          <circle key={x} cx={x} cy={y} r={r} fill={String(c)} opacity=".9" />
        ))}
      </svg>
      {[18, 52, 84].map((y, i) => (
        <span
          key={y}
          className="absolute right-0 h-[3px] w-28 origin-right -rotate-[31deg] rounded-full bg-[linear-gradient(90deg,#fff,#8fe9ff88,transparent)] opacity-0 motion-safe:animate-[peleja-comet_9s_linear_infinite]"
          style={{ top: `${y / 2.4}%`, animationDelay: `${i * 3.1}s` }}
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
