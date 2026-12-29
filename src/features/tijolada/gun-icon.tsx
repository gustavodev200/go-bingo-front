import { TIJO_GRENADES, TIJO_WEAPONS } from '@/contracts';
import { partsOf } from './media/gun-parts';

const ARMOR = {
  colete: 'M5 4h4l3 3 3-3h4l1 7-2 3v6H6v-6l-2-3z',
  capacete: 'M3 14a9 8 0 0 1 18 0v3h-5l-1-3H9l-1 3H3z',
} as const;

/** Vista de lado da arma, desenhada com as mesmas peças do modelo 3D. */
export function GunIcon({ id, className }: { id: string; className?: string }) {
  if (id in ARMOR)
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={className}>
        <path d={ARMOR[id as keyof typeof ARMOR]} fill="#8fa3b8" stroke="#1b2430" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  const parts = partsOf(id);
  const x0 = Math.min(...parts.map((p) => p[2] - p[5] / 2)) - 2;
  const x1 = Math.max(...parts.map((p) => p[2] + p[5] / 2)) + 2;
  const y0 = Math.min(...parts.map((p) => -p[1] - p[4] / 2)) - 2;
  const y1 = Math.max(...parts.map((p) => -p[1] + p[4] / 2)) + 2;
  return (
    <svg aria-hidden viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className={className}>
      {parts.map(([, y, z, , h, d, color], i) => (
        <rect key={i} x={z - d / 2} y={-y - h / 2} width={d} height={h} rx="0.8" fill={color} stroke="rgb(255 255 255 / .28)" strokeWidth="0.6" />
      ))}
    </svg>
  );
}

/** Id do que está na mão a partir do índice que viaja na rede (tijoHeldIndex). */
export const heldId = (index: number): string => (index >= 0 ? (TIJO_WEAPONS[index]?.id ?? 'pino') : (TIJO_GRENADES[-2 - index] ?? 'he'));
