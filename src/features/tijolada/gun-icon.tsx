import { memo } from 'react';
import { TIJO_GRENADES, TIJO_WEAPONS } from '@/contracts';
import { MATS, modelOf, outlineOf } from './media/gun-parts';

const ARMOR = {
  colete: 'M5 4h4l3 3 3-3h4l1 7-2 3v6H6v-6l-2-3z',
  capacete: 'M3 14a9 8 0 0 1 18 0v3h-5l-1-3H9l-1 3H3z',
} as const;

interface Drawing {
  box: string;
  shapes: { d: string; fill: string }[];
}
const drawings = new Map<string, Drawing>();

/** Contornos do modelo 3D, calculados uma vez por arma e com as peças vizinhas da mesma cor num traço só. */
function drawing(id: string): Drawing {
  const ready = drawings.get(id);
  if (ready) return ready;
  const shapes: Drawing['shapes'] = [];
  const all: (readonly number[])[] = [];
  for (const part of modelOf(id).parts) {
    const points = outlineOf(part);
    all.push(...points);
    const d = `M${points.map((p) => p.map((n) => +n.toFixed(2)).join(' ')).join('L')}Z`;
    const fill = MATS[part.m][0];
    const last = shapes.at(-1);
    if (last?.fill === fill) last.d += d;
    else shapes.push({ d, fill });
  }
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [x, y] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
  const made = { box: `${x} ${y} ${Math.max(...xs) + 1 - x} ${Math.max(...ys) + 1 - y}`, shapes };
  drawings.set(id, made);
  return made;
}

/** Vista de lado da arma, desenhada com as mesmas peças do modelo 3D. */
export const GunIcon = memo(function GunIcon({ id, className }: { id: string; className?: string }) {
  if (id in ARMOR)
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={className}>
        <path d={ARMOR[id as keyof typeof ARMOR]} fill="#8fa3b8" stroke="#1b2430" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  const { box, shapes } = drawing(id);
  return (
    <svg aria-hidden viewBox={box} className={className}>
      {shapes.map((s, i) => (
        <path key={i} d={s.d} fill={s.fill} stroke="rgb(255 255 255 / .22)" strokeWidth="0.35" strokeLinejoin="round" />
      ))}
    </svg>
  );
});

/** Id do que está na mão a partir do índice que viaja na rede (tijoHeldIndex). */
export const heldId = (index: number): string => (index >= 0 ? (TIJO_WEAPONS[index]?.id ?? 'pino') : (TIJO_GRENADES[-2 - index] ?? 'he'));
