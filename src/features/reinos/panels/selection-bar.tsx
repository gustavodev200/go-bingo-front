'use client';

import { Check, Hammer, Move, X, Zap } from 'lucide-react';
import { useState } from 'react';
import {
  REINOS_BUILDINGS,
  REINOS_DEFENSES,
  reinosBuildCost,
  reinosBuildingHp,
  reinosCampSpace,
  reinosCanPlace,
  reinosGarrisonSpace,
  reinosGrow,
  reinosLevelOf,
  reinosPerHour,
  reinosRushCost,
  reinosSpellSpace,
  reinosStorage,
  reinosTreeNeeded,
  type ReinosBuildingType,
} from '@/contracts';
import { sfx } from '../audio';
import { amount, duration } from '../format';
import { useReinos, type Panel } from '../store';
import { Btn, Cost, Portrait, Sheet, useNow } from '../ui';
import { freeSpot } from './build-panel';

const DOORS: Partial<Record<ReinosBuildingType, [Panel, string]>> = { den: ['army', 'Treinar'], camp: ['army', 'Exército'], lab: ['lab', 'Evoluir'], altar: ['heroes', 'Heróis'], ally_house: ['clan', 'Clã'] };

/** Números que mudam com o nível, para comparar antes de pagar. */
export function effects(type: ReinosBuildingType, level: number): [string, number][] {
  const out: [string, number][] = [['Vida', reinosBuildingHp(type, level)]];
  const d = REINOS_DEFENSES[type];
  if (d) out.push(['Dano por segundo', Math.round((reinosGrow(d.damage, d.growth, level) * 20) / d.every)]);
  const hour = reinosPerHour(type, level);
  if (hour) out.push(['Produção por hora', hour]);
  const s = reinosStorage(type, level);
  if (s.amber) out.push(['Guarda âmbar', s.amber]);
  if (s.sap) out.push(['Guarda seiva', s.sap]);
  if (s.moon) out.push(['Guarda luar', s.moon]);
  if (type === 'camp') out.push(['Vagas', reinosCampSpace(level)]);
  if (type === 'ally_house') out.push(['Vagas de reforço', reinosGarrisonSpace(level)]);
  if (type === 'lab') out.push(['Vagas de encanto', reinosSpellSpace(level)]);
  return out;
}

export function SelectionBar() {
  const snap = useReinos((s) => s.snap);
  const selected = useReinos((s) => s.selected);
  const busy = useReinos((s) => s.busy);
  const { act, select, place, open } = useReinos.getState();
  const [info, setInfo] = useState(false);
  const now = useNow();
  const b = snap?.state.buildings.find((o) => o.id === selected);
  if (!snap || !b) return null;
  const spec = REINOS_BUILDINGS[b.type];
  const working = !!b.endsAt && b.endsAt > now;
  const next = b.level + 1;
  const maxed = b.level >= spec.maxLevel;
  const cost = maxed ? null : reinosBuildCost(b.type, next);
  const need = reinosTreeNeeded(b.type, next);
  const locked = !maxed && reinosLevelOf(snap.state.buildings, 'tree') < need;
  const door = DOORS[b.type];
  const upgrade = async () => {
    if (await act('upgrade', { id: b.id })) {
      sfx('build');
      setInfo(false);
    }
  };
  return (
    <>
      <div className="pointer-events-auto mx-auto flex w-fit max-w-full flex-col items-center gap-2 rounded-[24px_8px_24px_8px] border-2 border-[#8a5a34] bg-[#fbf3dc]/95 px-3 py-2 text-[#33261a] shadow-xl">
        <p className="font-display text-base leading-none font-bold text-[#2c4f2c]">
          {spec.name} {spec.maxLevel > 1 && <span className="text-sm text-[#7a6446]">{b.level === 0 ? 'em obra' : `nível ${b.level}`}</span>}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Btn tone="cream" onClick={() => place({ id: b.id, type: b.type, level: Math.max(1, b.level), x: b.x, y: b.y })}>
            <Move className="size-4" /> Mover
          </Btn>
          {working ? (
            <>
              <Btn tone="crystal" disabled={busy} onClick={async () => (await act('rush', { what: 'building', id: b.id })) && sfx('done')}>
                <Zap className="size-4" /> <Cost pay="crystals" amount={reinosRushCost(b.endsAt! - now)} />
              </Btn>
              <Btn tone="clay" disabled={busy} onClick={() => void act('cancel', { id: b.id })}>
                Cancelar
              </Btn>
            </>
          ) : (
            <Btn onClick={() => setInfo(true)}>
              <Hammer className="size-4" /> {maxed ? 'Detalhes' : 'Melhorar'}
            </Btn>
          )}
          {door && b.level > 0 && (
            <Btn tone="clay" onClick={() => open(door[0])}>
              {door[1]}
            </Btn>
          )}
          <button type="button" aria-label="Fechar seleção" onClick={() => select(null)} className="grid size-11 place-items-center rounded-full bg-[#e9dbb4]">
            <X className="size-5" />
          </button>
        </div>
      </div>
      {info && (
        <div className="pointer-events-auto">
          <Sheet title={spec.name} onClose={() => setInfo(false)}>
            <div className="flex items-center justify-center gap-3">
              <Portrait building={b.type} level={Math.max(1, b.level)} size={104} />
              {!maxed && (
                <>
                  <span aria-hidden className="text-2xl text-[#c4572f]">➜</span>
                  <Portrait building={b.type} level={next} size={104} />
                </>
              )}
            </div>
            <p className="mb-3 text-center text-sm text-[#6b563d]">{spec.description}</p>
            <dl className="mb-4 divide-y divide-[#d9c793]">
              {effects(b.type, Math.max(1, b.level)).map(([label, value], i) => {
                const after = maxed ? value : effects(b.type, next)[i][1];
                return (
                  <div key={label} className="flex justify-between py-1.5 text-sm">
                    <dt>{label}</dt>
                    <dd className="font-bold tabular-nums">
                      {amount(value)} {after > value && <span className="text-[#2f7a37]">+{amount(after - value)}</span>}
                    </dd>
                  </div>
                );
              })}
            </dl>
            {cost ? (
              <Btn className="w-full" disabled={busy || locked} onClick={() => void upgrade()}>
                {locked ? `Exige Árvore-Mãe nível ${need}` : <>Nível {next} · <Cost pay={cost.pay} amount={cost.amount} /> · {cost.seconds ? duration(cost.seconds * 1000) : 'na hora'}</>}
              </Btn>
            ) : (
              <p className="text-center font-bold text-[#2f7a37]">Nível máximo!</p>
            )}
          </Sheet>
        </div>
      )}
    </>
  );
}

/** Confirma o lugar de uma obra nova ou de uma mudança. */
export function PlacingBar() {
  const placing = useReinos((s) => s.placing);
  const snap = useReinos((s) => s.snap);
  const busy = useReinos((s) => s.busy);
  const { act, place } = useReinos.getState();
  if (!placing || !snap) return null;
  const ok = reinosCanPlace(snap.state.buildings, placing.type, placing.x, placing.y, placing.id ?? undefined);
  const spec = REINOS_BUILDINGS[placing.type];
  const confirm = async () => {
    const { x, y, type, id } = placing;
    const done = id === null ? await act('build', { type, x, y }) : await act('move', { id, x, y });
    if (!done) return;
    sfx('build');
    const after = useReinos.getState().snap!.state.buildings;
    const owned = after.filter((b) => b.type === type).length;
    const max = spec.counts[reinosLevelOf(after, 'tree') - 1];
    // Cerca se planta em fileira: já oferece a próxima ao lado.
    place(id === null && type === 'hedge' && owned < max ? { id: null, type, level: 1, ...freeSpot(after, type, { x: x + 1, y }) } : null);
  };
  return (
    <div className="pointer-events-auto mx-auto flex w-fit items-center gap-3 rounded-[24px_8px_24px_8px] border-2 border-[#8a5a34] bg-[#fbf3dc]/95 px-4 py-2 text-[#33261a] shadow-xl">
      <div>
        <p className="font-display leading-tight font-bold text-[#2c4f2c]">{spec.name}</p>
        <p className="text-xs">{ok ? 'Arraste ou toque para escolher o lugar' : 'Não cabe aqui'}</p>
      </div>
      <Btn aria-label="Confirmar lugar" disabled={!ok || busy} onClick={() => void confirm()}>
        <Check className="size-5" />
      </Btn>
      <Btn aria-label="Desistir" tone="clay" onClick={() => place(null)}>
        <X className="size-5" />
      </Btn>
    </div>
  );
}
