'use client';

import { Check, Copy, Swords, UserPlus, Users, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  PELEJA_CARD_IDS,
  PELEJA_CARDS,
  PELEJA_DECKS,
  PELEJA_ODDS,
  PELEJA_PACKS,
  PELEJA_RANKS,
  PELEJA_RARITIES,
  PELEJA_RARITY_NAMES,
  PELEJA_WORLDS,
  pelejaRank,
  pelejaUnlocked,
  pelejaDeckCost,
  pelejaScale,
  pelejaUpgrade,
  type PelejaBody,
  type PelejaCardId,
  type PelejaFriend,
  type PelejaMe,
  type PelejaMode,
  type PelejaRankRow,
  type PelejaWorld,
} from '@/contracts';
import { cn } from '@/lib/utils';
import { audioPrefs, setAudioPref, sfx } from './audio';
import { call } from './connection';
import { usePeleja } from './store';
import { isLite } from './stage';
import { Btn, CardFace, Coin, CostTag, Cup, LevelTag, Note, Portrait, RankBadge, rankLabel, RarityName, RARITY_BG, Row, Sheet, Title, Tabs, useQuery } from './ui';

/** Patente que libera a carta: a própria dela ou a da raridade. */
const tierOf = (id: PelejaCardId) => Math.max(PELEJA_CARDS[id].unlock ?? 0, PELEJA_ODDS[PELEJA_CARDS[id].rarity].tier);
const close = () => usePeleja.getState().open(null);

// ----- Baralho ---------------------------------------------------------------

export function DeckPanel({ me }: { me: PelejaMe }) {
  const { act, busy } = usePeleja();
  const { decks, deck: index, cards } = me.state;
  const deck = decks[index];
  const [open, setOpen] = useState<PelejaCardId | null>(null);
  /** Carta da coleção esperando o lugar no baralho. */
  const [entering, setEntering] = useState<PelejaCardId | null>(null);
  const [sort, setSort] = useState<'cost' | 'rarity'>('rarity');

  const [world, setWorld] = useState<PelejaWorld | 'todos'>('todos');
  const tier = pelejaRank(me.best).tier;
  const order = (list: PelejaCardId[]) => (sort === 'cost' ? [...list].sort((a, b) => PELEJA_CARDS[a].cost - PELEJA_CARDS[b].cost) : list);
  const inWorld = (id: PelejaCardId) => world === 'todos' || PELEJA_CARDS[id].world === world;
  const owned = order(PELEJA_CARD_IDS.filter((id) => inWorld(id) && !deck.includes(id) && cards[id]));
  const missing = order(PELEJA_CARD_IDS.filter((id) => inWorld(id) && !cards[id]));

  async function swap(out: PelejaCardId) {
    if (!entering) return setOpen(out);
    const next = deck.map((id) => (id === out ? entering : id));
    if (await act('deck_save', { index, cards: next })) sfx('card');
    setEntering(null);
  }
  return (
    <Sheet
      title="Baralho"
      onClose={close}
      wide
      tabs={
        <Tabs value={String(index)} options={Array.from({ length: PELEJA_DECKS }, (_, i) => [String(i), `Baralho ${i + 1}`] as const)} onChange={(v) => void act('deck_use', { index: Number(v) })} />
      }
    >
      <div className={cn('rounded-xl border-[3px] border-[#1a1424] p-3 pt-4', entering ? 'bg-[#ffd778]' : 'bg-[#2f62d0]')}>
        <div className="grid grid-cols-4 gap-x-2.5 gap-y-3 text-[10px] sm:grid-cols-8 sm:gap-x-2">
          {deck.map((id) => (
            <button
              key={id}
              type="button"
              disabled={busy}
              aria-label={entering ? `Trocar ${PELEJA_CARDS[id].name}` : `Ver ${PELEJA_CARDS[id].name}`}
              onClick={() => void swap(id)}
              className={cn('focus-visible:outline-3 focus-visible:outline-white', entering && 'motion-safe:animate-pulse')}
            >
              <CardFace id={id} level={cards[id]?.l} copies={cards[id]?.n} />
            </button>
          ))}
        </div>
        <p className={cn('mt-3 flex items-center justify-center gap-2 text-sm font-bold', entering ? 'text-[#1a1424]' : 'text-white')}>
          {entering ? (
            <>
              Toque na carta que sai para entrar {PELEJA_CARDS[entering].name}
              <button type="button" onClick={() => setEntering(null)} className="min-h-11 px-2 underline">
                cancelar
              </button>
            </>
          ) : (
            <>Mana média: {pelejaDeckCost(deck).toFixed(1).replace('.', ',')}</>
          )}
        </p>
      </div>
      <div className="mt-4 mb-2 flex items-center justify-between gap-2">
        <Title as="h3" className="text-lg">
          Coleção {Object.keys(cards).length}/{PELEJA_CARD_IDS.length}
        </Title>
        <button type="button" onClick={() => setSort(sort === 'cost' ? 'rarity' : 'cost')} className="min-h-11 px-2 text-sm font-bold underline">
          {sort === 'cost' ? 'Por mana' : 'Por raridade'}
        </button>
      </div>
      <div role="group" aria-label="Filtrar por equipe" className="-mx-4 mb-2 flex gap-1.5 overflow-x-auto px-4 pb-2">
        {([['todos', 'Todos'], ...Object.entries(PELEJA_WORLDS)] as [PelejaWorld | 'todos', string][]).map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={world === id}
            onClick={() => setWorld(id)}
            className={cn('min-h-11 shrink-0 rounded-full border-2 border-[#1a1424] px-3 text-xs font-extrabold', world === id ? 'bg-[#1a1424] text-white' : 'bg-white/70')}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-x-2.5 gap-y-3.5 pt-1 text-[10px] sm:grid-cols-7">
        {owned.map((id) => (
          <button key={id} type="button" aria-label={`Ver ${PELEJA_CARDS[id].name}`} onClick={() => setOpen(id)}>
            <CardFace id={id} level={cards[id]!.l} copies={cards[id]!.n} />
          </button>
        ))}
        {missing.map((id) => (
          <button key={id} type="button" aria-label={`${PELEJA_CARDS[id].name}, ainda não encontrada`} onClick={() => setOpen(id)} className="opacity-70 grayscale-[.6]">
            <CardFace id={id} dim={pelejaUnlocked(id, tier)} locked={pelejaUnlocked(id, tier) ? undefined : PELEJA_RANKS[tierOf(id)].name} />
          </button>
        ))}
      </div>
      {open && (
        <CardSheet
          id={open}
          me={me}
          onClose={() => setOpen(null)}
          onUse={
            deck.includes(open) || !cards[open]
              ? undefined
              : () => {
                  setEntering(open);
                  setOpen(null);
                }
          }
        />
      )}
    </Sheet>
  );
}

/** Poderes em palavras, a partir da tabela de balanceamento. */
export function pelejaPowers(b: PelejaBody): string[] {
  const s = (ticks: number) => `${(ticks / 20).toFixed(1).replace('.', ',')} s`;
  const list: (string | false | undefined | 0)[] = [
    b.guard && `escudo de ${b.guard}% da vida`,
    b.chain && `raio salta para mais ${b.chain}`,
    b.stun && `paralisa ${s(b.stun)}`,
    b.combo && `golpes seguidos: +${b.combo}% cada`,
    b.blink && `salta até o alvo a cada ${s(b.blink)}`,
    b.mend && 'cura aliados em volta',
    b.drain && `cura ${b.drain}% do dano que causa`,
    b.slow && `deixa lento ${s(b.slow)}`,
    b.splash && (b.around ? 'golpe em volta do corpo' : 'dano em área'),
    b.knock && 'empurra o alvo',
    b.charge && 'corrida: golpe em dobro',
    b.sneaky && 'invisível até atacar',
    b.fury && 'enfurece com pouca vida',
    b.rises && `volta uma vez com ${b.rises}% da vida`,
    b.embers && 'deixa brasas no chão',
    b.spawns && 'chama reforços',
    b.leaves && 'deixa um aliado ao cair',
    b.entry && 'pancada ao entrar',
    b.burst && 'explode ao cair',
    b.swims && 'atravessa a água',
  ];
  return list.filter((x): x is string => !!x);
}

function CardSheet({ id, me, onClose, onUse }: { id: PelejaCardId; me: PelejaMe; onClose(): void; onUse?(): void }) {
  const { act, busy } = usePeleja();
  const def = PELEJA_CARDS[id];
  const own = me.state.cards[id];
  const level = own?.l ?? 1;
  const price = pelejaUpgrade(id, level);
  const sec = (ticks: number) => `${(ticks / 20).toFixed(1).replace('.', ',')} s`;
  const { body, spell } = def;
  const grow = (v: number) => (own && price ? ` → ${pelejaScale(v, level + 1)}` : '');
  const rows: [string, string][] = [];
  if (body) {
    rows.push(['Vida', `${pelejaScale(body.hp, level)}${grow(body.hp)}`]);
    if (body.dmg) rows.push(['Dano', `${pelejaScale(body.dmg, level)}${grow(body.dmg)}`], ['Bate a cada', sec(body.hit)]);
    if (body.aura) rows.push(['Queima (0,5 s)', `${pelejaScale(body.aura, level)}${grow(body.aura)}`]);
    if (body.dmg) rows.push(['Alcance', body.range > 150 ? `${(body.range / 100).toFixed(1).replace('.', ',')} passos` : 'corpo a corpo']);
    if (body.speed) rows.push(['Passo', body.speed < 4 ? 'lento' : body.speed < 5.2 ? 'médio' : body.speed < 6.8 ? 'rápido' : 'muito rápido']);
    if (body.life) rows.push(['Dura', sec(body.life)]);
    rows.push(['Acerta', body.hits === 'all' ? 'terra e ar' : body.hits === 'build' ? 'só construções' : 'só terra']);
    if (def.count) rows.push(['Quantos', String(def.count)]);
    for (const power of pelejaPowers(body)) rows.push(['Poder', power]);
  }
  if (spell) {
    if (spell.dmg) rows.push(['Dano', `${pelejaScale(spell.dmg, level)}${spell.pulses ? ` × ${spell.pulses}` : ''}${grow(spell.dmg)}`], ['Dano em torre', '40%']);
    if (spell.root) rows.push(['Paralisa', sec(spell.root)]);
    if (spell.slow) rows.push(['Deixa lento', sec(spell.slow)]);
    if (spell.guard) rows.push(['Escudo', String(pelejaScale(spell.guard, level))]);
    if (spell.knock) rows.push([spell.knock < 0 ? 'Puxa' : 'Empurra', 'sim']);
    if (spell.party) rows.push(['Acelera', sec(spell.party)], ['Cura (0,5 s)', `${pelejaScale(spell.heal!, level)}${grow(spell.heal!)}`]);
    rows.push(['Raio', `${(spell.radius / 100).toFixed(1).replace('.', ',')} passos`]);
  }
  return (
    <Sheet title={def.name} onClose={onClose}>
      <div className="flex gap-4">
        <div className="relative w-32 shrink-0 self-start overflow-hidden rounded-xl border-[3px] border-[#1a1424]" style={{ background: RARITY_BG[def.rarity] }}>
          <Portrait id={id} live className="w-full" />
          <CostTag cost={def.cost} className="absolute top-1 left-1 text-lg" />
        </div>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <RarityName rarity={def.rarity} />
            <span className="rounded-full bg-[#1a1424] px-2.5 py-0.5 text-xs font-bold text-white">{own ? `Nível ${level}` : 'Falta encontrar'}</span>
            <span className="rounded-full bg-[#2f6fe0] px-2.5 py-0.5 text-xs font-bold text-white">{PELEJA_WORLDS[def.world]}</span>
            {def.villain && <span className="rounded-full bg-[#d42a48] px-2.5 py-0.5 text-xs font-bold text-white">Vilão</span>}
          </div>
          <p className="text-[15px] leading-snug font-semibold">{def.text}</p>
          <p className="text-sm leading-snug text-[#474264]">Dica: {def.tip}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k + v} className={cn('flex justify-between gap-2 rounded-md bg-white/60 px-2.5 py-1.5', k === 'Poder' && 'col-span-2 bg-[#ffe9a0]')}>
            <dt className="text-[#474264]">{k}</dt>
            <dd className="text-right font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {!own && (
        <p className="mt-4 text-center text-sm font-semibold">
          Sai nas cápsulas e no mercado
          {tierOf(id) ? `, a partir da patente ${PELEJA_RANKS[tierOf(id)].name}` : ''}.
        </p>
      )}
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {own && price && (
          <Btn tone="green" disabled={busy || own.n < price.copies || me.coins < price.coins} onClick={() => void act('upgrade', { card: id }).then((ok) => ok && sfx('fresh'))}>
            Melhorar <Coin /> {price.coins} · cópias {own.n}/{price.copies}
          </Btn>
        )}
        {onUse && (
          <Btn tone="blue" onClick={onUse}>
            Usar no baralho
          </Btn>
        )}
      </div>
    </Sheet>
  );
}

// ----- Mercado -----------------------------------------------------------------

export function ShopPanel({ me }: { me: PelejaMe }) {
  const { act, busy } = usePeleja();
  return (
    <Sheet title="Mercado" onClose={close}>
      <p className="mb-4 text-sm">
        <Coin className="-mt-1" /> <b>{me.coins} florins</b> · ofertas novas todo dia à meia-noite. Nada aqui custa dinheiro de verdade.
      </p>
      <div className="grid grid-cols-2 gap-4 pt-2 text-xs sm:grid-cols-4">
        {me.offers.map((o, slot) => (
          <div key={slot} className="space-y-2">
            <CardFace id={o.card} className={cn('mx-auto max-w-36', o.sold && 'opacity-50')}>
              <span className="absolute right-1 bottom-1 rounded-md bg-[#1a1424] px-1.5 py-0.5 text-sm font-extrabold text-white">×{o.copies}</span>
              {!me.state.cards[o.card] && <span className="absolute top-1 right-1 rounded-md bg-[#d42a48] px-1.5 py-0.5 font-extrabold text-white">Nova!</span>}
            </CardFace>
            <Btn tone="gold" className="w-full" disabled={busy || o.sold || me.coins < o.price} onClick={() => void act('buy', { slot }).then((ok) => ok && sfx('coin'))}>
              {o.sold ? (
                'Vendida'
              ) : (
                <>
                  <Coin /> {o.price}
                </>
              )}
            </Btn>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

// ----- Ranking ---------------------------------------------------------------

export function RankingPanel({ me }: { me: PelejaMe }) {
  const [scope, setScope] = useState<'global' | 'season' | 'friends' | 'ranks'>('global');
  return (
    <Sheet
      title="Ranking"
      onClose={close}
      tabs={
        <Tabs
          value={scope}
          options={[
            ['global', 'Geral'],
            ['season', 'Temporada'],
            ['friends', 'Amigos'],
            ['ranks', 'Patentes'],
          ]}
          onChange={setScope}
        />
      }
    >
      {scope === 'ranks' ? <RankLadder best={me.best} /> : <RankList key={scope} scope={scope} me={me} />}
    </Sheet>
  );
}
function RankList({ scope, me }: { scope: 'global' | 'season' | 'friends'; me: PelejaMe }) {
  const { data, error } = useQuery('ranking', { scope });
  if (error) return <Note>{error}</Note>;
  if (!data) return <Note>Buscando os melhores…</Note>;
  const row = (r: PelejaRankRow) => (
    <Row key={r.userId} className={cn(r.userId === me.userId && 'bg-[#ffd778]')}>
      <Title as="span" className="w-9 text-center text-lg">
        {r.rank}
      </Title>
      <RankBadge trophies={r.trophies} className="size-10" />
      <span className="min-w-0 flex-1">
        <b className="block truncate">{r.name}</b>
        <span className="text-xs text-[#474264]">{rankLabel(r.trophies)}</span>
      </span>
      <b className="flex items-center gap-1 tabular-nums">
        {r.value} <Cup />
      </b>
    </Row>
  );
  return (
    <>
      {scope === 'season' && <p className="mb-2 text-sm">Troféus ganhos neste mês. Zera em {new Date(me.season.endsAt).toLocaleDateString('pt-BR')}; sua patente continua.</p>}
      <div className="space-y-2">
        {data.rows.map(row)}
        {!data.rows.length && <Note>Ninguém pontuou ainda. O primeiro lugar está vago!</Note>}
        {data.me && !data.rows.some((r) => r.userId === me.userId) && (
          <>
            <p className="text-center font-black">· · ·</p>
            {row(data.me)}
          </>
        )}
      </div>
    </>
  );
}
/** O que a patente traz: raridades, cartas próprias dela e a cápsula. */
const unlocksAt = (tier: number) => {
  const rarity = PELEJA_RARITIES.filter((r) => PELEJA_ODDS[r].tier === tier).map((r) => `cartas ${PELEJA_RARITY_NAMES[r]}s`);
  const cards = PELEJA_CARD_IDS.filter((id) => PELEJA_CARDS[id].unlock === tier).map((id) => PELEJA_CARDS[id].name);
  return [...(rarity.length || cards.length ? [`Libera ${[...rarity, ...cards].join(', ')}`] : []), PELEJA_PACKS.patente.name].join(' + ');
};
function RankLadder({ best }: { best: number }) {
  return (
    <ol className="space-y-2">
      {PELEJA_RANKS.map((r, i) => (
        <li key={r.name}>
          <Row className={cn(best < r.from && 'opacity-60')}>
            <RankBadge trophies={r.from} className="size-12" />
            <span className="flex-1">
              <b className="block">{r.name}</b>
              <span className="text-xs text-[#474264]">{i === 0 ? 'Todo mundo começa aqui' : unlocksAt(i)}</span>
            </span>
            <b className="flex items-center gap-1 tabular-nums">
              {r.from} <Cup />
            </b>
            {best >= r.from && <Check className="size-5 text-[#3c7a47]" strokeWidth={4} aria-label="Alcançada" />}
          </Row>
        </li>
      ))}
    </ol>
  );
}

// ----- Amigos ----------------------------------------------------------------

export function FriendsPanel({ me }: { me: PelejaMe }) {
  const { run, wait, friendsTick, open } = usePeleja();
  const { data, error, put } = useQuery('friends', {}, friendsTick);
  const [tag, setTag] = useState('');
  const [code, setCode] = useState('');
  const change = async (op: 'friend_accept' | 'friend_remove', userId: string) => {
    const next = await run(op, { userId });
    if (next) put(next);
  };
  async function add() {
    const next = await run('friend_add', { tag });
    if (!next) return;
    put(next);
    setTag('');
    toast.success('Pedido enviado');
  }
  /** O mesmo campo serve para sala e equipe: tenta uma, depois a outra. */
  async function enter() {
    const first = await call('room_join', { code });
    if (!first.ok) await run('party_join', { code });
  }
  async function room() {
    const made = await run('room_create', {});
    if (!made) return;
    open(null);
    wait({ kind: 'room', code: made.code });
  }
  async function team(f?: PelejaFriend) {
    const made = await run('party_create', {});
    if (!made) return;
    usePeleja.getState().partyNews(made);
    if (f && (await run('party_invite', { userId: f.userId })) !== undefined) toast.success(`Convite enviado para ${f.name}`);
  }
  async function challenge(f: PelejaFriend) {
    if ((await run('challenge', { userId: f.userId })) === undefined) return;
    open(null);
    wait({ kind: 'challenge', name: f.name });
  }
  const field =
    'min-h-11 w-full min-w-0 rounded-lg border-[3px] border-[#1a1424] bg-white px-3 font-bold uppercase placeholder:text-[#6f6a90] placeholder:normal-case focus-visible:outline-3 focus-visible:outline-[#2f62d0]';
  return (
    <Sheet title="Amigos" onClose={close}>
      <section className="rounded-xl border-[3px] border-[#1a1424] bg-[#2f62d0] p-3 text-white">
        <Title as="h3" className="text-lg">
          Jogar com amigos agora
        </Title>
        <p className="mt-1 mb-3 text-sm">Um contra um ou em dupla: crie, mande o link e jogue. Recebeu um código? Digite abaixo.</p>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Btn tone="gold" onClick={() => void room()} className="px-2">
              <Swords className="size-5" /> Sala 1x1
            </Btn>
            <Btn tone="green" onClick={() => void team()} className="px-2">
              <Users className="size-5" /> Equipe 2x2
            </Btn>
          </div>
          <form
            className="flex flex-1 gap-2 text-[#1a1424]"
            onSubmit={(e) => {
              e.preventDefault();
              void enter();
            }}
          >
            <input aria-label="Código da sala ou equipe" value={code} onChange={(e) => setCode(e.target.value)} maxLength={5} placeholder="Código" autoComplete="off" className={field} />
            <Btn type="submit" tone="paper" disabled={code.trim().length !== 5}>
              Entrar
            </Btn>
          </form>
        </div>
      </section>
      <Row className="mt-4">
        <span className="flex-1 text-sm">
          Seu selo: <b className="text-base">#{me.tag}</b>
        </span>
        <button
          type="button"
          aria-label="Copiar selo"
          className="grid size-11 place-items-center rounded-lg border-2 border-[#1a1424] bg-white"
          onClick={() => void navigator.clipboard?.writeText(`#${me.tag}`).then(() => toast.success('Selo copiado'))}
        >
          <Copy className="size-5" />
        </button>
      </Row>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <input aria-label="Selo do amigo" value={tag} onChange={(e) => setTag(e.target.value)} maxLength={8} placeholder="Selo do amigo" autoComplete="off" className={field} />
        <Btn type="submit" tone="green" disabled={tag.replace('#', '').trim().length !== 7}>
          <UserPlus className="size-5" /> Adicionar
        </Btn>
      </form>
      <div className="mt-4 space-y-2">
        {error && <Note>{error}</Note>}
        {data?.map((f) => (
          <Row key={f.userId}>
            <RankBadge trophies={f.trophies} className="size-10" />
            <span className="min-w-0 flex-1">
              <b className="flex items-center gap-1.5">
                <LevelTag level={f.level} />
                <span className="truncate">{f.name}</span>
              </b>
              <span className="flex items-center gap-1.5 text-xs text-[#474264]">
                {f.status === 'FRIEND' && <span className={cn('size-2.5 rounded-full border border-[#1a1424]', f.online ? 'bg-[#4fb04b]' : 'bg-[#aaa6c8]')} />}
                {f.status === 'SENT' ? 'Pedido enviado' : f.status === 'RECEIVED' ? 'Quer ser seu amigo' : f.busy ? 'Em duelo' : f.online ? 'Online' : 'Fora'}
              </span>
            </span>
            {f.status === 'FRIEND' && (
              <span className="flex shrink-0 gap-1.5">
                <Btn className="px-2.5" disabled={!f.online || f.busy} onClick={() => void challenge(f)}>
                  Desafiar
                </Btn>
                <Btn tone="green" className="px-2.5" aria-label={`Chamar ${f.name} para uma dupla`} disabled={!f.online || f.busy} onClick={() => void team(f)}>
                  2x2
                </Btn>
              </span>
            )}
            {f.status === 'RECEIVED' && (
              <Btn tone="green" onClick={() => void change('friend_accept', f.userId)}>
                Aceitar
              </Btn>
            )}
            <button
              type="button"
              aria-label={f.status === 'FRIEND' ? `Desfazer amizade com ${f.name}` : `Recusar ${f.name}`}
              onClick={() => void change('friend_remove', f.userId)}
              className="grid size-11 shrink-0 place-items-center"
            >
              <X className="size-5" />
            </button>
          </Row>
        ))}
        {data?.length === 0 && <Note>Troque selos com seus amigos: amigos online aparecem aqui prontos para o desafio.</Note>}
      </div>
    </Sheet>
  );
}

// ----- Histórico e ajustes ---------------------------------------------------

const MODES: Record<PelejaMode, string> = {
  ranked: 'Ranqueada',
  friend: 'Amistoso',
  cpu: 'Treino',
};
export function HistoryPanel() {
  const { data, error } = useQuery('history', {});
  return (
    <Sheet title="Últimos duelos" onClose={close}>
      {error && <Note>{error}</Note>}
      {data?.length === 0 && <Note>Nenhum duelo ainda.</Note>}
      <div className="space-y-2">
        {data?.map((m) => (
          <Row key={m.id}>
            <span
              className={cn(
                'w-20 shrink-0 rounded-md px-2 py-1 text-center text-sm font-extrabold text-white',
                m.result === 'win' ? 'bg-[#3c7a47]' : m.result === 'loss' ? 'bg-[#d42a48]' : 'bg-[#5d586a]',
              )}
            >
              {m.result === 'win' ? 'Vitória' : m.result === 'loss' ? 'Derrota' : 'Empate'}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate">{m.rival}</b>
              {m.mate && <span className="block truncate text-xs">com {m.mate}</span>}
              <span className="text-xs text-[#474264]">
                {MODES[m.mode]}
                {m.duo && ' 2x2'} ·{' '}
                {new Date(m.at).toLocaleString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </span>
            <Title as="span" className="text-lg">
              {m.crowns[0]} × {m.crowns[1]}
            </Title>
            {m.trophies !== 0 && (
              <b className="flex items-center gap-0.5 text-sm tabular-nums">
                {m.trophies > 0 ? '+' : ''}
                {m.trophies}
                <Cup className="size-4" />
              </b>
            )}
          </Row>
        ))}
      </div>
    </Sheet>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange(on: boolean): void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 rounded-lg border-2 border-[#1a1424] bg-white/55 p-3 text-left">
      <span className="flex-1">
        <b className="block">{label}</b>
        <span className="text-xs text-[#474264]">{hint}</span>
      </span>
      <span className={cn('relative h-7 w-12 rounded-full border-[3px] border-[#1a1424] transition-colors', on ? 'bg-[#3c7a47]' : 'bg-[#bdb9dc]')}>
        <span className={cn('absolute top-0.5 size-4.5 rounded-full border-2 border-[#1a1424] bg-white transition-all', on ? 'left-5.5' : 'left-0.5')} />
      </span>
    </button>
  );
}
export function SettingsPanel({ onClose = close }: { onClose?(): void }) {
  const [prefs, setPrefs] = useState(() => ({ ...audioPrefs, lite: isLite() }));
  const audio = (key: 'sound' | 'music') => (on: boolean) => {
    setAudioPref(key, on);
    setPrefs((p) => ({ ...p, [key]: on }));
  };
  return (
    <Sheet title="Ajustes" onClose={onClose}>
      <div className="space-y-2">
        <Toggle label="Efeitos sonoros" hint="Golpes, cartas e torres" on={prefs.sound} onChange={audio('sound')} />
        <Toggle label="Música" hint="Batida de luta durante o duelo" on={prefs.music} onChange={audio('music')} />
        <Toggle
          label="Modo leve"
          hint="Menos partículas e desenho mais simples. Vale no próximo duelo"
          on={prefs.lite}
          onChange={(lite) => {
            try {
              localStorage.setItem('peleja.lite', lite ? '1' : '0');
            } catch {
              /* armazenamento bloqueado */
            }
            setPrefs((p) => ({ ...p, lite }));
          }}
        />
      </div>
    </Sheet>
  );
}
