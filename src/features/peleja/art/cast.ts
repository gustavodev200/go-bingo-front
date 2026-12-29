import type { PelejaBodyId } from '@/contracts';
import { CREATURES } from './creatures';
import { HEROES } from './heroes';
import type { Draw } from './rig';
import { SPELL_ART } from './spells';

/** Desenho de cada carta e corpo. O tipo acusa quem ficar sem arte. */
export const ART: Record<PelejaBodyId, Draw> = {
  ...HEROES,
  ...CREATURES,
  ...SPELL_ART,
};
