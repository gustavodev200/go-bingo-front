'use client';

import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ReinosBuildingType, ReinosEmblem, ReinosInput, ReinosOp, ReinosOutput, ReinosResource } from '@/contracts';
import { cn } from '@/lib/utils';
import { sfx } from './audio';
import { call } from './connection';
import { buildingSprite } from './engine/building-art';
import { unitSprite } from './engine/unit-art';
import { short } from './format';
import { serverNow, useReinos } from './store';

/** Canto de folha: a assinatura visual do jogo. */
export const LEAF = 'rounded-[18px_5px_18px_5px]';

export function useNow(every = 1000): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}

/** Consulta ao servidor quando o painel abre (e quando `key` muda). */
export function useQuery<K extends ReinosOp>(op: K, input: ReinosInput<K>, key: string | number = '') {
  const [data, setData] = useState<ReinosOutput<K> | undefined>();
  const [error, setError] = useState<string | null>(null);
  const body = JSON.stringify(input);
  const link = useReinos((s) => s.link);
  const load = useCallback(async () => {
    const res = await call(op, JSON.parse(body) as ReinosInput<K>);
    if (res.ok) {
      setData(res.data);
      setError(null);
    } else setError(res.error.message);
  }, [op, body]);
  useEffect(() => {
    if (link !== 'online') return;
    let alive = true;
    void call(op, JSON.parse(body) as ReinosInput<K>).then((res) => {
      if (!alive) return;
      if (res.ok) setData(res.data);
      setError(res.ok ? null : res.error.message);
    });
    return () => {
      alive = false;
    };
  }, [op, body, key, link]);
  return { data, error, reload: load, setData };
}

export function ResIcon({ id, className }: { id: ReinosResource; className?: string }) {
  const c = cn('inline-block size-5 shrink-0', className);
  if (id === 'amber')
    return (
      <svg viewBox="0 0 24 24" aria-hidden className={c}>
        <path d="M12 1 21 9 12 23 3 9Z" fill="#f5a623" stroke="#6d3a0c" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M12 1 15 9 12 23 9 9Z" fill="#ffd36b" />
      </svg>
    );
  if (id === 'sap')
    return (
      <svg viewBox="0 0 24 24" aria-hidden className={c}>
        <path d="M12 1.5C17 8 20 11.5 20 15.500a8 7.5 0 0 1-16 0C4 11.5 7 8 12 1.500Z" fill="#7ed957" stroke="#245c1f" strokeWidth="1.6" />
        <path d="M8 15a4 4 0 0 0 3 4" stroke="#e2ffd2" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    );
  if (id === 'moon')
    return (
      <svg viewBox="0 0 24 24" aria-hidden className={c}>
        <path d="M15 2a10.5 10.5 0 1 0 7 14A9 9 0 0 1 15 2Z" fill="#b9c4ff" stroke="#3c3f8f" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="19" cy="6" r="1.6" fill="#fff" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={c}>
      <path d="M8 22 4 12 8 3l4 9Zm8-1-4-8 5-11 4 10Z" fill="#59e0d0" stroke="#0f5c5a" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="m8 3 1 9-1 10m9-20-1 10v9" stroke="#d6fffa" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

const TONES = {
  leaf: 'bg-[#3f8f45] text-white shadow-[0_3px_0_#235a2b]',
  clay: 'bg-[#c4572f] text-white shadow-[0_3px_0_#7f3117]',
  cream: 'bg-[#efe0b8] text-[#3a2a1a] shadow-[0_3px_0_#bfa770]',
  crystal: 'bg-[#1c8f8a] text-white shadow-[0_3px_0_#0e5a58]',
} as const;
export function Btn({ tone = 'leaf', className, children, ...props }: React.ComponentProps<'button'> & { tone?: keyof typeof TONES }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(LEAF, 'inline-flex min-h-11 items-center justify-center gap-1.5 px-4 py-1.5 text-sm font-bold transition active:translate-y-0.5 active:shadow-none focus-visible:outline-3 focus-visible:outline-[#ffd36b] disabled:opacity-50 disabled:grayscale', TONES[tone], className)}
    >
      {children}
    </button>
  );
}

export function Cost({ pay, amount }: { pay: ReinosResource; amount: number }) {
  const have = useReinos((s) => s.snap?.wallet[pay] ?? 0);
  return (
    <span className={cn('inline-flex items-center gap-1 tabular-nums', have < amount && 'text-[#ffd0c2]')}>
      <ResIcon id={pay} className="size-4.5" />
      {amount === 0 ? 'Grátis' : short(amount)}
    </span>
  );
}

/** Folha de painel: gaveta no celular, janela central no desktop. */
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
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#0c1a10]/55 sm:items-center sm:p-6" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('flex max-h-[86%] w-full flex-col rounded-t-[28px] border-t-4 border-[#8a5a34] bg-[#fbf3dc] text-[#33261a] shadow-2xl outline-none motion-safe:animate-in motion-safe:slide-in-from-bottom-8 motion-safe:duration-200 sm:rounded-[34px_10px_34px_10px] sm:border-4', wide ? 'sm:max-w-3xl' : 'sm:max-w-xl')}
      >
        <header className="flex items-center gap-3 px-5 pt-3 pb-2">
          <h2 className="font-display flex-1 text-xl font-bold text-[#2c4f2c]">{title}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-[#c4572f] text-white focus-visible:outline-3 focus-visible:outline-[#2c4f2c]">
            <X className="size-5" />
          </button>
        </header>
        {tabs}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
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
          className={cn('min-h-11 shrink-0 rounded-full px-4 text-sm font-bold', value === id ? 'bg-[#2c4f2c] text-white' : 'bg-[#e9dbb4] text-[#5b4630]')}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(LEAF, 'flex items-center gap-3 bg-[#f1e4bf] p-2.5', className)}>{children}</div>;
}
export function Meter({ value, max, color = '#3f8f45', label }: { value: number; max: number; color?: string; label?: string }) {
  const k = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <span className="relative block h-4 w-full overflow-hidden rounded-full bg-[#33261a]/25">
      <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${k * 100}%`, background: color }} />
      {label && <span className="absolute inset-0 grid place-items-center text-[11px] leading-none font-bold text-white [text-shadow:0_1px_2px_#000]">{label}</span>}
    </span>
  );
}
export const Stars = ({ n, className }: { n: number; className?: string }) => (
  <span role="img" aria-label={`${n} de 3 estrelas`} className={cn('inline-flex tracking-tight', className)}>
    {[1, 2, 3].map((i) => (
      <span key={i} aria-hidden className={i <= n ? 'text-[#e8a013]' : 'text-[#33261a]/25'}>
        ★
      </span>
    ))}
  </span>
);
export const Note = ({ children }: { children: ReactNode }) => <p className="py-6 text-center text-sm text-[#6b563d]">{children}</p>;

/** Retrato desenhado com a mesma arte do mapa. */
export function Portrait({ unit, building, level = 1, size = 56, className }: { unit?: Parameters<typeof unitSprite>[0]; building?: ReinosBuildingType; level?: number; size?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const s = unit ? unitSprite(unit, 0) : building ? buildingSprite(building, level) : null;
    if (!s) return;
    const px = size * 2;
    canvas.width = px;
    canvas.height = px;
    // Prédios têm folga no alto do sprite: recorta para o desenho encher o retrato.
    const side = unit ? Math.max(s.w, s.h) * 0.72 : s.w * 0.84;
    const cy = unit ? s.h * 0.56 : s.oy - s.w * 0.13;
    const k = px / side;
    c.drawImage(s.image, (side / 2 - s.w / 2) * k, px / 2 - cy * k, s.w * k, s.h * k);
  }, [unit, building, level, size]);
  return <canvas ref={ref} aria-hidden className={cn('shrink-0', className)} style={{ width: size, height: size }} />;
}

const EMBLEM_COLORS: Record<ReinosEmblem['color'], string> = { verde: '#3f8f45', ocre: '#c98a1b', azul: '#2f6fb0', roxo: '#7a4bb0', coral: '#d8573f', noite: '#232a4d' };
const EMBLEM_PATHS: Record<ReinosEmblem['icon'], string> = {
  folha: 'M6 24C6 12 14 7 26 6c0 12-6 20-18 19M6 27 19 14',
  pata: 'M16 16c5 0 8 9 3 10-2 .4-4 .4-6 0-5-1-2-10 3-10ZM7 15a2 3 0 1 0 .1 0M12.5 8a2 3 0 1 0 .1 0M19.5 8a2 3 0 1 0 .1 0M25 15a2 3 0 1 0 .1 0',
  pena: 'M7 27C9 14 15 6 26 5c0 10-7 17-15 17M10 18h8M13 13h8',
  lua: 'M20 5a12 12 0 1 0 7 17A10 10 0 0 1 20 5Z',
  sol: 'M16 10a6 6 0 1 0 .1 0M16 3v3M16 26v3M3 16h3M26 16h3M7 7l2 2M23 23l2 2M7 25l2-2M23 9l2-2',
  flor: 'M16 13a3 3 0 1 0 .1 0M16 12c-5-9 5-9 0 0M20 16c9-5 9 5 0 0M16 20c5 9-5 9 0 0M12 16c-9 5-9-5 0 0',
  raiz: 'M16 4v12M16 16c0 6-9 4-9 12M16 16c0 6 9 4 9 12M16 16v12',
  gota: 'M16 4c6 8 9 11 9 16a9 8 0 0 1-18 0c0-5 3-8 9-16Z',
};
export function Emblem({ emblem, size = 40 }: { emblem: ReinosEmblem; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className="shrink-0">
      <path d="M2 12C2 5 6 2 13 2h17v18c0 7-4 10-11 10H2Z" fill={EMBLEM_COLORS[emblem.color]} stroke="#33261a" strokeWidth="1.5" />
      <g transform="translate(4.8 4.8) scale(.7)">
        <path d={EMBLEM_PATHS[emblem.icon]} fill="none" stroke="#fff6df" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
