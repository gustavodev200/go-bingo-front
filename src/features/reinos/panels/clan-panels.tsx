'use client';

import { Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  REINOS_CLAN_MAX,
  REINOS_CLAN_PRICE,
  REINOS_EMBLEM_COLORS,
  REINOS_EMBLEMS,
  REINOS_TROOP_IDS,
  REINOS_TROOPS,
  REINOS_WAR_ATTACKS,
  type ReinosChatChannel,
  type ReinosClanAccess,
  type ReinosClanMember,
  type ReinosClanSummary,
  type ReinosClanView,
  type ReinosEmblem,
  type ReinosInput,
  type ReinosWarSide,
} from '@/contracts';
import { sfx } from '../audio';
import { call } from '../connection';
import { ago, duration } from '../format';
import { useReinos } from '../store';
import { Btn, Cost, Emblem, Note, Portrait, Row, Sheet, Stars, Tabs, useNow, useQuery } from '../ui';
import { visit } from './kingdom-panels';

const ROLE = { LEADER: 'Líder', ELDER: 'Ancião', MEMBER: 'Membro' } as const;
const ACCESS: Record<ReinosClanAccess, string> = { OPEN: 'Aberto', REQUEST: 'Por pedido', CLOSED: 'Fechado' };
const FIELD = 'min-h-11 w-full rounded-xl border-2 border-[#bfa770] bg-white px-3 text-base text-[#33261a] placeholder:text-[#8d7a5c]';

function ClanForm({ clan, onDone, onCancel }: { clan?: ReinosClanView; onDone(view: ReinosClanView): void; onCancel(): void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState(clan?.description ?? '');
  const [emblem, setEmblem] = useState<ReinosEmblem>(clan?.emblem ?? { icon: 'folha', color: 'verde' });
  const [access, setAccess] = useState<ReinosClanAccess>(clan?.access ?? 'OPEN');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = clan ? await call('clan_edit', { description, emblem, access }) : await call('clan_create', { name, description, emblem, access });
    if (!res.ok) return void toast.error(res.error.message);
    sfx('done');
    void useReinos.getState().refresh();
    onDone(res.data);
  };
  return (
    <form onSubmit={(e) => void save(e)} className="space-y-3">
      {!clan && <input aria-label="Nome do clã" className={FIELD} placeholder="Nome do clã" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />}
      <textarea aria-label="Descrição" className={`${FIELD} py-2`} rows={2} placeholder="Descrição" maxLength={140} value={description} onChange={(e) => setDescription(e.target.value)} />
      <fieldset>
        <legend className="mb-1 text-sm font-bold">Emblema</legend>
        <div className="flex flex-wrap gap-1.5">
          {REINOS_EMBLEMS.map((icon) => (
            <button key={icon} type="button" aria-label={`Emblema ${icon}`} aria-pressed={emblem.icon === icon} onClick={() => setEmblem({ ...emblem, icon })} className="rounded-xl p-1 aria-pressed:bg-[#cfe6b0]">
              <Emblem emblem={{ ...emblem, icon }} />
            </button>
          ))}
        </div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {REINOS_EMBLEM_COLORS.map((color) => (
            <button key={color} type="button" aria-label={`Cor ${color}`} aria-pressed={emblem.color === color} onClick={() => setEmblem({ ...emblem, color })} className="rounded-xl p-1 aria-pressed:bg-[#cfe6b0]">
              <Emblem emblem={{ ...emblem, color }} size={34} />
            </button>
          ))}
        </div>
      </fieldset>
      <select aria-label="Quem pode entrar" className={FIELD} value={access} onChange={(e) => setAccess(e.target.value as ReinosClanAccess)}>
        {(Object.keys(ACCESS) as ReinosClanAccess[]).map((a) => (
          <option key={a} value={a}>
            {ACCESS[a]}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <Btn tone="cream" onClick={onCancel}>
          Voltar
        </Btn>
        <Btn type="submit" className="flex-1" disabled={!clan && name.trim().length < 3}>
          {clan ? 'Salvar' : <>Fundar · <Cost pay="amber" amount={REINOS_CLAN_PRICE} /></>}
        </Btn>
      </div>
    </form>
  );
}

function ClanCard({ c, children }: { c: ReinosClanSummary; children?: React.ReactNode }) {
  return (
    <Row>
      <Emblem emblem={c.emblem} size={46} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{c.name}</p>
        <p className="text-xs text-[#6b563d]">
          Nível {c.level} · {c.members}/{REINOS_CLAN_MAX} · 🏆 {c.trophies} · {c.warWins} guerras · {ACCESS[c.access]}
        </p>
        {c.description && <p className="text-xs">{c.description}</p>}
      </div>
      {children}
    </Row>
  );
}

function FindClan({ onJoined }: { onJoined(): void }) {
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const { data, error } = useQuery('clan_search', { query }, query);
  const join = async (clanId: string) => {
    const res = await call('clan_join', { clanId });
    if (!res.ok) return void toast.error(res.error.message);
    toast.success(res.data.joined ? 'Bem-vindo ao clã!' : 'Pedido enviado ao clã');
    if (res.data.joined) onJoined();
  };
  if (creating) return <ClanForm onDone={onJoined} onCancel={() => setCreating(false)} />;
  return (
    <>
      <form
        className="mb-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(typed.trim());
        }}
      >
        <input aria-label="Buscar clã" className={FIELD} placeholder="Buscar pelo nome" value={typed} maxLength={20} onChange={(e) => setTyped(e.target.value)} />
        <Btn type="submit">Buscar</Btn>
      </form>
      <Btn tone="clay" className="mb-3 w-full" onClick={() => setCreating(true)}>
        Fundar um clã
      </Btn>
      {error ? (
        <Note>{error}</Note>
      ) : !data ? (
        <Note>Carregando…</Note>
      ) : data.length === 0 ? (
        <Note>Nenhum clã encontrado. Que tal fundar o primeiro?</Note>
      ) : (
        <ul className="space-y-2">
          {data.map((c) => (
            <li key={c.id}>
              <ClanCard c={c}>
                {c.access !== 'CLOSED' && c.members < REINOS_CLAN_MAX && <Btn onClick={() => void join(c.id)}>{c.access === 'OPEN' ? 'Entrar' : 'Pedir'}</Btn>}
              </ClanCard>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Member({ m, clan, run }: { m: ReinosClanMember; clan: ReinosClanView; run<K extends 'clan_kick' | 'clan_role'>(op: K, data: ReinosInput<K>): void }) {
  const [open, setOpen] = useState(false);
  const me = useReinos((s) => s.snap?.userId);
  const self = m.userId === me;
  const lead = clan.myRole === 'LEADER';
  const canKick = !self && (lead || (clan.myRole === 'ELDER' && m.role === 'MEMBER'));
  return (
    <div className={`rounded-xl px-3 py-2 ${self ? 'bg-[#cfe6b0]' : 'bg-[#f1e4bf]'}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-10 w-full items-center gap-2 text-left">
        <span role="img" aria-label={m.online ? 'Online' : 'Offline'} className={`size-2.5 rounded-full ${m.online ? 'bg-[#3f8f45]' : 'bg-[#bfa770]'}`} />
        <span className="min-w-0 flex-1">
          <b className="block truncate">{m.name}</b>
          <span className="text-xs text-[#6b563d]">
            {ROLE[m.role]} · doou {m.donated} · recebeu {m.received}
          </span>
        </span>
        <b className="text-sm">🏆 {m.trophies}</b>
      </button>
      {open && !self && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn onClick={() => void visit(m.userId)}>Visitar</Btn>
          {lead && (
            <Btn tone="cream" onClick={() => run('clan_role', { userId: m.userId, role: m.role === 'ELDER' ? 'MEMBER' : 'ELDER' })}>
              {m.role === 'ELDER' ? 'Rebaixar' : 'Tornar ancião'}
            </Btn>
          )}
          {lead && (
            <Btn tone="cream" onClick={() => window.confirm(`Passar a liderança para ${m.name}?`) && run('clan_role', { userId: m.userId, role: 'LEADER' })}>
              Passar liderança
            </Btn>
          )}
          {canKick && (
            <Btn tone="clay" onClick={() => window.confirm(`Remover ${m.name} do clã?`) && run('clan_kick', { userId: m.userId })}>
              Remover
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}

export function ClanPanel({ onClose }: { onClose(): void }) {
  const tick = useReinos((s) => s.clanTick);
  const snap = useReinos((s) => s.snap);
  const open = useReinos((s) => s.open);
  const { data: clan, error, reload, setData } = useQuery('clan_view', {}, tick);
  const [tab, setTab] = useState<'members' | 'donate' | 'edit'>('members');
  const [giving, setGiving] = useState<string | null>(null);
  const now = useNow(30_000);
  const joined = () => {
    void useReinos.getState().refresh();
    void reload();
  };
  const run = async (op: 'clan_kick' | 'clan_role' | 'clan_decide' | 'donate_ask' | 'donate', data: object) => {
    const res = await call(op, data as never);
    if (!res.ok) return void toast.error(res.error.message);
    sfx('done');
    setData(res.data as ReinosClanView);
    if (op === 'donate') void useReinos.getState().refresh();
  };
  const leave = async () => {
    if (!window.confirm('Sair do clã?')) return;
    const res = await call('clan_leave', {});
    if (!res.ok) return void toast.error(res.error.message);
    joined();
  };
  if (!clan || !snap)
    return (
      <Sheet title="Clã" onClose={onClose}>
        {error ? <Note>{error}</Note> : clan === null ? <FindClan onJoined={joined} /> : <Note>Carregando…</Note>}
      </Sheet>
    );
  const officer = clan.myRole === 'LEADER' || clan.myRole === 'ELDER';
  const mine = REINOS_TROOP_IDS.filter((id) => snap.state.army[id]);
  return (
    <Sheet
      title={clan.name}
      onClose={onClose}
      tabs={
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            ['members', 'Integrantes'],
            ['donate', `Reforços${clan.donations.length ? ` (${clan.donations.length})` : ''}`],
            ...(clan.myRole === 'LEADER' ? ([['edit', 'Editar']] as const) : []),
          ]}
        />
      }
    >
      {tab === 'edit' ? (
        <ClanForm
          clan={clan}
          onCancel={() => setTab('members')}
          onDone={(v) => {
            setData(v);
            setTab('members');
          }}
        />
      ) : tab === 'donate' ? (
        <>
          <p className="mb-2 text-sm">Reforços doados moram na Casa da Aliança e saltam para defender a vila. Quem doa ganha XP para si e para o clã.</p>
          <Btn className="mb-3 w-full" onClick={() => void run('donate_ask', {})}>
            Pedir reforços
          </Btn>
          {clan.donations.length === 0 && <Note>Nenhum pedido agora.</Note>}
          <ul className="space-y-2">
            {clan.donations.map((d) => (
              <li key={d.id}>
                <Row className="flex-wrap">
                  <div className="flex-1">
                    <b>{d.name}</b>
                    <p className="text-xs text-[#6b563d]">
                      {d.filled}/{d.space} vagas · {ago(d.at, now)}
                    </p>
                  </div>
                  {d.userId !== snap.userId && (
                    <Btn tone="clay" onClick={() => setGiving(giving === d.id ? null : d.id)}>
                      Doar
                    </Btn>
                  )}
                  {giving === d.id && (
                    <div className="flex w-full gap-2 overflow-x-auto">
                      {mine.length === 0 && <p className="text-sm">Seu acampamento está vazio.</p>}
                      {mine.map((id) => (
                        <button key={id} type="button" aria-label={`Doar ${REINOS_TROOPS[id].name}`} onClick={() => void run('donate', { requestId: d.id, troop: id })} className="relative rounded-xl bg-[#dcebc0]">
                          <Portrait unit={id} size={56} />
                          <b className="absolute right-1 bottom-0 text-sm">×{snap.state.army[id]}</b>
                        </button>
                      ))}
                    </div>
                  )}
                </Row>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <ClanCard c={clan} />
          <div className="my-3 grid grid-cols-2 gap-2">
            <Btn tone="clay" onClick={() => open('war')}>
              Guerra de clãs
            </Btn>
            <Btn onClick={() => open('chat')}>Conversar</Btn>
          </div>
          {officer && clan.requests.length > 0 && (
            <div className="mb-3 space-y-2">
              <h3 className="text-sm font-bold">Querem entrar</h3>
              {clan.requests.map((r) => (
                <Row key={r.userId}>
                  <p className="flex-1 truncate font-bold">
                    {r.name} <span className="text-xs">🏆 {r.trophies}</span>
                  </p>
                  <Btn onClick={() => void run('clan_decide', { userId: r.userId, accept: true })}>Aceitar</Btn>
                  <Btn tone="cream" onClick={() => void run('clan_decide', { userId: r.userId, accept: false })}>
                    Recusar
                  </Btn>
                </Row>
              ))}
            </div>
          )}
          <div className="space-y-1.5">
            {clan.roster.map((m) => (
              <Member key={m.userId} m={m} clan={clan} run={(op, data) => void run(op, data)} />
            ))}
          </div>
          <Btn tone="cream" className="mt-4 w-full" onClick={() => void leave()}>
            Sair do clã
          </Btn>
        </>
      )}
    </Sheet>
  );
}

function Side({ side, right }: { side: ReinosWarSide; right?: boolean }) {
  return (
    <div className={`flex flex-1 flex-col items-center gap-1 ${right ? 'order-last' : ''}`}>
      <Emblem emblem={side.emblem} size={48} />
      <b className="text-center text-sm leading-tight">{side.name}</b>
      <span className="font-display text-2xl font-bold">
        {side.stars} <span className="text-[#e8a013]">★</span>
      </span>
      <span className="text-xs">{side.destruction}%</span>
    </div>
  );
}
export function WarPanel({ onClose }: { onClose(): void }) {
  const tick = useReinos((s) => s.clanTick);
  const clanId = useReinos((s) => s.snap?.clanId);
  const me = useReinos((s) => s.snap?.userId);
  const show = useReinos((s) => s.show);
  const { data: war, error, setData } = useQuery('war', {}, tick);
  const now = useNow();
  const run = async (op: 'war_search' | 'war_cancel') => {
    const res = await call(op, {});
    if (res.ok) setData(res.data);
    else toast.error(res.error.message);
  };
  const scout = async (slot: number) => {
    const res = await call('war_scout', { slot });
    if (res.ok) show({ kind: 'scout', opponent: res.data, warSlot: slot });
    else toast.error(res.error.message);
  };
  const mine = war?.us?.roster.find((s) => s.userId === me);
  return (
    <Sheet title="Guerra de clãs" onClose={onClose}>
      {!clanId ? (
        <Note>Entre num clã para lutar em guerras.</Note>
      ) : error ? (
        <Note>{error}</Note>
      ) : !war ? (
        <Note>Carregando…</Note>
      ) : (
        <>
          {war.us && war.them && (
            <>
              <div className="flex items-center rounded-[26px_8px_26px_8px] bg-[#f1e4bf] p-3">
                <Side side={war.us} />
                <div className="px-2 text-center">
                  <b className="font-display text-lg text-[#c4572f]">{war.status === 'ENDED' ? { WIN: 'Vitória!', LOSS: 'Derrota', DRAW: 'Empate' }[war.result ?? 'DRAW'] : 'contra'}</b>
                  {war.status === 'BATTLE' && war.endsAt && <p className="text-xs">{duration(war.endsAt - now)}</p>}
                </div>
                <Side side={war.them} right />
              </div>
              {war.status === 'BATTLE' && (
                <p className="my-2 text-center text-sm">{mine ? `Você tem ${mine.attacksLeft} ${mine.attacksLeft === 1 ? 'ataque' : 'ataques'}. Escolha um alvo:` : 'Você não foi escalado nesta guerra.'}</p>
              )}
              <ul className="space-y-1.5">
                {war.them.roster.map((s) => (
                  <li key={s.slot}>
                    <Row>
                      <Portrait building="tree" level={s.tree} size={48} />
                      <div className="min-w-0 flex-1">
                        <b className="block truncate">
                          {s.slot + 1}. {s.name}
                        </b>
                        <span className="text-xs">
                          <Stars n={s.stars} /> {s.destruction}%
                        </span>
                      </div>
                      {war.status === 'BATTLE' && !!mine?.attacksLeft && (
                        <Btn tone="clay" onClick={() => void scout(s.slot)}>
                          Espiar
                        </Btn>
                      )}
                    </Row>
                  </li>
                ))}
              </ul>
              {war.attacks.length > 0 && (
                <>
                  <h3 className="mt-3 mb-1 text-sm font-bold">Ataques</h3>
                  <ul className="space-y-1 text-sm">
                    {war.attacks.map((a, i) => (
                      <li key={i} className={`rounded-lg px-2 py-1 ${a.ours ? 'bg-[#dcebc0]' : 'bg-[#f3d3c2]'}`}>
                        <b>{a.attacker}</b> → {a.defender}: <Stars n={a.stars} /> {a.destruction}%
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
          {war.status === 'SEARCHING' ? (
            <div className="py-6 text-center">
              <p className="font-display text-lg font-bold">Procurando rivais…</p>
              <p className="mb-3 text-sm">Sem clã disponível em 2 minutos, um bando selvagem aceita o desafio.</p>
              <Btn tone="cream" onClick={() => void run('war_cancel')}>
                Desistir
              </Btn>
            </div>
          ) : (
            war.status !== 'BATTLE' && (
              <div className="py-4 text-center">
                <p className="mb-3 text-sm">Cada integrante escalado faz até {REINOS_WAR_ATTACKS} ataques em 24 h. Ganha o clã com mais estrelas; o desempate é pela destruição. As vilas são cópias: ninguém perde recursos nem troféus.</p>
                <Btn tone="clay" onClick={() => void run('war_search')}>
                  Procurar guerra
                </Btn>
              </div>
            )
          )}
        </>
      )}
    </Sheet>
  );
}

function ChatFeed({ channel }: { channel: ReinosChatChannel }) {
  const messages = useReinos((s) => s.chat[channel]);
  const me = useReinos((s) => s.snap?.userId);
  const { data, error } = useQuery('chat_list', { channel }, channel);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (data) useReinos.getState().setChat(channel, data);
  }, [data, channel]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const res = await call('chat_send', { channel, text: body });
    if (!res.ok) return void toast.error(res.error.message);
    useReinos.getState().addChat(res.data);
    setText('');
  };
  return (
    <>
      <div className="min-h-[38vh] space-y-1.5" aria-live="polite">
        {error && <Note>{error}</Note>}
        {!error && messages.length === 0 && <Note>Ninguém falou nada ainda.</Note>}
        {messages.map((m) => (
          <div key={m.id} className={`w-fit max-w-[85%] rounded-2xl px-3 py-1.5 text-sm ${m.userId === me ? 'ml-auto bg-[#cfe6b0]' : 'bg-[#f1e4bf]'}`}>
            <b className="block text-xs text-[#8a5a34]">{m.name}</b>
            <span className="break-words">{m.text}</span>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => void send(e)} className="sticky -bottom-5 mt-2 flex gap-2 bg-[#fbf3dc] py-2">
        <input aria-label="Mensagem" className={FIELD} maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escreva…" />
        <Btn type="submit" aria-label="Enviar">
          <Send className="size-4" />
        </Btn>
      </form>
    </>
  );
}
export function ChatPanel({ onClose }: { onClose(): void }) {
  const clanId = useReinos((s) => s.snap?.clanId);
  const [channel, setChannel] = useState<ReinosChatChannel>(clanId ? 'clan' : 'global');
  return (
    <Sheet
      title="Conversa"
      onClose={onClose}
      tabs={
        <Tabs
          value={channel}
          onChange={setChannel}
          options={[
            ['global', 'Mata toda'],
            ['clan', 'Clã'],
          ]}
        />
      }
    >
      <ChatFeed key={channel} channel={channel} />
    </Sheet>
  );
}
