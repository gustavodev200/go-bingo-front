'use client';

import { Check, Flame, Lock, LogOut, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  MARE_CATEGORY_LABEL,
  MARE_EQUIP_SLOTS,
  MARE_HALF,
  MARE_HOTBAR,
  MARE_ITEMS,
  MARE_PIECES,
  MARE_PIECE_INFO,
  MARE_SIZE,
  MARE_TIERS,
  MARE_TRADES,
  mareCraftTime,
  mareKnows,
  marePieceCost,
  type MareCategory,
  type MareMe,
  type MareSlots,
} from '@/contracts';
import { cn } from '@/lib/utils';
import type { Game } from './scene/game';
import { Slot, SlotArea, type SlotRef } from './slots';
import { ItemIcon } from './item-icon';
import { useMareStore, type HammerMode, type MareSettings, type Panel } from './store';

const have = (me: MareMe, item: string) => me.bag.reduce((n, s) => n + (s?.i === item ? s.n : 0), 0);

export function Btn({ children, onClick, disabled, tone = 'plain', className, label }: { children: ReactNode; onClick(): void; disabled?: boolean; tone?: 'plain' | 'go' | 'bad'; className?: string; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition disabled:opacity-40',
        tone === 'go' ? 'bg-[#e8743c] text-white' : tone === 'bad' ? 'bg-[#a8362a]/80 text-white' : 'bg-[#8fd0c8]/15 text-[#fff4dc]',
        className,
      )}
    >
      {children}
    </button>
  );
}

function Cost({ me, cost, times = 1 }: { me: MareMe; cost: Record<string, number>; times?: number }) {
  return (
    <ul className="flex flex-wrap gap-1.5 text-xs">
      {Object.entries(cost).map(([item, n]) => {
        const owned = have(me, item);
        return (
          <li key={item} className={cn('rounded-lg bg-black/25 px-2 py-1 tabular-nums', owned < n * times ? 'text-[#ff9b85]' : 'text-[#bff0dc]')}>
            <ItemIcon id={item} /> {MARE_ITEMS[item].name} {owned}/{n * times}
          </li>
        );
      })}
    </ul>
  );
}

// --- Backpack and containers -------------------------------------------------

const WEAR_HINT = { head: 'Cabeça', body: 'Corpo', back: 'Costas' } as const;

export function BagPanel({ me, game }: { me: MareMe; game: Game }) {
  const [selected, setSelected] = useState<SlotRef | null>(null);
  const { box } = me;
  const wear: MareSlots = MARE_EQUIP_SLOTS.map((s) => me.wear[s]);
  const grids = { bag: me.bag, wear, box: box?.slots ?? [] };
  const stack = selected ? grids[selected.place][selected.i] : null;
  const def = stack ? MARE_ITEMS[stack.i] : null;
  const half = () => {
    if (!selected || !stack) return;
    const to = me.bag.findIndex((s) => !s);
    if (to >= 0) game.act({ t: 'move', from: selected.place, a: selected.i, to: 'bag', b: to, n: Math.floor(stack.n / 2) });
  };
  return (
    <SlotArea
      selected={selected}
      onSelect={setSelected}
      onMove={(from, to) => {
        setSelected(null);
        game.act({ t: 'move', from: from.place, a: from.i, to: to.place, b: to.i });
      }}
      onSend={(ref) => game.act({ t: 'send', from: ref.place, a: ref.i })}
    >
      <div className="grid gap-4 md:grid-cols-[1fr_1fr] landscape:grid-cols-[1.15fr_1fr]">
        <section aria-label="Mochila">
          <div className="grid grid-cols-8 gap-1.5">
            {me.bag.slice(0, MARE_HOTBAR).map((s, i) => (
              <Slot key={i} place="bag" i={i} stack={s} hint={i + 1} marked />
            ))}
            <span className="col-span-2 self-center text-center text-[11px] text-[#8fd0c8]">atalhos</span>
            {me.bag.slice(MARE_HOTBAR).map((s, i) => (
              <Slot key={i} place="bag" i={i + MARE_HOTBAR} stack={s} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-8 items-center gap-1.5">
            {MARE_EQUIP_SLOTS.map((name, i) => (
              <Slot key={name} place="wear" i={i} stack={wear[i]} hint={<span className="text-[9px]">{WEAR_HINT[name]}</span>} />
            ))}
            <span className="col-span-5 pl-2 text-[11px] text-[#8fd0c8]">vestindo</span>
          </div>
        </section>
        <section aria-label={box?.title ?? 'Detalhes'} className="flex flex-col gap-3">
          {box && (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-[#f3e3bd]">{box.title}</h3>
                {(box.kind === 'campfire' || box.kind === 'furnace') && (
                  <Btn tone={box.on ? 'bad' : 'go'} onClick={() => game.act({ t: 'fire', id: Number(box.id), on: !box.on })}>
                    <Flame aria-hidden className="size-4" />
                    {box.on ? 'Apagar' : 'Acender'}
                  </Btn>
                )}
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {box.slots.map((s, i) => (
                  <Slot key={i} place="box" i={i} stack={s} />
                ))}
              </div>
              {box.slots.some(Boolean) && (
                <Btn onClick={() => box.slots.forEach((s, i) => s && game.act({ t: 'send', from: 'box', a: i }))}>Pegar tudo</Btn>
              )}
              {box.kind === 'cabinet' && <Cabinet me={me} game={game} />}
            </>
          )}
          {stack && def && selected ? (
            <div className="rounded-xl bg-black/25 p-3">
              <p className="font-bold">
                <ItemIcon id={stack.i} /> {def.name} {stack.n > 1 && <span className="text-[#8fd0c8]">×{stack.n}</span>}
              </p>
              <p className="mb-2 text-xs text-[#cfe6df]">{def.desc}</p>
              <div className="flex flex-wrap gap-2">
                {selected.place === 'bag' && (def.use || def.equip) && (
                  <Btn tone="go" onClick={() => game.act({ t: 'consume', slot: selected.i })}>
                    {def.equip ? 'Vestir' : 'Usar'}
                  </Btn>
                )}
                <Btn onClick={() => game.act({ t: 'send', from: selected.place, a: selected.i })}>{selected.place !== 'bag' ? 'Pegar' : box ? 'Guardar' : selected.i < MARE_HOTBAR ? 'Para a mochila' : 'Para os atalhos'}</Btn>
                {stack.n > 1 && <Btn onClick={half}>Dividir</Btn>}
                <Btn
                  tone="bad"
                  onClick={() => {
                    setSelected(null);
                    game.act({ t: 'drop', from: selected.place, a: selected.i });
                  }}
                >
                  Largar
                </Btn>
              </div>
            </div>
          ) : (
            !box && <p className="rounded-xl bg-black/20 p-3 text-xs text-[#cfe6df]">Toque num item para ver as opções. Arraste para mudar de lugar e toque duas vezes para mandar direto.</p>
          )}
        </section>
      </div>
    </SlotArea>
  );
}

function Cabinet({ me, game }: { me: MareMe; game: Game }) {
  const pid = useMareStore((s) => s.pid);
  const box = me.box!;
  const mine = !!box.allowed?.some((a) => a.pid === pid);
  const cost = Object.entries(box.upkeepCost ?? {});
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-black/25 p-3 text-xs">
      <p>
        <b>Manutenção por hora:</b> {cost.length ? cost.map(([i, n]) => `${n} ${MARE_ITEMS[i].name.toLowerCase()}`).join(', ') : 'nada por enquanto'}
      </p>
      <p>
        {cost.length > 0 && (
          <>
            Com o que está aqui, a base se mantém por <b>{box.upkeepHours ?? 0} h</b>. Sem pagar, ela se desgasta.
          </>
        )}
      </p>
      <p>
        <b>Autorizados:</b> {box.allowed?.map((a) => a.name).join(', ') || 'ninguém'} (o clã também entra)
      </p>
      <Btn tone={mine ? 'bad' : 'go'} onClick={() => game.act({ t: 'allow', id: Number(box.id), on: !mine })}>
        {mine ? 'Remover minha autorização' : 'Autorizar-me aqui'}
      </Btn>
    </div>
  );
}

// --- Crafting ----------------------------------------------------------------

const RECIPES = Object.entries(MARE_ITEMS).filter(([, d]) => d.recipe);
const CATEGORIES = Object.keys(MARE_CATEGORY_LABEL).filter((c) => RECIPES.some(([, d]) => d.cat === c)) as MareCategory[];

export function CraftPanel({ me, game }: { me: MareMe; game: Game }) {
  const [cat, setCat] = useState<MareCategory>('ferramenta');
  const [item, setItem] = useState('axe_stone');
  const [n, setN] = useState(1);
  const def = MARE_ITEMS[item];
  const recipe = def.recipe!;
  const known = mareKnows(item, me.learned);
  const max = Math.min(20, ...Object.entries(recipe.cost).map(([i, c]) => Math.floor(have(me, i) / c)));
  const count = Math.min(n, Math.max(1, max));
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Categorias" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} onClick={() => setCat(c)} className={cn('min-h-10 shrink-0 rounded-full px-3 text-xs font-bold', cat === c ? 'bg-[#f3e3bd] text-[#123c42]' : 'bg-[#8fd0c8]/15')}>
            {MARE_CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2 landscape:grid-cols-2">
        <ul className="grid grid-cols-4 content-start gap-1.5 sm:grid-cols-5">
          {RECIPES.filter(([, d]) => d.cat === cat).map(([id, d]) => {
            const ready = mareKnows(id, me.learned) && d.recipe!.bench <= me.bench && Object.entries(d.recipe!.cost).every(([i, c]) => have(me, i) >= c);
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-label={d.name}
                  aria-pressed={item === id}
                  onClick={() => {
                    setItem(id);
                    setN(1);
                  }}
                  className={cn('relative grid aspect-square w-full place-items-center rounded-xl border bg-[#0a2429]/70 text-2xl', item === id ? 'border-[#f3e3bd] bg-[#1b5058]' : ready ? 'border-[#63e6be]/60' : 'border-[#8fd0c8]/15 opacity-70')}
                >
                  <ItemIcon id={id} />
                  {!mareKnows(id, me.learned) && <Lock aria-hidden className="absolute top-1 right-1 size-3 text-[#ffb347]" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-col gap-2 rounded-xl bg-black/25 p-3">
          <p className="font-bold">
            <ItemIcon id={item} /> {def.name} {(recipe.yields ?? 1) > 1 && <span className="text-[#8fd0c8]">×{recipe.yields}</span>}
          </p>
          <p className="text-xs text-[#cfe6df]">{def.desc}</p>
          <Cost me={me} cost={recipe.cost} times={count} />
          <p className="text-xs text-[#cfe6df]">
            {Math.ceil(mareCraftTime(recipe, me.bench))} s cada{recipe.bench > 0 && <span className={cn(recipe.bench > me.bench && 'text-[#ff9b85]')}> · bancada nível {recipe.bench}</span>}
          </p>
          {known ? (
            <div className="flex items-center gap-2">
              <Btn label="Menos" onClick={() => setN(Math.max(1, count - 1))}>
                <Minus aria-hidden className="size-4" />
              </Btn>
              <b className="w-6 text-center tabular-nums">{count}</b>
              <Btn label="Mais" onClick={() => setN(count + 1)} disabled={count >= max}>
                <Plus aria-hidden className="size-4" />
              </Btn>
              <Btn tone="go" className="flex-1" disabled={max < 1 || recipe.bench > me.bench} onClick={() => game.act({ t: 'craft', item, n: count })}>
                Fabricar
              </Btn>
            </div>
          ) : (
            <p className="text-xs text-[#ffcf8a]">Receita desconhecida: pesquise na aba Pesquisa ou desmonte um exemplar na mesa de estudo.</p>
          )}
        </div>
      </div>
      {me.queue.length > 0 && (
        <ol aria-label="Fila de produção" className="flex flex-wrap gap-2">
          {me.queue.map((q, i) => (
            <li key={i} className="flex items-center gap-2 rounded-xl bg-[#7a4a1c]/60 py-1 pr-1 pl-3 text-xs">
              <ItemIcon id={q.item} /> {q.n}× {i === 0 && <b className="tabular-nums">{Math.ceil(q.left)}s</b>}
              <button type="button" aria-label={`Cancelar ${MARE_ITEMS[q.item].name}`} className="grid size-9 place-items-center rounded-lg bg-black/25" onClick={() => game.act({ t: 'uncraft', i })}>
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function TechPanel({ me, game }: { me: MareMe; game: Game }) {
  const [item, setItem] = useState('bullet');
  const def = MARE_ITEMS[item];
  const level = Math.max(1, def.recipe!.bench);
  const learned = me.learned.includes(item);
  const blocked = def.requires && !mareKnows(def.requires, me.learned) ? MARE_ITEMS[def.requires].name : null;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-[#cfe6df]">
        Gaste 💠 lúmen perto da bancada certa para aprender receitas. Você tem <b>{have(me, 'lumen')}</b> · {me.bench ? `bancada nível ${me.bench} por perto` : 'nenhuma bancada por perto'}
      </p>
      {[1, 2, 3].map((l) => (
        <section key={l} aria-label={`Nível ${l}`} className="flex items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#c48b3a] font-black text-[#123c42]">{l}</span>
          <ul className="flex flex-wrap gap-1.5">
            {RECIPES.filter(([, d]) => d.research !== undefined && Math.max(1, d.recipe!.bench) === l)
              .sort((a, b) => a[1].research! - b[1].research!)
              .map(([id, d]) => (
                <li key={id}>
                  <button type="button" aria-label={d.name} aria-pressed={item === id} onClick={() => setItem(id)} className={cn('relative grid size-13 place-items-center rounded-xl border text-2xl', item === id ? 'border-[#f3e3bd]' : 'border-[#8fd0c8]/20', me.learned.includes(id) ? 'bg-[#2f7d5b]/60' : 'bg-[#0a2429]/70')}>
                    <ItemIcon id={id} />
                    {me.learned.includes(id) ? <Check aria-hidden className="absolute top-0.5 right-0.5 size-3.5 text-[#bff0dc]" /> : <span className="absolute right-1 bottom-0 text-[10px] font-bold text-[#9fe3f0]">{d.research}</span>}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/25 p-3">
        <div>
          <p className="font-bold">
            <ItemIcon id={item} /> {def.name}
          </p>
          <p className="text-xs text-[#cfe6df]">{blocked ? `Aprenda antes: ${blocked}` : def.desc}</p>
        </div>
        {learned ? (
          <span className="text-sm font-bold text-[#7ef0c2]">Aprendido</span>
        ) : (
          <Btn tone="go" disabled={!!blocked || me.bench < level || have(me, 'lumen') < def.research!} onClick={() => game.act({ t: 'research', item })}>
            Aprender · 💠 {def.research}
          </Btn>
        )}
      </div>
    </div>
  );
}

export function StudyPanel({ me, game }: { me: MareMe; game: Game }) {
  const items = me.bag.flatMap((s, i) => (s && MARE_ITEMS[s.i].research !== undefined ? [{ s, i }] : []));
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-xs text-[#cfe6df]">Desmonte um item encontrado para aprender a receita sem gastar lúmen. O item é consumido.</p>
      {items.length === 0 && <p className="rounded-xl bg-black/20 p-4 text-center">Nada na mochila ensina uma receita nova.</p>}
      <ul className="flex flex-col gap-2">
        {items.map(({ s, i }) => (
          <li key={i} className="flex items-center justify-between gap-3 rounded-xl bg-black/25 p-2 pl-3">
            <span>
              <ItemIcon id={s.i} /> {MARE_ITEMS[s.i].name}
            </span>
            {me.learned.includes(s.i) ? (
              <span className="px-3 text-xs text-[#7ef0c2]">Já aprendido</span>
            ) : (
              <Btn tone="go" onClick={() => game.act({ t: 'study', slot: i })}>
                Desmontar e aprender
              </Btn>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// --- Hammer, garden, trade ---------------------------------------------------

export function HammerPanel({ me, game }: { me: MareMe; game: Game }) {
  const hammer = useMareStore((s) => s.hammer);
  const pick = (mode: HammerMode) => {
    useMareStore.setState({ hammer: mode });
    const slot = me.bag.slice(0, MARE_HOTBAR).findIndex((s) => s?.i === 'hammer');
    if (slot >= 0) game.hold(slot);
    game.show(null);
  };
  const tile = (mode: HammerMode, icon: string, name: string, note: string) => (
    <li key={mode}>
      <button type="button" aria-pressed={hammer === mode} onClick={() => pick(mode)} className={cn('flex min-h-20 w-full flex-col items-center justify-center rounded-xl border p-1.5 text-center', hammer === mode ? 'border-[#f3e3bd] bg-[#1b5058]' : 'border-[#8fd0c8]/20 bg-[#0a2429]/70')}>
        <span className="text-xl">{icon}</span>
        <span className="text-xs font-bold">{name}</span>
        <span className="text-[10px] text-[#8fd0c8]">{note}</span>
      </button>
    </li>
  );
  return (
    <div className="flex flex-col gap-3">
      {!me.bag.some((s) => s?.i === 'hammer') && <p className="text-xs text-[#ffcf8a]">Você precisa de um martelo de obra (100 de madeira) nos atalhos.</p>}
      <ul className="grid grid-cols-4 gap-2">{MARE_PIECES.map((k) => tile(k, MARE_PIECE_INFO[k].icon, MARE_PIECE_INFO[k].name, `${marePieceCost(k, 0)} 🪵`))}</ul>
      <ul className="grid grid-cols-5 gap-2">
        {([1, 2, 3] as const).map((t) => tile(`upgrade${t}`, ['', '🧱', '🔩', '⬜'][t], MARE_TIERS[t].name, 'melhorar'))}
        {tile('repair', '🔧', 'Consertar', 'peça ou porta')}
        {tile('demolish', '💢', 'Desmontar', 'sem volta')}
      </ul>
      <p className="text-xs text-[#cfe6df]">Mire no lugar e use o botão de ação. Escadas e rampas giram com {`"Girar peça"`} (tecla Z).</p>
    </div>
  );
}

export function GardenPanel({ me, game }: { me: MareMe; game: Game }) {
  const id = useMareStore((s) => s.target);
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((v) => v + 1), 500);
    return () => clearInterval(timer);
  }, []);
  const d = game.world.deploys.get(id);
  if (!d) return <p>Esse canteiro não existe mais.</p>;
  const water = d.water ?? 0;
  const grow = d.grow ?? 0;
  const seeds = me.bag.flatMap((s, i) => (s && MARE_ITEMS[s.i].crop ? [{ s, i }] : []));
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="rounded-xl bg-black/25 p-3">
        <p className="mb-1 font-bold">
          💧 Água: {(water / 1000).toFixed(1)} L <span className="text-xs font-normal text-[#cfe6df]">{water <= 0 ? 'seco, não cresce' : water < 4000 ? 'pouca água' : water <= 7000 ? 'ideal' : 'encharcado, cresce devagar'}</span>
        </p>
        <div className="relative h-3 overflow-hidden rounded-full bg-black/40">
          <span className="absolute inset-y-0 left-[40%] w-[30%] bg-[#2f7d5b]/70" />
          <span className="absolute inset-y-0 left-0 bg-[#4cc3d9]/80" style={{ width: `${water / 100}%` }} />
        </div>
        {d.crop && (
          <p className="mt-2">
            <ItemIcon id={d.crop} /> {MARE_ITEMS[d.crop].name}: <b>{Math.floor(grow * 100)}%</b>
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => game.act({ t: 'garden', id, what: 'water' })} disabled={!have(me, 'bottle_full')}>
          Regar com garrafa ({have(me, 'bottle_full')})
        </Btn>
        {d.crop ? (
          <Btn tone="go" disabled={grow < 1} onClick={() => game.act({ t: 'garden', id, what: 'harvest' })}>
            Colher
          </Btn>
        ) : (
          seeds.map(({ s, i }) => (
            <Btn key={i} tone="go" onClick={() => game.act({ t: 'garden', id, what: 'plant', slot: i })}>
              Plantar {MARE_ITEMS[s.i].name.toLowerCase()} ({s.n})
            </Btn>
          ))
        )}
      </div>
      {!d.crop && !seeds.length && <p className="text-xs text-[#cfe6df]">Sementes aparecem ao colher sisal, em caixas e com o mercador.</p>}
    </div>
  );
}

export function TradePanel({ me, game }: { me: MareMe; game: Game }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {MARE_TRADES.map(({ give, get }, i) => (
        <li key={i} className="flex items-center justify-between gap-2 rounded-xl bg-black/25 p-2 pl-3 text-sm">
          <span>
            {give[1]} <ItemIcon id={give[0]} /> <span aria-hidden>→</span> {get[1]} <ItemIcon id={get[0]} /> {MARE_ITEMS[get[0]].name}
          </span>
          <Btn tone="go" disabled={have(me, give[0]) < give[1]} onClick={() => game.act({ t: 'trade', i })}>
            Trocar
          </Btn>
        </li>
      ))}
    </ul>
  );
}

// --- Map, clan, chat, settings -----------------------------------------------

export function MapPanel({ me, game }: { me: MareMe; game: Game }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const members = me.team?.members;
  const [seen, setSeen] = useState<{ pid: number; x: number; z: number }[]>([]);
  useEffect(() => {
    if (canvas.current) game.paintMap(canvas.current);
  }, [game]);
  useEffect(() => {
    // Also what moves the player's own arrow.
    const timer = setInterval(() => setSeen(game.world.others(performance.now()).flatMap((s) => (s.e[0] === 0 && members?.includes(s.e[1]) ? [{ pid: s.e[1], x: s.x, z: s.z }] : []))), 700);
    return () => clearInterval(timer);
  }, [game, members]);
  const at = (x: number, z: number) => ({ left: `${((x + MARE_HALF) / MARE_SIZE) * 100}%`, top: `${((z + MARE_HALF) / MARE_SIZE) * 100}%` });
  const { body, map, bags } = game.world;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative aspect-square w-[min(100%,70vh)] overflow-hidden rounded-2xl border-4 border-[#c9a86a]/70">
        <canvas ref={canvas} role="img" aria-label="Mapa da ilha" className="size-full" />
        {map.places.map((p) => (
          <span key={p.kind} className="absolute -translate-1/2 text-center text-[10px] leading-tight font-bold text-white [text-shadow:0_1px_2px_#000,0_0_3px_#000]" style={at(p.x, p.z)}>
            <span className={cn('mx-auto block size-2.5 rotate-45 border border-black/50', p.safe ? 'bg-[#7ef0c2]' : ['', 'bg-[#f0d9a0]', 'bg-[#ffb347]', 'bg-[#ff5a3c]'][p.tier])} />
            {p.name}
          </span>
        ))}
        {[...bags.values()]
          .filter((b) => b.kind === 'supply')
          .map((b) => (
            <span key={b.id} aria-label="Balão de suprimentos" className="absolute -translate-1/2 text-lg" style={at(b.x, b.z)}>
              🎈
            </span>
          ))}
        {me.beds.map((b) => (
          <span key={b.id} aria-label="Sua esteira" className="absolute -translate-1/2 text-sm" style={at(b.x, b.z)}>
            🛏️
          </span>
        ))}
        {seen.map((m) => (
          <span key={m.pid} className="absolute size-2.5 -translate-1/2 rounded-full border border-black bg-[#7ef0c2]" style={at(m.x, m.z)} />
        ))}
        <span aria-label="Você" className="absolute -translate-1/2 text-lg leading-none text-[#ffe14d] [text-shadow:0_0_3px_#000]" style={{ ...at(body.x, body.z), rotate: `${(-game.input.yaw * 180) / Math.PI}deg` }}>
          ▲
        </span>
      </div>
      <p className="text-center text-[11px] text-[#cfe6df]">Verde: área segura · amarelo a vermelho: saque melhor e mais perigo. A Usina e o Forte têm contaminação.</p>
    </div>
  );
}

export function TeamPanel({ me, game }: { me: MareMe; game: Game }) {
  const players = useMareStore((s) => s.players);
  const pid = useMareStore((s) => s.pid);
  const [to, setTo] = useState<number | null>(null);
  const [text, setText] = useState('');
  const { team } = me;
  const list = [...players.values()].filter((p) => p.pid !== pid && (p.online || team?.members.includes(p.pid))).sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (to === null || !text.trim()) return;
    game.act({ t: 'whisper', pid: to, text: text.trim() });
    setText('');
    setTo(null);
  };
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <p>{team ? `Seu clã: ${team.members.length} de 6. Portas, baús da base e autorização são compartilhados.` : 'Convide alguém para criar um clã.'}</p>
        {team && (
          <Btn tone="bad" onClick={() => game.act({ t: 'team', do: 'leave' })}>
            Sair do clã
          </Btn>
        )}
      </div>
      {list.length === 0 && <p className="rounded-xl bg-black/20 p-4 text-center">Ninguém mais na ilha agora. Chame a galera!</p>}
      <ul className="flex flex-col gap-2">
        {list.map((p) => {
          const mate = !!team?.members.includes(p.pid);
          return (
            <li key={p.pid} className="flex items-center gap-2 rounded-xl bg-black/25 p-2 pl-3">
              <span className={cn('size-2 rounded-full', p.online ? 'bg-[#63e6be]' : 'bg-white/25')} />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {p.name} {mate && <span className="text-xs text-[#7ef0c2]">clã</span>}
              </span>
              {p.online && <Btn onClick={() => setTo(to === p.pid ? null : p.pid)}>Mensagem</Btn>}
              {p.online && !mate && !p.team && (!team || team.leader === pid) && (
                <Btn tone="go" onClick={() => game.act({ t: 'team', do: 'invite', pid: p.pid })}>
                  Convidar
                </Btn>
              )}
              {mate && team?.leader === pid && (
                <Btn tone="bad" onClick={() => game.act({ t: 'team', do: 'kick', pid: p.pid })}>
                  Remover
                </Btn>
              )}
            </li>
          );
        })}
      </ul>
      {to !== null && (
        <form onSubmit={send} className="flex gap-2">
          <input autoFocus aria-label={`Mensagem para ${players.get(to)?.name}`} value={text} maxLength={140} onChange={(e) => setText(e.target.value)} className="min-h-11 flex-1 rounded-xl bg-black/35 px-3 text-base" placeholder={`Só ${players.get(to)?.name} vai ler`} />
          <button type="submit" className="min-h-11 rounded-xl bg-[#e8743c] px-4 font-bold">
            Enviar
          </button>
        </form>
      )}
    </div>
  );
}

export function ChatPanel({ me, game }: { me: MareMe; game: Game }) {
  const chat = useMareStore((s) => s.chat);
  const [team, setTeam] = useState(false);
  const [text, setText] = useState('');
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Braces matter: recent browsers return a promise here, and React would take it for a cleanup.
    void end.current?.scrollIntoView?.({ block: 'end' });
  }, [chat.length]);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) game.act({ t: 'chat', to: team && me.team ? 'team' : 'all', text: text.trim() });
    setText('');
    game.show(null);
  };
  return (
    <div className="flex flex-col gap-2">
      <ul className="h-[38vh] overflow-y-auto rounded-xl bg-black/25 p-2 text-sm">
        {chat.map((m) => (
          <li key={m.key} className="break-words">
            <b className={cn(m.to === 'team' ? 'text-[#7ef0c2]' : m.to === 'me' ? 'text-[#f7b7e3]' : m.to === 'system' ? 'text-[#ffb347]' : 'text-[#8fd0e8]')}>{m.from}:</b> {m.text}
          </li>
        ))}
        <li ref={end} />
      </ul>
      <form onSubmit={send} className="flex gap-2">
        {me.team && (
          <Btn onClick={() => setTeam(!team)} tone={team ? 'go' : 'plain'}>
            {team ? 'Clã' : 'Todos'}
          </Btn>
        )}
        <input autoFocus aria-label="Mensagem" value={text} maxLength={140} onChange={(e) => setText(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl bg-black/35 px-3 text-base" placeholder={team && me.team ? 'Falar com o clã' : 'Falar com a ilha toda'} />
        <button type="submit" className="min-h-11 rounded-xl bg-[#e8743c] px-4 font-bold">
          Enviar
        </button>
      </form>
    </div>
  );
}

const QUALITY: [MareSettings['quality'], string][] = [
  ['auto', 'Automática'],
  ['low', 'Leve'],
  ['medium', 'Média'],
  ['high', 'Alta'],
];

export function SettingsPanel({ onLeave }: { onLeave(): void }) {
  const settings = useMareStore((s) => s.settings);
  const set = useMareStore((s) => s.setSettings);
  const info = useMareStore((s) => s.info);
  const range = (label: string, key: 'sensitivity' | 'volume', min: number, max: number) => (
    <label className="flex items-center gap-3">
      <span className="w-28">{label}</span>
      <input type="range" min={min} max={max} step={0.05} value={settings[key]} onChange={(e) => set({ [key]: Number(e.target.value) })} className="h-11 flex-1 accent-[#e8743c]" />
      <span className="w-10 text-right tabular-nums">{Math.round(settings[key] * 100)}%</span>
    </label>
  );
  return (
    <div className="flex flex-col gap-2 text-sm">
      {range('Sensibilidade', 'sensitivity', 0.2, 3)}
      {range('Volume', 'volume', 0, 1)}
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="mb-1">Qualidade gráfica</legend>
        {QUALITY.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={settings.quality === value} onClick={() => set({ quality: value })} className={cn('min-h-11 rounded-xl px-4 font-bold', settings.quality === value ? 'bg-[#f3e3bd] text-[#123c42]' : 'bg-[#8fd0c8]/15')}>
            {label}
          </button>
        ))}
      </fieldset>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-[#e8743c]" checked={settings.invertY} onChange={(e) => set({ invertY: e.target.checked })} />
        Inverter o olhar para cima e para baixo
      </label>
      <details className="rounded-xl bg-black/25 p-3">
        <summary className="cursor-pointer font-bold">Controles</summary>
        <ul className="mt-2 grid gap-1 text-xs text-[#cfe6df] sm:grid-cols-2">
          <li>
            <b>Celular:</b> analógico à esquerda (até o fim corre), arraste à direita para olhar.
          </li>
          <li>
            <b>WASD</b> andar · <b>Shift</b> correr · <b>Espaço</b> pular · <b>C</b> agachar
          </li>
          <li>
            <b>Clique</b> agir · <b>botão direito</b> mirar · <b>E</b> interagir · <b>R</b> recarregar
          </li>
          <li>
            <b>1 a 6</b> atalhos · <b>Tab</b> mochila · <b>F</b> fabricar · <b>Q</b> peças · <b>Z</b> girar
          </li>
          <li>
            <b>M</b> mapa · <b>K</b> clã · <b>T</b> chat · <b>Esc</b> soltar o mouse
          </li>
        </ul>
      </details>
      {info && (
        <p className="text-xs text-[#cfe6df]">
          {info.name} · código <b className="font-mono tracking-widest">{info.code}</b> · {info.pvp ? 'PvP' : 'PvE'} · coleta {info.rate}x{info.wipeAt ? ` · recomeça em ${new Date(info.wipeAt).toLocaleDateString('pt-BR')}` : ''}
        </p>
      )}
      <Btn tone="bad" onClick={onLeave}>
        <LogOut aria-hidden className="size-4" />
        Sair da ilha
      </Btn>
      <p className="text-center text-[11px] text-[#8fd0c8]">Seu corpo fica vulnerável por 45 segundos depois que você sai. Guarde o que importa.</p>
    </div>
  );
}

// --- Shell -------------------------------------------------------------------

const TABS: [Panel, string][] = [
  ['bag', 'Mochila'],
  ['craft', 'Fabricar'],
  ['tech', 'Pesquisa'],
  ['hammer', 'Construir'],
  ['map', 'Mapa'],
  ['team', 'Clã'],
  ['settings', 'Ajustes'],
];
const TITLES: Partial<Record<Panel, string>> = { trade: 'Mercador da Lagoa', garden: 'Canteiro', study: 'Mesa de estudo', chat: 'Conversa' };

export function Panels({ me, game, onLeave }: { me: MareMe; game: Game; onLeave(): void }) {
  const panel = useMareStore((s) => s.panel);
  if (!panel) return null;
  const title = TITLES[panel];
  return (
    <div
      role="dialog"
      aria-label={title ?? TABS.find(([p]) => p === panel)?.[1]}
      className="absolute inset-0 z-40 flex items-end justify-center bg-black/35 p-2 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:items-center"
      onPointerDown={(e) => e.target === e.currentTarget && game.show(null)}
    >
      <div className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#c9a86a]/45 bg-[#123c42]/95 text-[#fff4dc] shadow-2xl">
        <header className="flex items-center gap-2 border-b border-[#c9a86a]/30 bg-[#0a2429]/60 p-1.5 pl-3">
          {title ? (
            <h2 className="flex-1 font-bold text-[#f3e3bd]">{title}</h2>
          ) : (
            <nav aria-label="Painéis" className="flex flex-1 gap-1 overflow-x-auto">
              {TABS.map(([p, label]) => (
                <button key={p} type="button" aria-current={panel === p} onClick={() => game.show(p)} className={cn('min-h-10 shrink-0 rounded-xl px-3 text-sm font-bold', panel === p ? 'bg-[#e8743c] text-white' : 'text-[#cfe6df]')}>
                  {label}
                </button>
              ))}
            </nav>
          )}
          <button type="button" aria-label="Fechar" className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10" onClick={() => game.show(null)}>
            <X aria-hidden className="size-5" />
          </button>
        </header>
        <div className="overflow-y-auto overscroll-contain p-3">
          {panel === 'bag' && <BagPanel me={me} game={game} />}
          {panel === 'craft' && <CraftPanel me={me} game={game} />}
          {panel === 'tech' && <TechPanel me={me} game={game} />}
          {panel === 'study' && <StudyPanel me={me} game={game} />}
          {panel === 'hammer' && <HammerPanel me={me} game={game} />}
          {panel === 'garden' && <GardenPanel me={me} game={game} />}
          {panel === 'trade' && <TradePanel me={me} game={game} />}
          {panel === 'map' && <MapPanel me={me} game={game} />}
          {panel === 'team' && <TeamPanel me={me} game={game} />}
          {panel === 'chat' && <ChatPanel me={me} game={game} />}
          {panel === 'settings' && <SettingsPanel onLeave={onLeave} />}
        </div>
      </div>
    </div>
  );
}
