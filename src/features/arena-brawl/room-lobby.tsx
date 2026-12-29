'use client';

import {
  ArrowLeftRight,
  Bot,
  ChevronLeft,
  Copy,
  Crown,
  Loader2,
  MapPin,
  Play,
  Plus,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  BRAWL_HERO_IDS,
  BRAWL_HEROES,
  BRAWL_MAPS,
  brawlMapsFor,
  type BrawlHeroId,
  type BrawlMode,
  type BrawlRoomState,
  type BrawlSlot,
} from '@/contracts';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { HERO_META, HeroAvatar } from './arena-brawl-art';
import type { ArenaBrawlActions } from './connection';

const MODE_TABS: { id: BrawlMode; label: string }[] = [
  { id: 'solo_showdown', label: 'Solo' },
  { id: 'knockout', label: 'Nocaute' },
  { id: 'brawl_ball', label: 'Fute-Brawl' },
];

const SOLO_SLOTS = [2, 3, 4, 5, 6] as const;

function useAutoStartCountdown(
  autoStartAt: number | null,
  serverTime: number,
  roomVersion: number,
): { secondsLeft: number | null; progress: number } {
  const [state, setState] = useState<{
    secondsLeft: number | null;
    progress: number;
  }>(() => ({
    secondsLeft:
      autoStartAt !== null
        ? Math.max(0, Math.ceil((autoStartAt - serverTime) / 1000))
        : null,
    progress: 1,
  }));

  useEffect(() => {
    if (autoStartAt === null) {
      return;
    }
    const offset = serverTime - Date.now();
    const totalMs = Math.max(1000, autoStartAt - serverTime);
    const tick = () => {
      const remainingMs = Math.max(0, autoStartAt - (Date.now() + offset));
      setState({
        secondsLeft: Math.ceil(remainingMs / 1000),
        progress: Math.max(0, Math.min(1, remainingMs / totalMs)),
      });
    };
    const id = setInterval(tick, 250);
    // Primeira leitura no próximo macrotask para evitar setState síncrono no effect.
    const startId = setTimeout(tick, 0);
    return () => {
      clearInterval(id);
      clearTimeout(startId);
    };
  }, [autoStartAt, serverTime, roomVersion]);

  if (autoStartAt === null) {
    return { secondsLeft: null, progress: 0 };
  }
  return state;
}

interface SlotCardProps {
  slot: BrawlSlot;
  mySlot: number;
  hostId: string;
  canManageBots: boolean;
  onToggleBot: (slotIndex: number, enabled: boolean) => void;
}

function SlotCard({
  slot,
  mySlot,
  hostId,
  canManageBots,
  onToggleBot,
}: SlotCardProps) {
  const player = slot.player;
  const isMe = slot.slotIndex === mySlot;

  if (!player) {
    return (
      <li className="flex min-h-16 items-center justify-between gap-2 rounded-2xl border border-dashed border-white/15 bg-black/20 px-3 py-2 [@media(max-height:540px)]:min-h-13 [@media(max-height:540px)]:px-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/5 text-xs font-bold text-violet-300/70 ring-1 ring-white/10"
          >
            {slot.slotIndex + 1}
          </span>
          <span className="truncate text-xs font-medium text-violet-200/70 sm:text-sm">
            Vaga aberta
          </span>
        </div>
        {canManageBots && (
          <button
            type="button"
            onClick={() => onToggleBot(slot.slotIndex, true)}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <Plus aria-hidden className="size-3" />
            CPU
          </button>
        )}
      </li>
    );
  }

  const hero = BRAWL_HEROES[player.heroId];
  const isHostSlot = player.userId === hostId;

  return (
    <li
      className={cn(
        'flex min-h-16 items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 transition [@media(max-height:540px)]:min-h-13',
        isMe
          ? 'border-amber-300/80 bg-amber-300/12 shadow-[0_0_20px_-8px_rgb(251_191_36/0.6)] ring-1 ring-amber-300/50'
          : player.isBot
            ? 'border-white/10 bg-white/5'
            : 'border-white/15 bg-white/8',
        !player.connected && !player.isBot && 'opacity-75',
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="relative shrink-0">
          <HeroAvatar
            heroId={player.heroId}
            className={cn(
              'size-10 rounded-xl ring-2 [@media(max-height:540px)]:size-9',
              isMe ? 'ring-amber-300' : 'ring-black/50',
            )}
          />
          {isHostSlot && (
            <span
              title="Anfitrião"
              className="absolute -top-1.5 -right-1.5 grid size-4.5 place-items-center rounded-full bg-amber-400 text-amber-950 shadow ring-1 ring-black/40"
            >
              <Crown aria-hidden className="size-3 fill-current" />
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-col leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-bold text-white sm:text-sm">
              {isMe ? 'Você' : player.name}
            </span>
            {player.isBot && (
              <span className="shrink-0 rounded-full bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 ring-1 ring-sky-400/35">
                CPU: ON
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
            <span className="truncate text-violet-200/85">{hero.name}</span>
            {!player.isBot &&
              (player.connected ? (
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-300">
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full bg-emerald-400"
                  />
                  Pronto
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-amber-300">
                  <WifiOff aria-hidden className="size-3" />
                  Reconectando…
                </span>
              ))}
          </div>
        </div>
      </div>

      {player.isBot && canManageBots && (
        <button
          type="button"
          onClick={() => onToggleBot(slot.slotIndex, false)}
          aria-label={`Remover CPU da vaga ${slot.slotIndex + 1}`}
          className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/25"
        >
          <Bot aria-hidden className="size-3" />
          OFF
        </button>
      )}
    </li>
  );
}

export function RoomLobby({
  room,
  mySlot,
  actions,
}: {
  room: BrawlRoomState;
  mySlot: number;
  actions: ArenaBrawlActions;
}) {
  const [starting, setStarting] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const me = room.slots[mySlot]?.player ?? null;
  const myTeam = room.slots[mySlot]?.team ?? 0;
  const isPrivate = room.visibility === 'private';
  const isPublic = room.visibility === 'public';
  const isHost = me !== null && me.userId === room.hostId;
  const canEdit = isHost && isPrivate;
  const isSolo = room.mode === 'solo_showdown';
  const maps = brawlMapsFor(room.mode);

  const countdown = useAutoStartCountdown(
    isPublic ? room.autoStartAt : null,
    room.serverTime,
    room.version,
  );

  async function handleShare() {
    const url = `${window.location.origin}/arena-brawl/${room.code}`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Arena Brawl',
          text: `Bora jogar Arena Brawl! Sala ${room.code}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copiado!');
      }
    } catch {
      // Usuário fechou o menu de compartilhamento.
    }
  }

  async function handleLeave() {
    setLeaving(true);
    await actions.leave();
    setLeaving(false);
  }

  async function handleStart() {
    setStarting(true);
    await actions.startMatch();
    setStarting(false);
  }

  function handleModeChange(nextMode: BrawlMode) {
    if (!canEdit || nextMode === room.mode) return;
    const nextTeamSize =
      nextMode === 'solo_showdown' ? 1 : room.teamSize === 1 ? 2 : room.teamSize;
    void actions.updateSettings({ mode: nextMode, teamSize: nextTeamSize });
  }

  function handleSelectHero(heroId: BrawlHeroId) {
    void actions.selectHero(heroId);
  }

  const teamA = room.slots.filter((s) => s.team === 0);
  const teamB = room.slots.filter((s) => s.team === 1);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-3 px-3 pt-[calc(0.6rem+env(safe-area-inset-top))] pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:gap-4 sm:px-5 md:max-w-4xl landscape:max-w-5xl [@media(max-height:540px)]:gap-2 [@media(max-height:540px)]:pt-[calc(0.4rem+env(safe-area-inset-top))] [@media(max-height:540px)]:pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
      {/* Cabeçalho */}
      <header className="glass flex items-center justify-between gap-2 rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Sair da sala"
            disabled={leaving}
            onClick={() => void handleLeave()}
            className="size-10 shrink-0 rounded-full border border-white/15 bg-white/5 text-white hover:bg-white/15 [@media(max-height:540px)]:size-9"
          >
            {leaving ? (
              <Loader2 aria-hidden className="size-4 animate-spin" />
            ) : (
              <ChevronLeft aria-hidden className="size-5" />
            )}
          </Button>
          <div className="min-w-0 leading-tight">
            <h1 className="font-display text-marquee truncate text-xl font-bold sm:text-2xl [@media(max-height:540px)]:text-lg">
              Arena Brawl
            </h1>
            <p className="text-muted-foreground truncate text-xs font-medium">
              {isPrivate ? 'Sala Privada' : 'Fila Pública'} ·{' '}
              <span className="font-mono font-bold tracking-wider text-amber-200">
                {room.code}
              </span>
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleShare()}
          className="h-9 shrink-0 gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20"
        >
          <Copy aria-hidden className="size-3.5" />
          <span className="hidden sm:inline">Copiar Código</span>
          <span className="sm:hidden">Copiar</span>
        </Button>
      </header>

      {/* Contagem regressiva da fila pública */}
      {isPublic && countdown.secondsLeft !== null && (
        <div
          role="status"
          aria-live="polite"
          className="glass flex flex-col gap-2 rounded-2xl border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-100 sm:text-sm">
            <span>
              Completando com CPU e iniciando em{' '}
              <span className="font-mono text-amber-300">
                {countdown.secondsLeft}s
              </span>
              ...
            </span>
            <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-emerald-300" />
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/30">
            <div
              className="h-full rounded-full bg-linear-to-r from-amber-300 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.round(countdown.progress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Conteúdo principal: 1 coluna no portrait, 2 colunas em desktop / landscape */}
      <div className="grid flex-1 grid-cols-1 content-start gap-3 md:grid-cols-[0.95fr_1.05fr] landscape:grid-cols-[0.95fr_1.05fr] [@media(max-height:540px)]:gap-2.5">
        {/* Esquerda: Modos, formato, mapa e herói */}
        <section
          aria-label="Configurações e herói"
          className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4 [@media(max-height:540px)]:gap-2 [@media(max-height:540px)]:p-2.5"
        >
          {/* Abas de modo */}
          <div className="flex flex-col gap-2">
            <div
              className="grid grid-cols-3 gap-1 rounded-xl bg-black/30 p-1 ring-1 ring-white/10"
              role="group"
              aria-label="Modo de jogo"
            >
              {MODE_TABS.map((tab) => {
                const active = room.mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={!canEdit}
                    aria-pressed={active}
                    onClick={() => handleModeChange(tab.id)}
                    className={cn(
                      'min-h-9 rounded-lg px-2 text-xs font-bold transition disabled:cursor-default sm:text-sm [@media(max-height:540px)]:min-h-8',
                      active
                        ? 'bg-primary text-primary-foreground shadow-[0_2px_0_var(--primary-shadow)]'
                        : 'text-violet-200 enabled:hover:bg-white/10 enabled:hover:text-white disabled:opacity-60',
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Formato + Mapa */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {isSolo ? (
                <div
                  className="flex items-center gap-1 rounded-full bg-black/25 p-1 ring-1 ring-white/10"
                  role="group"
                  aria-label="Quantidade de vagas"
                >
                  <span className="px-1.5 text-[11px] font-semibold text-violet-200">
                    Vagas
                  </span>
                  {SOLO_SLOTS.map((count) => {
                    const active = room.slots.length === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={!canEdit}
                        aria-pressed={active}
                        onClick={() =>
                          void actions.updateSettings({ maxPlayers: count })
                        }
                        className={cn(
                          'min-w-6.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold transition disabled:cursor-default',
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'text-violet-200 enabled:hover:bg-white/10',
                        )}
                      >
                        {count}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div
                  className="flex items-center gap-1 rounded-full bg-black/25 p-1 ring-1 ring-white/10"
                  role="group"
                  aria-label="Tamanho dos times"
                >
                  {([2, 3] as const).map((size) => {
                    const active = room.teamSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!canEdit}
                        aria-pressed={active}
                        onClick={() =>
                          void actions.updateSettings({ teamSize: size })
                        }
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-bold transition disabled:cursor-default',
                          active
                            ? 'bg-primary text-primary-foreground'
                            : 'text-violet-200 enabled:hover:bg-white/10',
                        )}
                      >
                        {size}x{size}
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                className="flex flex-wrap items-center gap-1"
                role="group"
                aria-label="Mapa"
              >
                {maps.map((mapId) => {
                  const active = room.mapId === mapId;
                  return (
                    <button
                      key={mapId}
                      type="button"
                      disabled={!canEdit}
                      aria-pressed={active}
                      onClick={() => void actions.updateSettings({ mapId })}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition disabled:cursor-default',
                        active
                          ? 'bg-amber-300/20 text-amber-200 ring-1 ring-amber-300/60'
                          : 'bg-white/5 text-violet-200 ring-1 ring-white/10 enabled:hover:bg-white/10',
                      )}
                    >
                      <MapPin aria-hidden className="size-3" />
                      {BRAWL_MAPS[mapId].name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Escolha seu Herói */}
          <div className="flex flex-col gap-1.5">
            <h2 className="font-display text-sm font-bold text-white sm:text-base">
              Escolha seu Herói
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {BRAWL_HERO_IDS.map((heroId) => {
                const hero = BRAWL_HEROES[heroId];
                const meta = HERO_META[heroId];
                const selected = me?.heroId === heroId;
                return (
                  <button
                    key={heroId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectHero(heroId)}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-2xl border p-1.5 text-center transition outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
                      selected
                        ? 'border-amber-300 bg-amber-300/15 shadow-[0_0_20px_-6px_rgb(251_191_36/0.75)] ring-2 ring-amber-300'
                        : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10',
                    )}
                  >
                    <HeroAvatar
                      heroId={heroId}
                      className={cn(
                        'w-full max-w-18 rounded-xl ring-2',
                        selected ? 'ring-amber-300' : 'ring-black/40',
                      )}
                    />
                    <span className="font-display max-w-full truncate text-[11px] font-bold text-white sm:text-xs">
                      {hero.name}
                    </span>
                    <span
                      className={cn(
                        'hidden rounded-full px-1.5 py-0.5 text-[9px] font-bold sm:inline-block [@media(max-height:540px)]:hidden',
                        meta.badgeClass,
                      )}
                    >
                      {hero.role}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Direita: Vagas / Times */}
        <section
          aria-label="Jogadores na sala"
          className="glass flex flex-col gap-3 rounded-2xl p-3 sm:p-4 [@media(max-height:540px)]:gap-2 [@media(max-height:540px)]:p-2.5"
        >
          {isSolo ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-white sm:text-base">
                  Jogadores ({room.slots.filter((s) => s.player).length}/
                  {room.slots.length})
                </h2>
                <span className="text-muted-foreground text-xs">
                  Combate Solo
                </span>
              </div>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {room.slots.map((slot) => (
                  <SlotCard
                    key={slot.slotIndex}
                    slot={slot}
                    mySlot={mySlot}
                    hostId={room.hostId}
                    canManageBots={canEdit}
                    onToggleBot={(idx, enabled) =>
                      void actions.toggleBot(idx, enabled)
                    }
                  />
                ))}
              </ul>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <h2 className="font-display flex items-center justify-between gap-1 text-xs font-bold text-sky-300 uppercase sm:text-sm">
                  <span>
                    Time A{' '}
                    <span className="font-sans text-[10px] font-semibold text-sky-200/80 normal-case">
                      ({myTeam === 0 ? 'Aliados' : 'Rivais'})
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-sky-200">
                    {teamA.filter((s) => s.player).length}/{teamA.length}
                  </span>
                </h2>
                <ul className="flex flex-col gap-2">
                  {teamA.map((slot) => (
                    <SlotCard
                      key={slot.slotIndex}
                      slot={slot}
                      mySlot={mySlot}
                      hostId={room.hostId}
                      canManageBots={canEdit}
                      onToggleBot={(idx, enabled) =>
                        void actions.toggleBot(idx, enabled)
                      }
                    />
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <h2 className="font-display flex items-center justify-between gap-1 text-xs font-bold text-rose-300 uppercase sm:text-sm">
                  <span>
                    Time B{' '}
                    <span className="font-sans text-[10px] font-semibold text-rose-200/80 normal-case">
                      ({myTeam === 1 ? 'Aliados' : 'Rivais'})
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-rose-200">
                    {teamB.filter((s) => s.player).length}/{teamB.length}
                  </span>
                </h2>
                <ul className="flex flex-col gap-2">
                  {teamB.map((slot) => (
                    <SlotCard
                      key={slot.slotIndex}
                      slot={slot}
                      mySlot={mySlot}
                      hostId={room.hostId}
                      canManageBots={canEdit}
                      onToggleBot={(idx, enabled) =>
                        void actions.toggleBot(idx, enabled)
                      }
                    />
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Ações de equipe privada */}
          {isPrivate && !isSolo && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleShare()}
                className="h-10 gap-1.5 rounded-xl border border-white/15 bg-white/8 text-xs font-bold text-white hover:bg-white/15"
              >
                <UserPlus aria-hidden className="size-4" />
                + Convidar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void actions.switchTeam(myTeam === 0 ? 1 : 0)}
                className="h-10 gap-1.5 rounded-xl border border-white/15 bg-white/8 text-xs font-bold text-white hover:bg-white/15"
              >
                <ArrowLeftRight aria-hidden className="size-4" />
                Mudar de Time
              </Button>
            </div>
          )}
        </section>
      </div>

      {/* Rodapé / Botão Iniciar */}
      <footer className="mt-auto">
        {isPrivate ? (
          isHost ? (
            <Button
              size="lg"
              disabled={!room.canStart || starting}
              onClick={() => void handleStart()}
              className="bg-primary text-primary-foreground h-13 w-full gap-2 rounded-2xl text-base font-bold shadow-[0_4px_0_var(--primary-shadow)] [@media(max-height:540px)]:h-11"
            >
              {starting ? (
                <Loader2 aria-hidden className="size-5 animate-spin" />
              ) : (
                <Play aria-hidden className="size-5 fill-current" />
              )}
              {starting ? 'Iniciando…' : 'Iniciar Partida'}
            </Button>
          ) : (
            <div className="glass flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold text-violet-200">
              <Loader2 aria-hidden className="size-4 animate-spin text-amber-300" />
              Aguardando o anfitrião iniciar…
            </div>
          )
        ) : (
          <div className="glass flex h-11 items-center justify-center rounded-2xl px-4 text-xs font-medium text-violet-200 sm:text-sm">
            A partida pública inicia automaticamente ao completar a sala ou ao
            zerar o cronômetro.
          </div>
        )}
      </footer>
    </main>
  );
}
