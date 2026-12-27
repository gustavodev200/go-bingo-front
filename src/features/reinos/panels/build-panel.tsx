'use client';

import { useState } from 'react';
import { REINOS_BUILDINGS, REINOS_BUILDING_TYPES, REINOS_MAP, reinosBuildCost, reinosCanPlace, reinosLevelOf, reinosUnlockTree, type ReinosBuilding, type ReinosBuildingType, type ReinosCategory } from '@/contracts';
import { duration } from '../format';
import { useReinos } from '../store';
import { Btn, Cost, Portrait, Row, Sheet, Tabs } from '../ui';

const TABS = [
  ['resource', 'Recursos'],
  ['army', 'Exército'],
  ['defense', 'Defesa'],
  ['wall', 'Cerca'],
  ['core', 'Casas'],
] as const satisfies readonly (readonly [ReinosCategory, string])[];

/** Lugar livre mais perto do centro (ou de `near`) para a obra nascer visível. */
export function freeSpot(buildings: readonly ReinosBuilding[], type: ReinosBuildingType, near = { x: REINOS_MAP / 2, y: REINOS_MAP / 2 }) {
  let best = { x: near.x, y: near.y };
  let score = Infinity;
  for (let y = 0; y < REINOS_MAP; y++)
    for (let x = 0; x < REINOS_MAP; x++) {
      const d = (x - near.x) ** 2 + (y - near.y) ** 2;
      if (d < score && reinosCanPlace(buildings, type, x, y)) {
        score = d;
        best = { x, y };
      }
    }
  return best;
}

export function BuildPanel({ onClose }: { onClose(): void }) {
  const [tab, setTab] = useState<ReinosCategory>('resource');
  const snap = useReinos((s) => s.snap);
  const place = useReinos((s) => s.place);
  if (!snap) return null;
  const { buildings } = snap.state;
  const tree = reinosLevelOf(buildings, 'tree');
  const types = REINOS_BUILDING_TYPES.filter((t) => t !== 'tree' && REINOS_BUILDINGS[t].category === tab);
  return (
    <Sheet title="Construir" onClose={onClose} tabs={<Tabs value={tab} options={TABS} onChange={setTab} />}>
      <ul className="space-y-2">
        {types.map((type) => {
          const spec = REINOS_BUILDINGS[type];
          const owned = buildings.filter((b) => b.type === type).length;
          const max = spec.counts[tree - 1] ?? 0;
          const cost = reinosBuildCost(type, 1, owned);
          const next = spec.counts.findIndex((n) => n > owned) + 1;
          const locked = reinosUnlockTree(type) > tree;
          return (
            <li key={type}>
              <Row>
                <Portrait building={type} size={64} className={locked ? 'opacity-40 grayscale' : ''} />
                <div className="min-w-0 flex-1">
                  <p className="leading-tight font-bold">
                    {spec.name} <span className="text-xs font-semibold text-[#7a6446]">{owned}/{max}</span>
                  </p>
                  <p className="text-xs text-[#6b563d]">{spec.description}</p>
                  {cost.seconds > 0 && <p className="text-xs font-semibold text-[#7a6446]">Obra: {duration(cost.seconds * 1000)}</p>}
                </div>
                {owned < max ? (
                  <Btn aria-label={`Construir ${spec.name}`} onClick={() => place({ id: null, type, level: 1, ...freeSpot(buildings, type) })}>
                    <Cost pay={cost.pay} amount={cost.amount} />
                  </Btn>
                ) : (
                  <span className="max-w-24 text-right text-xs font-bold text-[#a3431f]">{next > 0 ? `Árvore-Mãe nível ${next}` : 'Completo'}</span>
                )}
              </Row>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
