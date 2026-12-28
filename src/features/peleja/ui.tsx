'use client';

import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PELEJA_CARDS, PELEJA_RANKS, PELEJA_RARITY_NAMES, pelejaRank, pelejaUpgrade, type PelejaCardId, type PelejaInput, type PelejaOp, type PelejaOutput, type PelejaPack, type PelejaRarity } from '@/contracts';
import { cn } from '@/lib/utils';
import { puppet } from './art/puppets';
import { sfx } from './audio';
import { call } from './connection';
import { slab } from './fonts';
import { usePeleja } from './store';

export const RARITY_BG: Record<PelejaRarity, string> = {
  folheto: 'linear-gradient(#a9cdb0,#7fae8c)',
  xilo: 'linear-gradient(#f4cd6a,#dc9427)',
  reliquia: 'linear-gradient(#dd86a6,#a93f6c)',
  lenda: 'repeating-conic-gradient(from 0deg at 50% 62%,#2fa79d 0 12deg,#1c7f7b 12deg 24deg)',
};
const RARITY_INK: Record<PelejaRarity, string> = { folheto: '#2f6a45', xilo: '#8f5607', reliquia: '#7d2049', lenda: '#0d5956' };

/** Retrato desenhado com a mesma arte do campo. */
export function Portrait({ id, side = 0, className, zoom = 1 }: { id: Parameters<typeof puppet>[0]; side?: 0 | 1; className?: string; zoom?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const s = puppet(id, side, 2);
    const small = id === 'calangos' ? 1.35 : 1;
    const view = 158 / zoom / small;
    canvas.width = canvas.height = 260;
    const k = 260 / view;
    // Centro do desenho um pouco acima dos pés.
    const cy = s.oy - (id === 'calangos' ? 26 : id === 'coreto' || id === 'violeiro' ? 78 : 64);
    c.drawImage(s.image, 130 - s.ox * k, 130 - cy * k, s.w * k, s.h * k);
  }, [id, side, zoom]);
  return <canvas ref={ref} aria-hidden className={cn('aspect-square', className)} />;
}

/** Sanfoninha com o custo em fôlego. */
export const CostTag = ({ cost, className }: { cost: number; className?: string }) => (
  <span className={cn(slab.className, 'grid size-[1.9em] place-items-center rounded-[.35em] border-[.14em] border-[#1d1411] bg-[#1f66ad] text-white', className)}>{cost}</span>
);

/** Carta: capa de folheto com o retrato. Tamanho vem do `text-*` e da largura de fora. */
export function CardFace({ id, level, copies, dim, className, children }: { id: PelejaCardId; level?: number; copies?: number; dim?: boolean; className?: string; children?: ReactNode }) {
  const def = PELEJA_CARDS[id];
  const need = level !== undefined ? pelejaUpgrade(id, level) : null;
  const ready = need !== null && copies !== undefined && copies >= need.copies;
  return (
    <span className={cn('relative block w-full rounded-lg border-[3px] border-[#1d1411] bg-[#f7e9c9] p-[3px] text-[#1d1411] shadow-[0_3px_0_#1d1411]', className)}>
      <span className="relative block aspect-[1/1.08] overflow-hidden rounded-[5px]" style={{ background: RARITY_BG[def.rarity] }}>
        <Portrait id={id} className={cn('absolute inset-x-0 top-[2%] w-full', dim && 'opacity-60 brightness-0')} />
        {children}
      </span>
      <span className="grid h-[2.3em] place-items-center text-center text-[.92em] leading-[1.02] font-extrabold tracking-tight">{def.name}</span>
      {level !== undefined && (
        <span className="relative block h-[1.45em] overflow-hidden rounded-[4px] bg-[#1d1411] text-center text-[.88em] leading-[1.5em] font-bold text-white">
          {copies !== undefined && need && <span className={cn('absolute inset-y-0 left-0', ready ? 'bg-[#3f8a3c]' : 'bg-[#8f5607]')} style={{ width: `${Math.min(100, (copies / need.copies) * 100)}%` }} />}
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
    <circle cx="12" cy="12" r="10" fill="#e3a32c" stroke="#1d1411" strokeWidth="2" />
    <circle cx="12" cy="12" r="6.4" fill="#ffd25e" stroke="#8f5607" strokeWidth="1.4" />
    <path d="M12 8.500v7M9.500 10h3.800a1.600 1.600 0 0 1 0 3.200H10" fill="none" stroke="#8f5607" strokeWidth="1.700" strokeLinecap="round" />
  </svg>
);
/** Troféu do jogo: chapéu de couro estrelado. */
export const Hat = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={cn('inline-block size-5 shrink-0', className)}>
    <path d="M1.500 15C3 6 7 3 12 3s9 3 10.500 12c-3 3.500-6 1.500-10.500 1.500S4.500 18.500 1.500 15Z" fill="#a8622f" stroke="#1d1411" strokeWidth="1.800" strokeLinejoin="round" />
    <path d="m12 6 1.300 2.700 2.900.4-2.100 2 .5 2.900-2.600-1.400L9.400 14l.5-2.900-2.100-2 2.900-.4Z" fill="#ffd25e" stroke="#1d1411" strokeWidth=".9" strokeLinejoin="round" />
  </svg>
);
export function Envelope({ pack, className }: { pack: PelejaPack; className?: string }) {
  const [fill, dark] = { feira: ['#e9c987', '#c4562f'], diario: ['#a9cdb0', '#2f6a45'], patente: ['#dd86a6', '#7d2049'] }[pack];
  return (
    <svg viewBox="0 0 64 50" aria-hidden className={cn('w-16', className)}>
      <rect x="3" y="4" width="58" height="42" rx="4" fill={fill} stroke="#1d1411" strokeWidth="3" />
      <path d="M4 7 32 29 60 7M4 44l20-20m16 0 20 20" fill="none" stroke="#1d1411" strokeWidth="2.600" strokeLinejoin="round" />
      <circle cx="32" cy="28" r="8.500" fill={dark} stroke="#1d1411" strokeWidth="2.400" />
      <path d="m32 22.500 1.700 3.500 3.800.5-2.800 2.600.7 3.800-3.400-1.900-3.400 1.900.7-3.800-2.800-2.600 3.800-.5Z" fill="#ffd25e" />
    </svg>
  );
}

const RANK_TONES = [
  ['#c9b28a', '#7b4627'],
  ['#a9cdb0', '#2f6a45'],
  ['#f4cd6a', '#c4562f'],
  ['#7fb6dd', '#1f66ad'],
  ['#dd86a6', '#a93f6c'],
  ['#ef8a4a', '#8c2b1a'],
  ['#8d83c9', '#322a5c'],
  ['#ffd25e', '#0d5956'],
];
/** Brasão da patente: roda de chita com o número de pétalas crescendo. */
export function RankBadge({ trophies, className }: { trophies: number; className?: string }) {
  const { tier, name, division } = pelejaRank(trophies);
  const [light, dark] = RANK_TONES[tier];
  const petals = 5 + tier;
  return (
    <svg viewBox="0 0 80 80" role="img" aria-label={`Patente ${name} ${division}`} className={cn('size-16 shrink-0', className)}>
      {Array.from({ length: petals }, (_, i) => (
        <ellipse key={i} cx="40" cy="15" rx={Math.min(11, 74 / petals)} ry="13" transform={`rotate(${(360 / petals) * i} 40 40)`} fill={i % 2 && petals % 2 === 0 ? '#f7e9c9' : light} stroke="#1d1411" strokeWidth="2.500" />
      ))}
      <circle cx="40" cy="40" r="22" fill={dark} stroke="#1d1411" strokeWidth="3" />
      <circle cx="40" cy="40" r="17" fill="none" stroke={light} strokeWidth="1.600" strokeDasharray="3 3" />
      <text x="40" y={division ? 47 : 48} textAnchor="middle" fontSize={division === 'III' ? 17 : 20} fontWeight="900" fill="#fff" fontFamily="serif">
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
  red: 'bg-[#c62f22] text-white shadow-[0_4px_0_#1d1411]',
  blue: 'bg-[#1f66ad] text-white shadow-[0_4px_0_#1d1411]',
  gold: 'bg-[#f2b632] text-[#1d1411] shadow-[0_4px_0_#1d1411]',
  green: 'bg-[#3f8a3c] text-white shadow-[0_4px_0_#1d1411]',
  paper: 'bg-[#f7e9c9] text-[#1d1411] shadow-[0_4px_0_#1d1411]',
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
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-[3px] border-[#1d1411] px-4 py-1.5 text-sm font-extrabold transition active:translate-y-1 active:shadow-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#ffd25e] disabled:opacity-55 disabled:grayscale',
        TONES[tone],
        className,
      )}
    >
      {children}
    </button>
  );
}
export const Slab = ({ as: As = 'h2', className, children }: { as?: 'h1' | 'h2' | 'h3' | 'p' | 'span'; className?: string; children: ReactNode }) => <As className={cn(slab.className, 'leading-none font-normal', className)}>{children}</As>;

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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1d1411]/65 sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('flex max-h-[92%] w-full flex-col rounded-t-2xl border-[3px] border-[#1d1411] bg-[#f7e9c9] text-[#1d1411] outline-none motion-safe:animate-in motion-safe:slide-in-from-bottom-10 motion-safe:duration-200 sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-xl')}
      >
        <Bunting className="-mt-px h-5 shrink-0 rounded-t-xl" />
        <header className="flex items-center gap-3 px-4 pt-1 pb-2">
          <Slab className="flex-1 text-2xl text-[#c62f22]">{title}</Slab>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-11 place-items-center rounded-lg border-[3px] border-[#1d1411] bg-white focus-visible:outline-3 focus-visible:outline-[#1f66ad]">
            <X className="size-5" strokeWidth={3} />
          </button>
        </header>
        {tabs}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}
const FLAGS = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20'>${['#c62f22', '#f2b632', '#1f66ad', '#3f8a3c', '#d8577c'].map((f, i) => `<path d='M${i * 20 + 2} 1h16v17l-8-6-8 6Z' fill='${f}' stroke='#1d1411' stroke-width='1.5'/>`).join('')}<path d='M0 1.5h100' stroke='#1d1411' stroke-width='3'/></svg>`,
)}")`;
/** Varal de bandeirinhas: repete na largura que houver. */
export const Bunting = ({ className }: { className?: string }) => <div aria-hidden className={cn('w-full bg-repeat-x', className)} style={{ backgroundImage: FLAGS, backgroundSize: 'auto 100%' }} />;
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
          className={cn('min-h-11 shrink-0 rounded-lg border-2 border-[#1d1411] px-3.5 text-sm font-extrabold', value === id ? 'bg-[#1d1411] text-[#f7e9c9]' : 'bg-white/60')}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export const Row = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn('flex items-center gap-3 rounded-lg border-2 border-[#1d1411] bg-white/55 p-2.5', className)}>{children}</div>;
export const Note = ({ children }: { children: ReactNode }) => <p className="py-8 text-center text-sm text-[#5d4433]">{children}</p>;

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
