'use client';

import { Info, Zap } from 'lucide-react';
import { useState } from 'react';
import {
  REINOS_HERO_GROWTH,
  REINOS_HERO_IDS,
  REINOS_HERO_MAX_LEVEL,
  REINOS_HEROES,
  REINOS_SPELL_IDS,
  REINOS_SPELLS,
  REINOS_TROOP_GROWTH,
  REINOS_TROOP_IDS,
  REINOS_TROOP_MAX_LEVEL,
  REINOS_TROOPS,
  reinosArmySpace,
  reinosCampSpace,
  reinosGrow,
  reinosHeroCost,
  reinosIsSpell,
  reinosLevelOf,
  reinosResearchCost,
  reinosRushCost,
  reinosSpellSpace,
  type ReinosTarget,
  type ReinosTrainable,
  type ReinosTroopId,
  type ReinosUnitSpec,
  type ReinosVillageState,
} from '@/contracts';
import { sfx } from '../audio';
import { amount, duration } from '../format';
import { useReinos } from '../store';
import { Btn, Cost, Meter, Note, Portrait, Row, Sheet, Tabs, useNow } from '../ui';

const TARGETS: Record<ReinosTarget, string> = { any: 'O mais próximo', defense: 'Defesas primeiro', resource: 'Cofres e coletores primeiro', wall: 'Cerca viva', ally: 'Cura aliados' };
export const SPELL_ICON = { raio: '⚡', chuva: '🌧️', tambor: '🥁' } as const;

const unitName = (u: ReinosTrainable) => (reinosIsSpell(u) ? REINOS_SPELLS[u].name : REINOS_TROOPS[u].name);
function queueMs(state: ReinosVillageState, now: number): number {
  let total = 0;
  state.queue.forEach((q, i) => {
    const each = (reinosIsSpell(q.unit) ? REINOS_SPELLS[q.unit] : REINOS_TROOPS[q.unit]).time * 1000;
    total += each * (q.count - (i === 0 ? 1 : 0));
  });
  return total + Math.max(0, (state.headEndsAt ?? now) - now);
}

export function UnitStats({ spec, power }: { spec: ReinosUnitSpec; power: number }) {
  const rows: [string, string][] = [
    ['Vida', amount(spec.hp * power)],
    [spec.target === 'ally' ? 'Cura por segundo' : 'Dano por segundo', amount((spec.damage * power * 20) / spec.every)],
    ['Velocidade', `${spec.speed.toLocaleString('pt-BR')} casas/s`],
    ['Alcance', spec.range < 1.2 ? 'Corpo a corpo' : `${spec.range.toLocaleString('pt-BR')} casas`],
    ['Alvo', TARGETS[spec.target]],
    ['Move-se', spec.flying ? 'Pelo ar' : 'Pelo chão'],
    ['Acerta', spec.hitsAir ? 'Terra e ar' : 'Só terra'],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2 border-b border-[#d9c793] py-0.5">
          <dt className="text-[#6b563d]">{k}</dt>
          <dd className="text-right font-bold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ArmyPanel({ onClose }: { onClose(): void }) {
  const snap = useReinos((s) => s.snap);
  const busy = useReinos((s) => s.busy);
  const act = useReinos((s) => s.act);
  const [tab, setTab] = useState<'troops' | 'spells'>('troops');
  const [info, setInfo] = useState<ReinosTroopId | null>(null);
  const now = useNow();
  if (!snap) return null;
  const { state } = snap;
  const den = reinosLevelOf(state.buildings, 'den');
  const lab = reinosLevelOf(state.buildings, 'lab');
  const camp = state.buildings.filter((b) => b.type === 'camp').reduce((n, b) => n + reinosCampSpace(b.level), 0);
  const used = reinosArmySpace(state.army);
  const queued = state.queue.reduce((n, q) => n + (reinosIsSpell(q.unit) ? 0 : q.count * REINOS_TROOPS[q.unit].space), 0);
  const spellMax = reinosSpellSpace(lab);
  const spells = REINOS_SPELL_IDS.reduce((n, id) => n + (state.spells[id] ?? 0), 0);
  const left = queueMs(state, now);
  const train = async (unit: ReinosTrainable, count: number) => (await act('train', { unit, count })) && sfx('deploy');
  return (
    <Sheet
      wide
      title="Exército"
      onClose={onClose}
      tabs={
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            ['troops', 'Guerreiros'],
            ['spells', 'Encantos'],
          ]}
        />
      }
    >
      <Meter value={used} max={camp} label={`Acampamento ${used}/${camp}${queued ? ` (+${queued} treinando)` : ''}`} />
      <div className="my-2 flex min-h-16 gap-2 overflow-x-auto">
        {used === 0 && spells === 0 && <p className="self-center text-sm text-[#6b563d]">Acampamento vazio. Treine guerreiros aqui embaixo.</p>}
        {REINOS_TROOP_IDS.filter((id) => state.army[id]).map((id) => (
          <span key={id} className="relative shrink-0 rounded-xl bg-[#dcebc0]" title={REINOS_TROOPS[id].name}>
            <Portrait unit={id} size={56} />
            <b className="absolute right-1 bottom-0 text-sm">×{state.army[id]}</b>
          </span>
        ))}
        {REINOS_SPELL_IDS.filter((id) => state.spells[id]).map((id) => (
          <span key={id} title={REINOS_SPELLS[id].name} className="relative grid size-14 shrink-0 place-items-center rounded-xl bg-[#d5dcf5] text-2xl">
            {SPELL_ICON[id]}
            <b className="absolute right-1 bottom-0 text-sm">×{state.spells[id]}</b>
          </span>
        ))}
      </div>
      {state.queue.length > 0 && (
        <div className="mb-3 rounded-2xl bg-[#e9dbb4] p-2">
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="text-sm font-bold">Treinando · {duration(left)}</p>
            <Btn tone="crystal" disabled={busy} onClick={async () => (await act('rush', { what: 'training' })) && sfx('done')}>
              <Zap className="size-4" /> <Cost pay="crystals" amount={reinosRushCost(left)} />
            </Btn>
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {state.queue.map((q, i) => (
              <button key={i} type="button" disabled={busy} aria-label={`Tirar ${unitName(q.unit)} da fila`} onClick={() => void act('untrain', { index: i })} className="relative grid size-14 shrink-0 place-items-center rounded-xl bg-[#fbf3dc]">
                {reinosIsSpell(q.unit) ? <span className="text-2xl">{SPELL_ICON[q.unit]}</span> : <Portrait unit={q.unit} size={48} />}
                <b className="absolute right-1 bottom-0 text-sm">×{q.count}</b>
                <span aria-hidden className="absolute top-0 right-0 grid size-4 place-items-center rounded-full bg-[#c4572f] text-xs text-white">−</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {tab === 'troops' ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {REINOS_TROOP_IDS.map((id) => {
            const t = REINOS_TROOPS[id];
            const locked = den < t.den;
            const level = state.troops[id] ?? 1;
            return (
              <li key={id}>
                <Row className="h-full flex-wrap">
                  <Portrait unit={id} size={56} className={locked ? 'opacity-35 grayscale' : ''} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 leading-tight font-bold">
                      {t.name}
                      <button type="button" aria-label={`Detalhes de ${t.name}`} aria-expanded={info === id} onClick={() => setInfo(info === id ? null : id)} className="grid size-8 place-items-center rounded-full text-[#7a6446]">
                        <Info className="size-4" />
                      </button>
                    </p>
                    <p className="text-xs text-[#6b563d]">
                      Nível {level} · {t.space} {t.space === 1 ? 'vaga' : 'vagas'} · {duration(t.time * 1000)}
                    </p>
                    {locked ? (
                      <p className="text-xs font-bold text-[#a3431f]">Toca de Treino nível {t.den}</p>
                    ) : (
                      <div className="mt-1 flex gap-1.5">
                        <Btn aria-label={`Treinar 1 ${t.name}`} disabled={busy} onClick={() => void train(id, 1)}>
                          <Cost pay={t.pay} amount={t.cost} />
                        </Btn>
                        {t.space <= 5 && (
                          <Btn tone="cream" aria-label={`Treinar 5 ${t.name}`} disabled={busy} onClick={() => void train(id, 5)}>
                            ×5
                          </Btn>
                        )}
                      </div>
                    )}
                  </div>
                  {info === id && (
                    <div className="w-full">
                      <p className="mb-1 text-xs">{t.description}</p>
                      <UnitStats spec={t} power={reinosGrow(1, REINOS_TROOP_GROWTH, level)} />
                    </div>
                  )}
                </Row>
              </li>
            );
          })}
        </ul>
      ) : lab === 0 ? (
        <Note>Encantos são preparados na Oficina de Ervas. Construa uma (Árvore-Mãe nível 2).</Note>
      ) : (
        <>
          <p className="mb-2 text-sm font-bold">
            Preparados: {spells}/{spellMax}
          </p>
          <ul className="space-y-2">
            {REINOS_SPELL_IDS.map((id) => {
              const s = REINOS_SPELLS[id];
              return (
                <li key={id}>
                  <Row>
                    <span className="grid size-14 place-items-center rounded-xl bg-[#d5dcf5] text-3xl">{SPELL_ICON[id]}</span>
                    <div className="flex-1">
                      <p className="font-bold">{s.name}</p>
                      <p className="text-xs text-[#6b563d]">{s.description}</p>
                    </div>
                    {lab < s.lab ? (
                      <span className="text-xs font-bold text-[#a3431f]">Oficina nível {s.lab}</span>
                    ) : (
                      <Btn aria-label={`Preparar ${s.name}`} disabled={busy} onClick={() => void train(id, 1)}>
                        <Cost pay="sap" amount={s.cost} />
                      </Btn>
                    )}
                  </Row>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}

export function LabPanel({ onClose }: { onClose(): void }) {
  const snap = useReinos((s) => s.snap);
  const busy = useReinos((s) => s.busy);
  const act = useReinos((s) => s.act);
  const now = useNow();
  if (!snap) return null;
  const { state } = snap;
  const lab = reinosLevelOf(state.buildings, 'lab');
  const den = reinosLevelOf(state.buildings, 'den');
  const r = state.research;
  return (
    <Sheet wide title="Oficina de Ervas" onClose={onClose}>
      {lab === 0 && <Note>Construa a Oficina de Ervas (Árvore-Mãe nível 2) para evoluir seus guerreiros.</Note>}
      {r && (
        <Row className="mb-3">
          <Portrait unit={r.troop} />
          <div className="flex-1">
            <p className="font-bold">Evoluindo {REINOS_TROOPS[r.troop].name}</p>
            <p className="text-sm">{duration(r.endsAt - now)}</p>
          </div>
          <Btn tone="crystal" disabled={busy} onClick={async () => (await act('rush', { what: 'research' })) && sfx('done')}>
            <Zap className="size-4" /> <Cost pay="crystals" amount={reinosRushCost(r.endsAt - now)} />
          </Btn>
        </Row>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {REINOS_TROOP_IDS.map((id) => {
          const level = state.troops[id] ?? 1;
          const t = REINOS_TROOPS[id];
          const max = level >= REINOS_TROOP_MAX_LEVEL;
          const cost = reinosResearchCost(id, level + 1);
          const why = den < t.den ? `Toca nível ${t.den}` : max ? 'Nível máximo' : lab < cost.lab ? `Oficina nível ${cost.lab}` : null;
          return (
            <li key={id}>
              <Row className="h-full">
                <Portrait unit={id} size={52} />
                <div className="min-w-0 flex-1">
                  <p className="leading-tight font-bold">{t.name}</p>
                  <p className="text-xs text-[#6b563d]">
                    Nível {level}
                    {!max && ` → ${level + 1}: +16% vida e dano · ${duration(cost.seconds * 1000)}`}
                  </p>
                </div>
                {why ? (
                  <span className="max-w-20 text-right text-xs font-bold text-[#a3431f]">{why}</span>
                ) : (
                  <Btn aria-label={`Evoluir ${t.name}`} disabled={busy || !!r} onClick={async () => (await act('research', { troop: id })) && sfx('spell')}>
                    <Cost pay={cost.pay} amount={cost.amount} />
                  </Btn>
                )}
              </Row>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function HeroesPanel({ onClose }: { onClose(): void }) {
  const snap = useReinos((s) => s.snap);
  const busy = useReinos((s) => s.busy);
  const act = useReinos((s) => s.act);
  const now = useNow();
  if (!snap) return null;
  const altar = reinosLevelOf(snap.state.buildings, 'altar');
  return (
    <Sheet title="Guardiões" onClose={onClose}>
      {altar === 0 && <Note>O Altar dos Guardiões aparece com a Árvore-Mãe no nível 4. Ele desperta os heróis da mata.</Note>}
      <ul className="space-y-3">
        {REINOS_HERO_IDS.map((id) => {
          const h = REINOS_HEROES[id];
          const mine = snap.state.heroes[id];
          const level = mine?.level ?? 0;
          const max = level >= REINOS_HERO_MAX_LEVEL;
          const cost = reinosHeroCost(id, level + 1);
          const training = !!mine?.endsAt && mine.endsAt > now;
          const resting = !!mine?.readyAt && mine.readyAt > now;
          return (
            <li key={id} className="rounded-[26px_8px_26px_8px] bg-[#f1e4bf] p-3">
              <div className="flex items-center gap-3">
                <Portrait unit={id} size={84} className={level === 0 ? 'opacity-50 grayscale' : ''} />
                <div className="flex-1">
                  <p className="font-display text-lg leading-tight font-bold">{h.name}</p>
                  <p className="text-xs text-[#6b563d]">{level === 0 ? 'Adormecido' : `Nível ${level}`}{resting && ` · descansando ${duration(mine!.readyAt! - now)}`}</p>
                  <p className="text-xs">{h.description}</p>
                </div>
              </div>
              <p className="my-2 text-sm">
                <b>{h.ability}:</b> {h.abilityText}
              </p>
              <UnitStats spec={h} power={reinosGrow(1, REINOS_HERO_GROWTH, Math.max(1, level))} />
              <div className="mt-3">
                {training ? (
                  <Btn tone="crystal" className="w-full" disabled={busy} onClick={async () => (await act('rush', { what: 'hero', hero: id })) && sfx('done')}>
                    <Zap className="size-4" /> Evoluindo {duration(mine!.endsAt! - now)} · <Cost pay="crystals" amount={reinosRushCost(mine!.endsAt! - now)} />
                  </Btn>
                ) : max ? (
                  <p className="text-center font-bold text-[#2f7a37]">Nível máximo!</p>
                ) : (
                  <Btn className="w-full" disabled={busy || altar < cost.altar} onClick={async () => (await act('hero', { hero: id })) && sfx('spell')}>
                    {altar < cost.altar ? (
                      `Exige Altar nível ${cost.altar}`
                    ) : (
                      <>
                        {level === 0 ? 'Despertar' : `Nível ${level + 1}`} · <Cost pay="moon" amount={cost.amount} />
                        {cost.seconds > 0 && ` · ${duration(cost.seconds * 1000)}`}
                      </>
                    )}
                  </Btn>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
