import type { PelejaBodyId } from '@/contracts';
import { GADGETS } from './gadgets';
import type { Draw } from './rig';
import { ROSTER } from './roster';

/** Desenho de cada carta e corpo. O tipo acusa quem ficar sem arte. */
export const ART: Record<PelejaBodyId, Draw> = { ...ROSTER, ...GADGETS };
