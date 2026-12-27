'use client';

import { Copy } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  REINOS_ACHIEVEMENTS,
  REINOS_DAILY,
  REINOS_LEAGUES,
  REINOS_SHIELD_OFFER,
  REINOS_THEME_IDS,
  REINOS_THEMES,
  REINOS_WEEKLY,
  reinosBuildCost,
  reinosLeague,
  reinosPlayerLevel,
  type ReinosBattleLog,
  type ReinosGoal,
  type ReinosRankRow,
  type ReinosThemeId,
} from '@/contracts';
import { usePowerSave } from '@/features/game/power-save';
import { audioPrefs, setAudioPref, sfx } from '../audio';
import { call } from '../connection';
import { ago, amount, duration, short } from '../format';
import { useReinos } from '../store';
import { Btn, Cost, Meter, Note, Portrait, ResIcon, Row, Sheet, Stars, Tabs, useNow, useQuery } from '../ui';

export async function visit(userId: string) {
  const res = await call('visit', { userId });
  if (res.ok) useReinos.getState().show({ kind: 'visit', visit: res.data });
  else toast.error(res.error.message);
}

export function GoalsPanel({ onClose }: { onClose(): void }) {
  const [tab, setTab] = useState<'daily' | 'weekly' | 'all'>('daily');
  const snap = useReinos((s) => s.snap);
  const busy = useReinos((s) => s.busy);
  const act = useReinos((s) => s.act);
  if (!snap) return null;
  const { daily, weekly, stats, achievements } = snap.state;
  const [list, counts, claimed]: [readonly ReinosGoal[], typeof stats, string[]] =
    tab === 'daily' ? [REINOS_DAILY, daily.counts, daily.claimed] : tab === 'weekly' ? [REINOS_WEEKLY, weekly.counts, weekly.claimed] : [REINOS_ACHIEVEMENTS, stats, achievements];
  return (
    <Sheet
      title="Missões"
      onClose={onClose}
      tabs={
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            ['daily', 'Do dia'],
            ['weekly', 'Da semana'],
            ['all', 'Conquistas'],
          ]}
        />
      }
    >
      <ul className="space-y-2">
        {list.map((g) => {
          const have = Math.min(g.goal, counts[g.stat] ?? 0);
          const done = claimed.includes(g.id);
          return (
            <li key={g.id}>
              <Row className={done ? 'opacity-55' : ''}>
                <div className="flex-1">
                  <p className="text-sm font-bold">{g.name}</p>
                  <Meter value={have} max={g.goal} label={`${amount(have)}/${amount(g.goal)}`} />
                </div>
                {done ? (
                  <span className="text-sm font-bold text-[#2f7a37]">Feita ✓</span>
                ) : (
                  <Btn aria-label={`Receber prêmio: ${g.name}`} disabled={busy || have < g.goal} onClick={async () => (await act('claim', { id: g.id })) && sfx('coin')}>
                    <ResIcon id="crystals" /> {g.crystals}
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

const THEME_LOOK: Record<ReinosThemeId, string> = {
  clareira: 'linear-gradient(135deg,#86bd5a,#3d7a3a)',
  ipe: 'linear-gradient(135deg,#f2c230,#8a9a3f)',
  igarape: 'linear-gradient(135deg,#54c3d6,#2f8a6b)',
  noite: 'linear-gradient(135deg,#3f6a6c,#141d3a)',
};
export function ShopPanel({ onClose }: { onClose(): void }) {
  const snap = useReinos((s) => s.snap);
  const busy = useReinos((s) => s.busy);
  const { act, place } = useReinos.getState();
  const now = useNow();
  if (!snap) return null;
  const { state } = snap;
  const huts = state.buildings.filter((b) => b.type === 'hut').length;
  const hut = reinosBuildCost('hut', 1, huts);
  return (
    <Sheet title="Feirinha" onClose={onClose}>
      <p className="mb-3 text-sm text-[#6b563d]">Cristais se ganham jogando (missões, conquistas, temporada). Nada aqui custa dinheiro de verdade.</p>
      <div className="space-y-2">
        <Row>
          <Portrait building="hut" size={60} />
          <div className="flex-1">
            <p className="font-bold">Mais um joão-de-barro</p>
            <p className="text-xs text-[#6b563d]">Uma obra a mais ao mesmo tempo ({huts}/4).</p>
          </div>
          {huts < 4 ? (
            <Btn aria-label="Comprar casa do joão-de-barro" onClick={() => place({ id: null, type: 'hut', level: 1, x: 12, y: 12 })}>
              <Cost pay="crystals" amount={hut.amount} />
            </Btn>
          ) : (
            <b className="text-sm text-[#2f7a37]">Completo</b>
          )}
        </Row>
        <Row>
          <span className="grid size-15 place-items-center text-4xl" aria-hidden>
            🛡️
          </span>
          <div className="flex-1">
            <p className="font-bold">Escudo de {REINOS_SHIELD_OFFER.hours} h</p>
            <p className="text-xs text-[#6b563d]">{snap.shieldUntil && snap.shieldUntil > now ? `Protegido por ${duration(snap.shieldUntil - now)}.` : 'Ninguém invade enquanto durar. Atacar desfaz o escudo.'}</p>
          </div>
          <Btn aria-label="Comprar escudo" disabled={busy} onClick={async () => (await act('buy_shield', {})) && sfx('coin')}>
            <Cost pay="crystals" amount={REINOS_SHIELD_OFFER.price} />
          </Btn>
        </Row>
      </div>
      <h3 className="font-display mt-4 mb-2 text-lg font-bold text-[#2c4f2c]">Paisagens</h3>
      <div className="grid grid-cols-2 gap-2">
        {REINOS_THEME_IDS.map((id) => {
          const owned = state.themes.includes(id);
          return (
            <button key={id} type="button" disabled={busy || state.theme === id} onClick={async () => (await act('buy_theme', { theme: id })) && sfx('coin')} className="overflow-hidden rounded-[20px_6px_20px_6px] bg-[#f1e4bf] text-left disabled:ring-4 disabled:ring-[#3f8f45]">
              <span className="block h-16" style={{ background: THEME_LOOK[id] }} />
              <span className="flex items-center justify-between gap-2 p-2 text-sm font-bold">
                {REINOS_THEMES[id].name}
                {state.theme === id ? <span className="text-[#2f7a37]">Em uso</span> : owned ? 'Usar' : <span className="text-[#33261a]"><ResIcon id="crystals" className="size-4" /> {REINOS_THEMES[id].price}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

export function RankTable({ rows, me, unit, onPick }: { rows: ReinosRankRow[]; me: ReinosRankRow | null; unit: string; onPick?(id: string): void }) {
  if (rows.length === 0) return <Note>Ainda não há ninguém aqui.</Note>;
  const line = (r: ReinosRankRow, mine: boolean) => (
    <button type="button" disabled={!onPick} onClick={() => onPick?.(r.id)} className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left ${mine ? 'bg-[#cfe6b0]' : 'bg-[#f1e4bf]'}`}>
      <b className="w-8 text-center text-lg text-[#8a5a34]">{r.rank}</b>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{r.name}</span>
        <span className="block truncate text-xs text-[#6b563d]">{[r.clan, r.tree > 0 && `Árvore-Mãe ${r.tree}`].filter(Boolean).join(' · ')}</span>
      </span>
      <b className="tabular-nums">
        {amount(r.value)} <span className="text-xs font-semibold">{unit}</span>
      </b>
    </button>
  );
  return (
    <ol className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.id}>{line(r, r.id === me?.id)}</li>
      ))}
      {me && !rows.some((r) => r.id === me.id) && <li className="border-t-2 border-dashed border-[#bfa770] pt-1.5">{line(me, true)}</li>}
    </ol>
  );
}
export function RankingPanel({ onClose }: { onClose(): void }) {
  const [scope, setScope] = useState<'global' | 'season' | 'friends' | 'clans'>('global');
  const { data, error } = useQuery('ranking', { scope }, scope);
  const snap = useReinos((s) => s.snap);
  const now = useNow(60_000);
  return (
    <Sheet
      title="Ranking"
      onClose={onClose}
      tabs={
        <Tabs
          value={scope}
          onChange={setScope}
          options={[
            ['global', 'Global'],
            ['season', 'Temporada'],
            ['friends', 'Amigos'],
            ['clans', 'Clãs'],
          ]}
        />
      }
    >
      {scope === 'season' && snap && (
        <p className="mb-2 text-sm">
          Termina em <b>{duration(snap.season.endsAt - now)}</b>. Soma os troféus que você ganha atacando; no fim, prêmios em cristais.
        </p>
      )}
      {error ? <Note>{error}</Note> : data ? <RankTable rows={data.rows} me={data.me} unit={scope === 'season' ? 'pts' : '🏆'} onPick={scope === 'clans' ? undefined : (id) => void visit(id)} /> : <Note>Carregando…</Note>}
    </Sheet>
  );
}

export function FriendsPanel({ onClose }: { onClose(): void }) {
  const { data, error, setData } = useQuery('friends', {});
  const tag = useReinos((s) => s.snap?.tag ?? '');
  const [typed, setTyped] = useState('');
  const run = async (op: 'friend_accept' | 'friend_remove', userId: string) => {
    const res = await call(op, { userId });
    if (res.ok) setData(res.data);
    else toast.error(res.error.message);
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await call('friend_add', { tag: typed });
    if (!res.ok) return void toast.error(res.error.message);
    setData(res.data);
    setTyped('');
    toast.success('Pedido enviado');
  };
  return (
    <Sheet title="Amigos" onClose={onClose}>
      <Row className="mb-3">
        <p className="flex-1 text-sm">
          Sua etiqueta: <b className="text-base tracking-wider">#{tag}</b>
        </p>
        <Btn tone="cream" aria-label="Copiar etiqueta" onClick={() => void navigator.clipboard?.writeText(`#${tag}`).then(() => toast('Etiqueta copiada'))}>
          <Copy className="size-4" />
        </Btn>
      </Row>
      <form onSubmit={(e) => void add(e)} className="mb-3 flex gap-2">
        <input aria-label="Etiqueta do amigo" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="#ETIQUETA" maxLength={8} className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-[#bfa770] bg-white px-3 text-base uppercase placeholder:text-[#8d7a5c]" />
        <Btn type="submit" disabled={typed.trim().length < 7}>
          Adicionar
        </Btn>
      </form>
      {error ? (
        <Note>{error}</Note>
      ) : !data ? (
        <Note>Carregando…</Note>
      ) : data.length === 0 ? (
        <Note>Troque etiquetas com a galera para visitar as vilas uns dos outros.</Note>
      ) : (
        <ul className="space-y-2">
          {data.map((f) => (
            <li key={f.userId}>
              <Row className="flex-wrap">
                <span aria-label={f.online ? 'Online' : 'Offline'} role="img" className={`size-3 rounded-full ${f.online ? 'bg-[#3f8f45]' : 'bg-[#bfa770]'}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{f.name}</p>
                  <p className="text-xs text-[#6b563d]">
                    🏆 {f.trophies} · Árvore-Mãe {f.tree} {f.status === 'SENT' && '· pedido enviado'}
                  </p>
                </div>
                {f.status === 'RECEIVED' && <Btn onClick={() => void run('friend_accept', f.userId)}>Aceitar</Btn>}
                {f.status === 'FRIEND' && <Btn onClick={() => void visit(f.userId)}>Visitar</Btn>}
                <Btn tone="cream" onClick={() => void run('friend_remove', f.userId)}>
                  {f.status === 'FRIEND' ? 'Remover' : 'Recusar'}
                </Btn>
              </Row>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function LogRow({ b, now }: { b: ReinosBattleLog; now: number }) {
  const watch = async () => {
    const res = await call('replay', { battleId: b.id });
    if (res.ok) useReinos.getState().show({ kind: 'replay', replay: res.data });
    else toast.error(res.error.message);
  };
  const good = b.attack ? b.stars > 0 : b.stars === 0;
  return (
    <Row className={good ? 'bg-[#dcebc0]' : 'bg-[#f3d3c2]'}>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{b.rival}</p>
        <p className="text-xs">
          <Stars n={b.stars} /> {b.destruction}% · {ago(b.at, now)}
          {b.kind === 'WAR' && ' · guerra'}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 text-xs font-bold">
          {(['amber', 'sap', 'moon'] as const).map((r) => b.loot[r] > 0 && <span key={r}><ResIcon id={r} className="size-3.5" /> {b.attack ? '+' : '−'}{short(b.loot[r])}</span>)}
          <span>🏆 {b.trophies > 0 ? '+' : ''}{b.trophies}</span>
        </p>
      </div>
      <Btn tone="cream" onClick={() => void watch()}>
        Rever
      </Btn>
    </Row>
  );
}
export function HistoryPanel({ onClose }: { onClose(): void }) {
  const [side, setSide] = useState<'attack' | 'defense'>('attack');
  const { data, error } = useQuery('history', {});
  const now = useNow(30_000);
  const rows = data?.filter((b) => b.attack === (side === 'attack'));
  return (
    <Sheet
      title="Batalhas"
      onClose={onClose}
      tabs={
        <Tabs
          value={side}
          onChange={setSide}
          options={[
            ['attack', 'Meus ataques'],
            ['defense', 'Defesas'],
          ]}
        />
      }
    >
      {error ? <Note>{error}</Note> : !rows ? <Note>Carregando…</Note> : rows.length === 0 ? <Note>Nenhuma batalha por aqui ainda.</Note> : <div className="space-y-2">{rows.map((b) => <LogRow key={b.id} b={b} now={now} />)}</div>}
    </Sheet>
  );
}

export function NoticesPanel({ onClose }: { onClose(): void }) {
  const { data, error } = useQuery('notices', {});
  const now = useNow(30_000);
  const close = () => {
    void useReinos.getState().refresh();
    onClose();
  };
  return (
    <Sheet title="Avisos" onClose={close}>
      {error ? (
        <Note>{error}</Note>
      ) : !data ? (
        <Note>Carregando…</Note>
      ) : data.length === 0 ? (
        <Note>Tudo calmo na mata.</Note>
      ) : (
        <ul className="space-y-2">
          {data.map((n) => (
            <li key={n.id}>
              <Row className={n.read ? '' : 'ring-2 ring-[#e8a013]'}>
                <p className="flex-1 text-sm">{n.text}</p>
                <span className="text-xs text-[#6b563d]">{ago(n.at, now)}</span>
              </Row>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

export function ProfilePanel({ onClose }: { onClose(): void }) {
  const snap = useReinos((s) => s.snap);
  if (!snap) return null;
  const { level, into, need } = reinosPlayerLevel(snap.xp);
  const next = REINOS_LEAGUES.find((l) => l.min > snap.trophies);
  const s = snap.state.stats;
  const facts: [string, number][] = [
    ['Invasões', s.attacks ?? 0],
    ['Vitórias', s.wins ?? 0],
    ['Estrelas', s.stars ?? 0],
    ['Defesas vencidas', s.defended ?? 0],
    ['Recursos saqueados', s.looted ?? 0],
    ['Obras concluídas', s.built ?? 0],
    ['Guerreiros doados', s.donated ?? 0],
    ['Estrelas de guerra', s.warStars ?? 0],
  ];
  return (
    <Sheet title={snap.name} onClose={onClose}>
      <p className="mb-2 text-sm">
        Etiqueta <b className="tracking-wider">#{snap.tag}</b>
      </p>
      <Meter value={into} max={need} color="#2f6fb0" label={`Nível ${level} · ${into}/${need} XP`} />
      <Row className="my-3">
        <span className="text-3xl" aria-hidden>
          🏆
        </span>
        <div>
          <p className="font-bold">
            {amount(snap.trophies)} troféus · Liga {reinosLeague(snap.trophies).name}
          </p>
          <p className="text-xs text-[#6b563d]">
            Recorde {amount(snap.best)}
            {next && ` · faltam ${next.min - snap.trophies} para ${next.name}`} · Temporada: {amount(snap.season.points)} pts
          </p>
        </div>
      </Row>
      <dl className="grid grid-cols-2 gap-2">
        {facts.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-[#f1e4bf] p-2 text-center">
            <dd className="font-display text-xl font-bold">{short(v)}</dd>
            <dt className="text-xs text-[#6b563d]">{k}</dt>
          </div>
        ))}
      </dl>
    </Sheet>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange(on: boolean): void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-14 w-full items-center gap-3 rounded-[18px_5px_18px_5px] bg-[#f1e4bf] px-3 text-left">
      <span className="flex-1">
        <b className="block">{label}</b>
        <span className="text-xs text-[#6b563d]">{hint}</span>
      </span>
      <span className={`flex h-7 w-12 items-center rounded-full p-1 transition ${on ? 'justify-end bg-[#3f8f45]' : 'justify-start bg-[#bfa770]'}`}>
        <span className="size-5 rounded-full bg-white" />
      </span>
    </button>
  );
}
export function SettingsPanel({ onClose }: { onClose(): void }) {
  const [sound, setSound] = useState(audioPrefs.sound);
  const [music, setMusic] = useState(audioPrefs.music);
  const [save, setSave] = usePowerSave();
  return (
    <Sheet title="Ajustes" onClose={onClose}>
      <div className="space-y-2">
        <Toggle label="Efeitos sonoros" hint="Batalha, coleta e obras" on={sound} onChange={(v) => (setSound(v), setAudioPref('sound', v))} />
        <Toggle label="Sons da mata" hint="Ambiente musical suave" on={music} onChange={(v) => (setMusic(v), setAudioPref('music', v))} />
        <Toggle label="Economia de bateria" hint="Menos quadros e partículas. Vale ao voltar para a vila" on={save} onChange={setSave} />
      </div>
    </Sheet>
  );
}
