'use client';

import {
  ChevronLeft,
  Gamepad2,
  Loader2,
  Plus,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import {
  BRAWL_CODE_LENGTH,
  BRAWL_HERO_IDS,
  BRAWL_HEROES,
  BRAWL_SOLO_DEFAULT_SLOTS,
  brawlCodeSchema,
  type BrawlHeroConfig,
  type BrawlHeroId,
  type BrawlMode,
  type BrawlTeamSize,
} from '@/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProfilePill } from '@/features/profile/profile-pill';
import { cn } from '@/lib/utils';
import { HERO_META, HeroAvatar } from './arena-brawl-art';
import { createArenaRoom, joinArenaByCode, joinPublicArena } from './connection';
import { readSavedHero, useArenaBrawlStore } from './store';

const MODE_OPTIONS: {
  id: BrawlMode;
  label: string;
  shortLabel: string;
  description: string;
  Icon: typeof Swords;
}[] = [
  {
    id: 'solo_showdown',
    label: 'Combate Solo',
    shortLabel: 'Solo',
    description: 'Cada um por si na nuvem tóxica. Pegue cubos e sobreviva.',
    Icon: Trophy,
  },
  {
    id: 'knockout',
    label: 'Nocaute',
    shortLabel: 'Nocaute',
    description: 'Melhor de 3 rodadas em equipe. Sem renascer até acabar o round.',
    Icon: Swords,
  },
  {
    id: 'brawl_ball',
    label: 'Fute-Brawl',
    shortLabel: 'Fute-Brawl',
    description: 'Faça 2 gols ou vença no placar antes do apito final.',
    Icon: Users,
  },
];

const SOLO_SLOTS = [2, 3, 4, 5, 6] as const;
const MAX_HP = Math.max(...BRAWL_HERO_IDS.map((id) => BRAWL_HEROES[id].hp));
const MAX_SPEED = Math.max(...BRAWL_HERO_IDS.map((id) => BRAWL_HEROES[id].speed));

function attackSummary(hero: BrawlHeroConfig): string {
  const a = hero.attack;
  switch (a.type) {
    case 'cone':
      return `${a.damage} de dano em cone curto (alcance ${a.range})`;
    case 'spread':
      return `${a.pellets}x ${a.damage} de dano em leque (alcance ${a.range})`;
    case 'bounce':
      return `${a.damage} de dano + ricochete (${Math.round(a.bounceDamage * 100)}%)`;
    case 'wave':
      return `${a.damage} de dano em onda que atravessa alvos`;
  }
}

function superSummary(hero: BrawlHeroConfig): string {
  const s = hero.super;
  switch (s.type) {
    case 'leap':
      return `Salta até ${s.range} blocos, causa ${s.damage} e quebra paredes`;
    case 'blast':
      return `${s.pellets}x ${s.damage} de dano, empurra e destrói cobertura`;
    case 'turret':
      return `Posiciona torreta com ${s.hp} HP (${s.damage} por tiro)`;
    case 'heal':
      return `Cura ${s.amount} HP em você e aliados por perto`;
  }
}

export function ArenaBrawlHome() {
  const router = useRouter();
  const selectedHero = useArenaBrawlStore((s) => s.selectedHero);
  const setSelectedHero = useArenaBrawlStore((s) => s.setSelectedHero);

  const [mode, setMode] = useState<BrawlMode>('solo_showdown');
  const [teamFormat, setTeamFormat] = useState<2 | 3>(2);
  const [maxPlayers, setMaxPlayers] = useState<number>(BRAWL_SOLO_DEFAULT_SLOTS);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'public' | 'private' | 'join' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = readSavedHero();
    if (saved !== useArenaBrawlStore.getState().selectedHero) {
      useArenaBrawlStore.getState().setSelectedHero(saved);
    }
  }, []);

  const teamSize: BrawlTeamSize = mode === 'solo_showdown' ? 1 : teamFormat;
  const hero = BRAWL_HEROES[selectedHero];
  const heroMeta = HERO_META[selectedHero];
  const activeMode = MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];

  function handleSelectHero(heroId: BrawlHeroId) {
    setSelectedHero(heroId);
    setError(null);
  }

  async function handlePublicPlay() {
    setBusy('public');
    setError(null);
    const res = await joinPublicArena(mode, teamSize, selectedHero);
    if (res.ok) {
      router.push(`/arena-brawl/${res.data.room.code}`);
    } else {
      setError(res.error.message);
      setBusy(null);
    }
  }

  async function handleCreatePrivate() {
    setBusy('private');
    setError(null);
    const res = await createArenaRoom({
      mode,
      teamSize,
      visibility: 'private',
      heroId: selectedHero,
      maxPlayers: mode === 'solo_showdown' ? maxPlayers : undefined,
    });
    if (res.ok) {
      router.push(`/arena-brawl/${res.data.room.code}`);
    } else {
      setError(res.error.message);
      setBusy(null);
    }
  }

  async function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    const parsed = brawlCodeSchema.safeParse(code);
    if (!parsed.success) {
      setError(`O código tem ${BRAWL_CODE_LENGTH} letras e números.`);
      return;
    }
    setBusy('join');
    setError(null);
    const res = await joinArenaByCode(parsed.data, selectedHero);
    if (res.ok) {
      router.push(`/arena-brawl/${res.data.room.code}`);
    } else {
      setError(res.error.message);
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-[calc(0.9rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:gap-5 md:max-w-4xl landscape:max-w-5xl [@media(max-height:520px)]:gap-3 [@media(max-height:520px)]:pt-[calc(0.5rem+env(safe-area-inset-top))]">
      <div className="flex flex-col gap-2">
        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-1 self-start text-sm font-medium text-violet-200 transition-colors hover:text-white [@media(max-height:520px)]:min-h-7"
        >
          <ChevronLeft aria-hidden className="size-4" />
          Jogos
        </Link>
        <header className="flex items-center justify-between gap-3">
          <h1 className="font-display text-marquee text-3xl font-bold tracking-tight sm:text-4xl [@media(max-height:520px)]:text-2xl">
            Arena Brawl
          </h1>
          <ProfilePill />
        </header>
      </div>

      {/* Grid principal: 1 coluna no portrait, 2 colunas em desktop / celular na horizontal */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.1fr_0.9fr] landscape:grid-cols-[1.1fr_0.9fr] [@media(max-height:520px)]:gap-3">
        {/* Coluna 1: Modos e Heróis */}
        <section
          aria-label="Modo e herói"
          className="glass flex flex-col gap-4 p-4 sm:p-5 [@media(max-height:520px)]:gap-3 [@media(max-height:520px)]:p-3"
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                Modo de jogo
              </h2>
              {mode === 'solo_showdown' ? (
                <div
                  className="flex items-center gap-1 rounded-full bg-black/25 p-1 ring-1 ring-white/10"
                  role="group"
                  aria-label="Quantidade de jogadores no Solo"
                >
                  <span className="px-1.5 text-[11px] font-semibold text-violet-200">
                    Vagas
                  </span>
                  {SOLO_SLOTS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setMaxPlayers(count)}
                      aria-pressed={maxPlayers === count}
                      className={cn(
                        'min-w-7 rounded-full px-1.5 py-0.5 text-xs font-bold transition',
                        maxPlayers === count
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-violet-200 hover:bg-white/10 hover:text-white',
                      )}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  className="flex items-center gap-1 rounded-full bg-black/25 p-1 ring-1 ring-white/10"
                  role="group"
                  aria-label="Tamanho da equipe"
                >
                  {([2, 3] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setTeamFormat(size)}
                      aria-pressed={teamFormat === size}
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs font-bold transition',
                        teamFormat === size
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-violet-200 hover:bg-white/10 hover:text-white',
                      )}
                    >
                      {size}x{size}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-black/25 p-1 ring-1 ring-white/10">
              {MODE_OPTIONS.map((opt) => {
                const selected = mode === opt.id;
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setMode(opt.id);
                      setError(null);
                    }}
                    className={cn(
                      'flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition sm:text-sm',
                      selected
                        ? 'bg-primary text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)]'
                        : 'text-violet-200 hover:bg-white/10 hover:text-white',
                    )}
                  >
                    <Icon aria-hidden className="hidden size-3.5 sm:block" />
                    <span className="sm:hidden">{opt.shortLabel}</span>
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-muted-foreground text-xs leading-relaxed">
              {activeMode.description}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="font-display text-base font-bold text-white sm:text-lg">
              Escolha seu Herói
            </h2>
            <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
              {BRAWL_HERO_IDS.map((heroId) => {
                const item = BRAWL_HEROES[heroId];
                const meta = HERO_META[heroId];
                const selected = selectedHero === heroId;
                return (
                  <button
                    key={heroId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectHero(heroId)}
                    className={cn(
                      'group relative flex flex-col items-center gap-1.5 rounded-2xl border p-1.5 text-center transition outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:p-2',
                      selected
                        ? 'border-amber-300 bg-amber-300/15 shadow-[0_0_24px_-6px_rgb(251_191_36/0.75)] ring-2 ring-amber-300'
                        : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10',
                    )}
                  >
                    <HeroAvatar
                      heroId={heroId}
                      className={cn(
                        'w-full rounded-xl ring-2 transition-transform group-hover:scale-[1.03]',
                        selected ? 'ring-amber-300' : 'ring-black/40',
                      )}
                    />
                    <span className="font-display max-w-full truncate text-xs font-bold text-white sm:text-sm">
                      {item.name}
                    </span>
                    <span
                      className={cn(
                        'hidden rounded-full px-1.5 py-0.5 text-[10px] font-semibold sm:inline-block',
                        meta.badgeClass,
                      )}
                    >
                      {item.role}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ficha do herói selecionado */}
          <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/25 p-3 sm:p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <HeroAvatar
                  heroId={selectedHero}
                  className="size-11 shrink-0 rounded-xl ring-2 ring-amber-300/70"
                />
                <div className="leading-tight">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-bold text-white">
                      {hero.name}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                        heroMeta.badgeClass,
                      )}
                    >
                      {hero.role}
                    </span>
                  </div>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {hero.description}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Shield aria-hidden className="size-3" /> HP
                  </span>
                  <span className="font-mono text-white">{hero.hp}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-linear-to-r from-emerald-500 to-lime-300 transition-all duration-300"
                    style={{ width: `${Math.round((hero.hp / MAX_HP) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-sky-300">
                    <Zap aria-hidden className="size-3" /> Velocidade
                  </span>
                  <span className="font-mono text-white">
                    {hero.speed.toFixed(1)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-linear-to-r from-sky-500 to-cyan-200 transition-all duration-300"
                    style={{
                      width: `${Math.round((hero.speed / MAX_SPEED) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-white/5 px-2.5 py-2 ring-1 ring-white/10">
                <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Ataque · {heroMeta.attackLabel}
                </p>
                <p className="mt-0.5 text-xs text-violet-100">
                  {attackSummary(hero)}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 px-2.5 py-2 ring-1 ring-white/10">
                <p className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                  <Sparkles aria-hidden className="size-3" />
                  Super · {heroMeta.superLabel}
                </p>
                <p className="mt-0.5 text-xs text-violet-100">
                  {superSummary(hero)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Coluna 2: Ações e Como Jogar */}
        <div className="flex flex-col gap-4 [@media(max-height:520px)]:gap-3">
          <section
            aria-label="Entrar em partida"
            className="glass flex flex-col gap-3.5 p-4 sm:p-5 [@media(max-height:520px)]:gap-2.5 [@media(max-height:520px)]:p-3"
          >
            <div>
              <h2 className="font-display text-marquee text-xl font-bold sm:text-2xl">
                Pronto para a batalha?
              </h2>
              <p className="text-muted-foreground text-xs sm:text-sm">
                Entre na fila rápida ou crie uma sala privada com amigos e CPU.
              </p>
            </div>

            <Button
              size="lg"
              disabled={busy !== null}
              onClick={() => void handlePublicPlay()}
              className="bg-primary text-primary-foreground h-12 w-full gap-2 rounded-xl text-base font-bold shadow-[0_4px_0_var(--primary-shadow)]"
            >
              {busy === 'public' ? (
                <Loader2 aria-hidden className="size-5 animate-spin" />
              ) : (
                <Swords aria-hidden className="size-5" />
              )}
              {busy === 'public' ? 'Procurando sala…' : 'Partida Pública'}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              disabled={busy !== null}
              onClick={() => void handleCreatePrivate()}
              className="h-11 w-full gap-2 rounded-xl border border-white/15 bg-white/10 text-sm font-bold text-white hover:bg-white/15"
            >
              {busy === 'private' ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <Plus aria-hidden className="size-4" />
              )}
              {busy === 'private' ? 'Criando sala…' : 'Criar Sala Privada'}
            </Button>

            <div
              aria-hidden
              className="flex items-center gap-3 text-[11px] font-semibold tracking-widest text-violet-200/60 uppercase"
            >
              <span className="h-px flex-1 bg-white/15" />
              ou
              <span className="h-px flex-1 bg-white/15" />
            </div>

            <form
              onSubmit={(e) => void handleJoinByCode(e)}
              className="flex flex-col gap-1.5"
              noValidate
            >
              <Label htmlFor="arena-brawl-code" className="text-xs font-semibold">
                Entrar com Código
              </Label>
              <div className="flex gap-2">
                <Input
                  id="arena-brawl-code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    if (error) setError(null);
                  }}
                  maxLength={BRAWL_CODE_LENGTH}
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="AB7K2"
                  aria-invalid={!!error}
                  aria-describedby={error ? 'arena-brawl-error' : undefined}
                  className="h-11 rounded-xl font-mono text-base tracking-[0.28em] uppercase"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={busy !== null}
                  className="h-11 rounded-xl px-5 font-bold"
                >
                  {busy === 'join' ? (
                    <Loader2 aria-hidden className="size-4 animate-spin" />
                  ) : (
                    'Entrar'
                  )}
                </Button>
              </div>
            </form>

            {error && (
              <p
                id="arena-brawl-error"
                role="alert"
                className="text-destructive rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold ring-1 ring-rose-400/30"
              >
                {error}
              </p>
            )}
          </section>

          <section
            aria-labelledby="arena-brawl-howto"
            className="glass flex flex-col gap-2.5 p-4 [@media(max-height:520px)]:p-3"
          >
            <h2
              id="arena-brawl-howto"
              className="font-display text-base font-bold text-white"
            >
              Como jogar
            </h2>
            <ul className="text-muted-foreground flex flex-col gap-2 text-xs leading-relaxed">
              <li className="flex items-start gap-2">
                <Gamepad2
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-amber-300"
                />
                <span>
                  <b className="text-white">Computador:</b>{' '}
                  <kbd className="rounded bg-white/10 px-1 font-mono text-[11px] text-white">
                    WASD
                  </kbd>{' '}
                  ou setas movem, <b className="text-white">Mouse</b> mira,{' '}
                  <b className="text-white">Clique</b> ataca e{' '}
                  <kbd className="rounded bg-white/10 px-1 font-mono text-[11px] text-white">
                    E
                  </kbd>{' '}
                  /{' '}
                  <kbd className="rounded bg-white/10 px-1 font-mono text-[11px] text-white">
                    Espaço
                  </kbd>{' '}
                  / <b className="text-white">Botão direito</b> ativa o Super.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Smartphone
                  aria-hidden
                  className="mt-0.5 size-4 shrink-0 text-sky-300"
                />
                <span>
                  <b className="text-white">Celular / PWA:</b>{' '}
                  <b className="text-white">Joystick esquerdo</b> move,{' '}
                  <b className="text-white">Joystick direito</b> mira e ataca e o{' '}
                  <b className="text-white">Botão SUPER</b> libera a habilidade.{' '}
                  <span className="text-amber-200">
                    Dica: gire o celular na horizontal para ter visão total da
                    arena!
                  </span>
                </span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
