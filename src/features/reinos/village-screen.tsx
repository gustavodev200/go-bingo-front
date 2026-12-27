'use client';

import { Bell, BookOpen, Hammer, LogOut, Medal, Menu, MessageCircle, ScrollText, Settings, ShoppingBasket, Swords, Target, Trophy, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  REINOS_ACHIEVEMENTS,
  REINOS_DAILY,
  REINOS_RESOURCE_NAMES,
  REINOS_WEEKLY,
  reinosArmySpace,
  reinosCampSpace,
  reinosLeague,
  reinosPlayerLevel,
  type ReinosResource,
  type ReinosSnapshot,
} from '@/contracts';
import { cn } from '@/lib/utils';
import { sfx } from './audio';
import { call } from './connection';
import { mountVillage } from './engine/village-scene';
import { amount, duration, short } from './format';
import { ArmyPanel, HeroesPanel, LabPanel } from './panels/army-panel';
import { BuildPanel } from './panels/build-panel';
import { ChatPanel, ClanPanel, WarPanel } from './panels/clan-panels';
import { FriendsPanel, GoalsPanel, HistoryPanel, NoticesPanel, ProfilePanel, RankingPanel, SettingsPanel, ShopPanel } from './panels/kingdom-panels';
import { ManualPanel } from './panels/manual';
import { PlacingBar, SelectionBar } from './panels/selection-bar';
import { useReinos, type Panel } from './store';
import { Tutorial } from './tutorial';
import { Meter, ResIcon, Sheet, useNow } from './ui';

const PANELS: Record<Panel, (p: { onClose(): void }) => React.ReactNode> = {
  build: BuildPanel,
  army: ArmyPanel,
  lab: LabPanel,
  heroes: HeroesPanel,
  clan: ClanPanel,
  war: WarPanel,
  goals: GoalsPanel,
  ranking: RankingPanel,
  friends: FriendsPanel,
  shop: ShopPanel,
  notices: NoticesPanel,
  history: HistoryPanel,
  settings: SettingsPanel,
  manual: ManualPanel,
  chat: ChatPanel,
  profile: ProfilePanel,
  more: MorePanel,
};

/** Procura rival e abre a tela de espiar. */
export async function findRival() {
  const res = await call('find', {});
  if (res.ok) useReinos.getState().show({ kind: 'scout', opponent: res.data });
  else toast.error(res.error.message);
}

export function claimable(snap: ReinosSnapshot): number {
  const { daily, weekly, stats, achievements } = snap.state;
  return (
    REINOS_DAILY.filter((g) => (daily.counts[g.stat] ?? 0) >= g.goal && !daily.claimed.includes(g.id)).length +
    REINOS_WEEKLY.filter((g) => (weekly.counts[g.stat] ?? 0) >= g.goal && !weekly.claimed.includes(g.id)).length +
    REINOS_ACHIEVEMENTS.filter((g) => (stats[g.stat] ?? 0) >= g.goal && !achievements.includes(g.id)).length
  );
}

function MorePanel({ onClose }: { onClose(): void }) {
  const open = useReinos((s) => s.open);
  const items: [Panel, string, LucideIcon][] = [
    ['ranking', 'Ranking', Medal],
    ['friends', 'Amigos', Users],
    ['history', 'Batalhas', ScrollText],
    ['shop', 'Feirinha', ShoppingBasket],
    ['war', 'Guerra', Swords],
    ['notices', 'Avisos', Bell],
    ['manual', 'Manual', BookOpen],
    ['settings', 'Ajustes', Settings],
  ];
  return (
    <Sheet title="Mais" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {items.map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => open(id)} className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-[20px_6px_20px_6px] bg-[#f1e4bf] text-sm font-bold">
            <Icon className="size-6 text-[#2c4f2c]" />
            {label}
          </button>
        ))}
        <Link href="/" className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-[20px_6px_20px_6px] bg-[#f3d3c2] text-sm font-bold">
          <LogOut className="size-6 text-[#a3431f]" />
          Sair do jogo
        </Link>
      </div>
    </Sheet>
  );
}

function Capsule({ id, value, cap }: { id: ReinosResource; value: number; cap?: number }) {
  const full = cap !== undefined && value >= cap;
  return (
    <div aria-label={`${REINOS_RESOURCE_NAMES[id]}: ${amount(value)}${cap === undefined ? '' : ` de ${amount(cap)}`}`} role="group" className="relative flex h-8 min-w-20 items-center gap-1 overflow-hidden rounded-[14px_4px_14px_4px] bg-[#1b2f1f]/85 pr-2.5 pl-1 text-white">
      {cap !== undefined && <span aria-hidden className={cn('absolute inset-y-0 left-0', full ? 'bg-[#c4572f]/70' : 'bg-white/15')} style={{ width: `${Math.min(100, (value / Math.max(1, cap)) * 100)}%` }} />}
      <ResIcon id={id} className="relative" />
      <b className="relative ml-auto text-sm tabular-nums">{short(value)}</b>
    </div>
  );
}

function Round({ label, icon: Icon, badge, onClick, tone = 'bg-[#1b2f1f]/85 text-white' }: { label: string; icon: LucideIcon; badge?: number | boolean; onClick(): void; tone?: string }) {
  return (
    <button type="button" aria-label={badge ? `${label} (novidades)` : label} title={label} onClick={onClick} className={cn('pointer-events-auto relative grid size-12 place-items-center rounded-[18px_6px_18px_6px] shadow-lg focus-visible:outline-3 focus-visible:outline-[#ffd36b]', tone)}>
      <Icon className="size-6" />
      {!!badge && <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#d8432b] px-1 text-xs font-bold text-white">{badge === true ? '!' : badge}</span>}
    </button>
  );
}
function DockButton({ label, icon: Icon, onClick, sub }: { label: string; icon: LucideIcon; onClick(): void; sub?: string }) {
  return (
    <button type="button" onClick={onClick} className="pointer-events-auto flex h-16 min-w-16 flex-1 flex-col items-center justify-center rounded-[20px_6px_20px_6px] border-b-4 border-[#bfa770] bg-[#fbf3dc] text-xs font-bold text-[#33261a] shadow-lg transition active:translate-y-0.5 focus-visible:outline-3 focus-visible:outline-[#ffd36b] sm:max-w-24">
      <Icon className="size-6 text-[#2c4f2c]" />
      {label}
      {sub && <span className="text-[10px] leading-none font-semibold text-[#7a6446]">{sub}</span>}
    </button>
  );
}

export function VillageScreen() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const snap = useReinos((s) => s.snap);
  const panel = useReinos((s) => s.panel);
  const selected = useReinos((s) => s.selected);
  const placing = useReinos((s) => s.placing);
  const unreadChat = useReinos((s) => s.unreadChat);
  const open = useReinos((s) => s.open);
  const [searching, setSearching] = useState(false);
  const now = useNow();
  const [close] = useState(() => () => useReinos.getState().open(null));

  useEffect(() => (canvas.current ? mountVillage(canvas.current) : undefined), []);
  if (!snap) return null;

  const { state, wallet, caps } = snap;
  const player = reinosPlayerLevel(snap.xp);
  const huts = state.buildings.filter((b) => b.type === 'hut' && b.level > 0).length;
  const camp = state.buildings.filter((b) => b.type === 'camp').reduce((n, b) => n + reinosCampSpace(b.level), 0);
  const working = state.buildings.filter((b) => b.endsAt && b.endsAt > now).length;
  const attack = async () => {
    if (reinosArmySpace(state.army) === 0 && Object.keys(state.heroes).length === 0) {
      toast('Seu acampamento está vazio. Treine guerreiros primeiro.');
      open('army');
      return;
    }
    setSearching(true);
    sfx('tap');
    await findRival();
    setSearching(false);
  };
  const ActivePanel = panel ? PANELS[panel] : null;
  const moonUnlocked = caps.moon > 0;
  return (
    <>
      <canvas ref={canvas} aria-label="Sua vila. Use o menu Construir e os painéis para gerenciar." role="img" className="absolute inset-0 size-full touch-none" />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-2 pt-[max(.5rem,env(safe-area-inset-top))]">
        <div className="flex flex-col items-start gap-2">
          <button type="button" onClick={() => open('profile')} aria-label={`Perfil de ${snap.name}`} className="pointer-events-auto flex items-center gap-2 rounded-[20px_6px_20px_6px] bg-[#1b2f1f]/85 py-1 pr-3 pl-1 text-left text-white shadow-lg">
            <span className="grid size-10 place-items-center rounded-[15px_5px_15px_5px] bg-[#e8a013] text-lg font-black text-[#33261a]">{player.level}</span>
            <span className="w-24 sm:w-32">
              <b className="block truncate text-sm leading-tight">{snap.name}</b>
              <Meter value={player.into} max={player.need} color="#6fb8ff" />
              <span className="mt-0.5 flex items-center gap-1 text-[11px] leading-none">
                <Trophy aria-hidden className="size-3 text-[#ffd36b]" /> {snap.trophies} · {reinosLeague(snap.trophies).name}
              </span>
            </span>
          </button>
          <div className="flex flex-wrap gap-1.5 text-xs font-bold text-white">
            <span className="rounded-full bg-[#1b2f1f]/85 px-2.5 py-1" title="Joões-de-barro livres">
              <Hammer aria-hidden className="mr-1 inline size-3.5" />
              {huts - working}/{huts} livres
            </span>
            {snap.shieldUntil && snap.shieldUntil > now && <span className="rounded-full bg-[#2f6fb0]/90 px-2.5 py-1">🛡️ {duration(snap.shieldUntil - now)}</span>}
          </div>
          <Round label="Manual: como jogar" icon={BookOpen} onClick={() => open('manual')} tone="bg-[#e8a013] text-[#33261a]" />
          <Round label="Missões" icon={Target} badge={claimable(snap)} onClick={() => open('goals')} />
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Capsule id="amber" value={wallet.amber} cap={caps.amber} />
          <Capsule id="sap" value={wallet.sap} cap={caps.sap} />
          {moonUnlocked && <Capsule id="moon" value={wallet.moon} cap={caps.moon} />}
          <Capsule id="crystals" value={wallet.crystals} />
          <Round label="Avisos" icon={Bell} badge={snap.unread} onClick={() => open('notices')} />
          <Round label="Conversa" icon={MessageCircle} badge={unreadChat} onClick={() => open('chat')} />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 space-y-2 p-2 pb-[max(.6rem,env(safe-area-inset-bottom))]">
        {snap.lockedUntil && snap.lockedUntil > now && (
          <p role="status" className="mx-auto w-fit rounded-full bg-[#d8432b] px-4 py-1.5 text-sm font-bold text-white">
            Sua vila está sendo invadida! {duration(snap.lockedUntil - now)}
          </p>
        )}
        {placing ? <PlacingBar /> : selected !== null ? <SelectionBar key={selected} /> : null}
        {!placing && (
          <div className="mx-auto flex max-w-xl items-end justify-center gap-1.5">
            <DockButton label="Construir" icon={Hammer} onClick={() => open('build')} />
            <DockButton label="Exército" icon={Users} sub={`${reinosArmySpace(state.army)}/${camp} vagas`} onClick={() => open('army')} />
            <button type="button" disabled={searching} onClick={() => void attack()} className="font-display pointer-events-auto flex h-20 min-w-22 flex-1 flex-col items-center justify-center rounded-[28px_8px_28px_8px] border-b-4 border-[#7f3117] bg-[#c4572f] text-lg font-bold text-white shadow-lg transition active:translate-y-0.5 focus-visible:outline-3 focus-visible:outline-[#ffd36b] disabled:opacity-70 sm:max-w-32">
              <Swords className="size-7" />
              {searching ? 'Farejando…' : 'Invadir'}
            </button>
            <DockButton label="Clã" icon={Medal} onClick={() => open('clan')} />
            <DockButton label="Mais" icon={Menu} onClick={() => open('more')} />
          </div>
        )}
      </div>

      {!state.tutorialDone && !panel && !placing && selected === null && <Tutorial snap={snap} />}
      {ActivePanel && <ActivePanel onClose={close} />}
    </>
  );
}
