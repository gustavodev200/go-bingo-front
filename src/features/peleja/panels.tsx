'use client';

import { Check, Copy, Swords, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PELEJA_CARD_IDS, PELEJA_CARDS, PELEJA_DECKS, PELEJA_ODDS, PELEJA_RANKS, pelejaDeckCost, pelejaScale, pelejaUpgrade, type PelejaCardId, type PelejaFriend, type PelejaMe, type PelejaMode, type PelejaRankRow } from '@/contracts';
import { cn } from '@/lib/utils';
import { audioPrefs, setAudioPref, sfx } from './audio';
import { usePeleja } from './store';
import { isLite } from './stage';
import { Btn, CardFace, Coin, CostTag, Hat, Note, Portrait, RankBadge, rankLabel, RarityName, RARITY_BG, Row, Sheet, Slab, Tabs, useQuery } from './ui';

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
  const rest = PELEJA_CARD_IDS.filter((id) => !deck.includes(id));
  const order = (list: PelejaCardId[]) => (sort === 'cost' ? [...list].sort((a, b) => PELEJA_CARDS[a].cost - PELEJA_CARDS[b].cost) : list);
  const owned = order(rest.filter((id) => cards[id]));
  const missing = order(rest.filter((id) => !cards[id]));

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
      tabs={<Tabs value={String(index)} options={Array.from({ length: PELEJA_DECKS }, (_, i) => [String(i), `Baralho ${i + 1}`] as const)} onChange={(v) => void act('deck_use', { index: Number(v) })} />}
    >
      <div className={cn('rounded-xl border-[3px] border-[#1d1411] p-3 pt-4', entering ? 'bg-[#ffd25e]' : 'bg-[#1f66ad]')}>
        <div className="grid grid-cols-4 gap-x-2.5 gap-y-3 text-[10px] sm:grid-cols-8 sm:gap-x-2">
          {deck.map((id) => (
            <button key={id} type="button" disabled={busy} aria-label={entering ? `Trocar ${PELEJA_CARDS[id].name}` : `Ver ${PELEJA_CARDS[id].name}`} onClick={() => void swap(id)} className={cn('focus-visible:outline-3 focus-visible:outline-white', entering && 'motion-safe:animate-pulse')}>
              <CardFace id={id} level={cards[id]?.l} copies={cards[id]?.n} />
            </button>
          ))}
        </div>
        <p className={cn('mt-3 flex items-center justify-center gap-2 text-sm font-bold', entering ? 'text-[#1d1411]' : 'text-white')}>
          {entering ? (
            <>
              Toque na carta que sai para entrar {PELEJA_CARDS[entering].name}
              <button type="button" onClick={() => setEntering(null)} className="min-h-11 px-2 underline">
                cancelar
              </button>
            </>
          ) : (
            <>Fôlego médio: {pelejaDeckCost(deck).toFixed(1).replace('.', ',')}</>
          )}
        </p>
      </div>
      <div className="mt-4 mb-2 flex items-center justify-between gap-2">
        <Slab as="h3" className="text-lg">
          Coleção {Object.keys(cards).length}/{PELEJA_CARD_IDS.length}
        </Slab>
        <button type="button" onClick={() => setSort(sort === 'cost' ? 'rarity' : 'cost')} className="min-h-11 px-2 text-sm font-bold underline">
          {sort === 'cost' ? 'Por fôlego' : 'Por raridade'}
        </button>
      </div>
      <div className="grid grid-cols-4 gap-x-2.5 gap-y-3.5 pt-1 text-[10px] sm:grid-cols-7">
        {owned.map((id) => (
          <button key={id} type="button" aria-label={`Ver ${PELEJA_CARDS[id].name}`} onClick={() => setOpen(id)}>
            <CardFace id={id} level={cards[id]!.l} copies={cards[id]!.n} />
          </button>
        ))}
        {missing.map((id) => (
          <button key={id} type="button" aria-label={`${PELEJA_CARDS[id].name}, ainda não encontrada`} onClick={() => setOpen(id)} className="opacity-70 grayscale-[.6]">
            <CardFace id={id} dim />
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
  }
  if (spell) {
    if (spell.dmg) rows.push(['Dano', `${pelejaScale(spell.dmg, level)}${spell.pulses ? ` × ${spell.pulses}` : ''}${grow(spell.dmg)}`], ['Dano em torre', '40%']);
    if (spell.root) rows.push(['Prende', sec(spell.root)]);
    if (spell.party) rows.push(['Festa', sec(spell.party)], ['Cura (0,5 s)', `${pelejaScale(spell.heal!, level)}${grow(spell.heal!)}`]);
    rows.push(['Raio', `${(spell.radius / 100).toFixed(1).replace('.', ',')} passos`]);
  }
  return (
    <Sheet title={def.name} onClose={onClose}>
      <div className="flex gap-4">
        <div className="relative w-32 shrink-0 self-start overflow-hidden rounded-xl border-[3px] border-[#1d1411]" style={{ background: RARITY_BG[def.rarity] }}>
          <Portrait id={id} className="w-full" />
          <CostTag cost={def.cost} className="absolute top-1 left-1 text-lg" />
        </div>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <RarityName rarity={def.rarity} />
            <span className="rounded-full bg-[#1d1411] px-2.5 py-0.5 text-xs font-bold text-white">{own ? `Nível ${level}` : 'Falta encontrar'}</span>
          </div>
          <p className="text-[15px] leading-snug font-semibold">{def.text}</p>
          <p className="text-sm leading-snug text-[#5d4433]">Dica: {def.tip}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2 rounded-md bg-white/60 px-2.5 py-1.5">
            <dt className="text-[#5d4433]">{k}</dt>
            <dd className="text-right font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {!own && <p className="mt-4 text-center text-sm font-semibold">Sai nos envelopes e na feira{PELEJA_ODDS[def.rarity].tier ? `, a partir da patente ${PELEJA_RANKS[PELEJA_ODDS[def.rarity].tier].name}` : ''}.</p>}
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {own && price && (
          <Btn
            tone="green"
            disabled={busy || own.n < price.copies || me.coins < price.coins}
            onClick={() => void act('upgrade', { card: id }).then((ok) => ok && sfx('fresh'))}
          >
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

// ----- Feira -----------------------------------------------------------------

export function ShopPanel({ me }: { me: PelejaMe }) {
  const { act, busy } = usePeleja();
  return (
    <Sheet title="Feira" onClose={close}>
      <p className="mb-4 text-sm">
        <Coin className="-mt-1" /> <b>{me.coins} tostões</b> · barraca nova todo dia à meia-noite. Nada aqui custa dinheiro de verdade.
      </p>
      <div className="grid grid-cols-2 gap-4 pt-2 text-xs sm:grid-cols-4">
        {me.offers.map((o, slot) => (
          <div key={slot} className="space-y-2">
            <CardFace id={o.card} className={cn('mx-auto max-w-36', o.sold && 'opacity-50')}>
              <span className="absolute right-1 bottom-1 rounded-md bg-[#1d1411] px-1.5 py-0.5 text-sm font-extrabold text-white">×{o.copies}</span>
              {!me.state.cards[o.card] && <span className="absolute top-1 right-1 rounded-md bg-[#c62f22] px-1.5 py-0.5 font-extrabold text-white">Nova!</span>}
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
  if (!data) return <Note>Contando os chapéus…</Note>;
  const row = (r: PelejaRankRow) => (
    <Row key={r.userId} className={cn(r.userId === me.userId && 'bg-[#ffd25e]')}>
      <Slab as="span" className="w-9 text-center text-lg">
        {r.rank}
      </Slab>
      <RankBadge trophies={r.trophies} className="size-10" />
      <span className="min-w-0 flex-1">
        <b className="block truncate">{r.name}</b>
        <span className="text-xs text-[#5d4433]">{rankLabel(r.trophies)}</span>
      </span>
      <b className="flex items-center gap-1 tabular-nums">
        {r.value} <Hat />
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
function RankLadder({ best }: { best: number }) {
  return (
    <ol className="space-y-2">
      {PELEJA_RANKS.map((r, i) => (
        <li key={r.name}>
          <Row className={cn(best < r.from && 'opacity-60')}>
            <RankBadge trophies={r.from} className="size-12" />
            <span className="flex-1">
              <b className="block">{r.name}</b>
              <span className="text-xs text-[#5d4433]">{i === 0 ? 'Todo mundo começa aqui' : i === 1 ? 'Libera Relíquias + envelope especial' : i === 2 ? 'Libera Lendas + envelope especial' : 'Envelope especial'}</span>
            </span>
            <b className="flex items-center gap-1 tabular-nums">
              {r.from} <Hat />
            </b>
            {best >= r.from && <Check className="size-5 text-[#3f8a3c]" strokeWidth={4} aria-label="Alcançada" />}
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
  async function room() {
    const made = await run('room_create', {});
    if (!made) return;
    open(null);
    wait({ kind: 'room', code: made.code });
  }
  async function challenge(f: PelejaFriend) {
    if ((await run('challenge', { userId: f.userId })) === undefined) return;
    open(null);
    wait({ kind: 'challenge', name: f.name });
  }
  const field = 'min-h-11 w-full min-w-0 rounded-lg border-[3px] border-[#1d1411] bg-white px-3 font-bold uppercase placeholder:text-[#8a7765] placeholder:normal-case focus-visible:outline-3 focus-visible:outline-[#1f66ad]';
  return (
    <Sheet title="Amigos" onClose={close}>
      <section className="rounded-xl border-[3px] border-[#1d1411] bg-[#1f66ad] p-3 text-white">
        <Slab as="h3" className="text-lg">
          Jogar com alguém agora
        </Slab>
        <p className="mt-1 mb-3 text-sm">Crie uma sala e mande o link, ou entre com o código que recebeu.</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Btn tone="gold" onClick={() => void room()} className="shrink-0">
            <Swords className="size-5" /> Criar sala
          </Btn>
          <form
            className="flex flex-1 gap-2 text-[#1d1411]"
            onSubmit={(e) => {
              e.preventDefault();
              void run('room_join', { code });
            }}
          >
            <input aria-label="Código da sala" value={code} onChange={(e) => setCode(e.target.value)} maxLength={5} placeholder="Código da sala" autoComplete="off" className={field} />
            <Btn type="submit" tone="paper" disabled={code.trim().length !== 5}>
              Entrar
            </Btn>
          </form>
        </div>
      </section>
      <Row className="mt-4">
        <span className="flex-1 text-sm">
          Sua etiqueta: <b className="text-base">#{me.tag}</b>
        </span>
        <button
          type="button"
          aria-label="Copiar etiqueta"
          className="grid size-11 place-items-center rounded-lg border-2 border-[#1d1411] bg-white"
          onClick={() => void navigator.clipboard?.writeText(`#${me.tag}`).then(() => toast.success('Etiqueta copiada'))}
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
        <input aria-label="Etiqueta do amigo" value={tag} onChange={(e) => setTag(e.target.value)} maxLength={8} placeholder="Etiqueta do amigo" autoComplete="off" className={field} />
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
              <b className="block truncate">{f.name}</b>
              <span className="flex items-center gap-1.5 text-xs text-[#5d4433]">
                {f.status === 'FRIEND' && <span className={cn('size-2.5 rounded-full border border-[#1d1411]', f.online ? 'bg-[#4fb04b]' : 'bg-[#b9ab98]')} />}
                {f.status === 'SENT' ? 'Pedido enviado' : f.status === 'RECEIVED' ? 'Quer ser seu amigo' : f.busy ? 'Em peleja' : f.online ? 'Online' : 'Fora'}
              </span>
            </span>
            {f.status === 'FRIEND' && (
              <Btn disabled={!f.online || f.busy} onClick={() => void challenge(f)}>
                Desafiar
              </Btn>
            )}
            {f.status === 'RECEIVED' && (
              <Btn tone="green" onClick={() => void change('friend_accept', f.userId)}>
                Aceitar
              </Btn>
            )}
            <button type="button" aria-label={f.status === 'FRIEND' ? `Desfazer amizade com ${f.name}` : `Recusar ${f.name}`} onClick={() => void change('friend_remove', f.userId)} className="grid size-11 shrink-0 place-items-center">
              <X className="size-5" />
            </button>
          </Row>
        ))}
        {data?.length === 0 && <Note>Troque etiquetas com a galera: amigos online aparecem aqui prontos para o desafio.</Note>}
      </div>
    </Sheet>
  );
}

// ----- Histórico e ajustes ---------------------------------------------------

const MODES: Record<PelejaMode, string> = { ranked: 'Ranqueada', friend: 'Amistoso', cpu: 'Treino' };
export function HistoryPanel() {
  const { data, error } = useQuery('history', {});
  return (
    <Sheet title="Últimas pelejas" onClose={close}>
      {error && <Note>{error}</Note>}
      {data?.length === 0 && <Note>Nenhuma peleja ainda.</Note>}
      <div className="space-y-2">
        {data?.map((m) => (
          <Row key={m.id}>
            <span className={cn('w-20 shrink-0 rounded-md px-2 py-1 text-center text-sm font-extrabold text-white', m.result === 'win' ? 'bg-[#3f8a3c]' : m.result === 'loss' ? 'bg-[#c62f22]' : 'bg-[#6d675f]')}>{m.result === 'win' ? 'Vitória' : m.result === 'loss' ? 'Derrota' : 'Empate'}</span>
            <span className="min-w-0 flex-1">
              <b className="block truncate">{m.rival}</b>
              <span className="text-xs text-[#5d4433]">
                {MODES[m.mode]} · {new Date(m.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </span>
            </span>
            <Slab as="span" className="text-lg">
              {m.crowns[0]} × {m.crowns[1]}
            </Slab>
            {m.trophies !== 0 && (
              <b className="flex items-center gap-0.5 text-sm tabular-nums">
                {m.trophies > 0 ? '+' : ''}
                {m.trophies}
                <Hat className="size-4" />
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
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 rounded-lg border-2 border-[#1d1411] bg-white/55 p-3 text-left">
      <span className="flex-1">
        <b className="block">{label}</b>
        <span className="text-xs text-[#5d4433]">{hint}</span>
      </span>
      <span className={cn('relative h-7 w-12 rounded-full border-[3px] border-[#1d1411] transition-colors', on ? 'bg-[#3f8a3c]' : 'bg-[#cbbd9f]')}>
        <span className={cn('absolute top-0.5 size-4.5 rounded-full border-2 border-[#1d1411] bg-white transition-all', on ? 'left-5.5' : 'left-0.5')} />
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
        <Toggle label="Batida de baião" hint="Zabumba e triângulo durante a peleja" on={prefs.music} onChange={audio('music')} />
        <Toggle
          label="Modo leve"
          hint="Menos papel picado e desenho mais simples. Vale na próxima peleja"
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
