'use client';

import { ChevronLeft, Loader2, Plus, Shield, Swords, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MARE_MAX_PLAYERS, mareCreateSchema, roomCodeSchema, type MareCreateInput, type MareWorldInfo } from '@/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useProfile } from '@/features/profile/profile-context';
import { ProfilePill } from '@/features/profile/profile-pill';
import { createMareWorld, useMareWorlds } from './connection';
import { MareArt } from './mare-art';

function Choice<T extends string | number | boolean>({ legend, name, value, options, onChange }: { legend: string; name: string; value: T; options: [T, string, string?][]; onChange(v: T): void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {options.map(([v, label, hint]) => (
          <label key={label} className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border border-white/15 px-2 py-1.5 text-center leading-tight has-checked:border-orange-300/80 has-checked:bg-orange-300/15 has-focus-visible:ring-2 has-focus-visible:ring-orange-200">
            <input type="radio" name={name} className="sr-only" checked={value === v} onChange={() => onChange(v)} />
            <span className="text-sm font-semibold">{label}</span>
            {hint && <span className="text-muted-foreground text-[11px]">{hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function WorldRow({ w }: { w: MareWorldInfo }) {
  const full = w.online >= MARE_MAX_PLAYERS;
  return (
    <li className="glass flex items-center gap-3 p-3 pl-4">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {w.name} {w.official && <span className="ml-1 rounded-full bg-orange-300/20 px-2 py-0.5 text-[11px] text-orange-200">Oficial</span>}
        </p>
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
          <span className="flex items-center gap-1">
            {w.pvp ? <Swords aria-hidden className="size-3" /> : <Shield aria-hidden className="size-3" />}
            {w.pvp ? 'PvP' : 'PvE'}
          </span>
          <span>coleta {w.rate}x</span>
          <span>{w.wipeAt ? `recomeça em ${new Date(w.wipeAt).toLocaleDateString('pt-BR')}` : 'mundo permanente'}</span>
          {w.owner && <span className="truncate">de {w.owner}</span>}
        </p>
      </div>
      <span className="flex items-center gap-1 text-sm tabular-nums">
        <Users aria-hidden className="size-4" />
        {w.online}/{MARE_MAX_PLAYERS}
      </span>
      {full ? (
        <span className="px-3 text-sm font-semibold">Cheia</span>
      ) : (
        <Button asChild className="h-11 rounded-xl px-4">
          <Link href={`/mare/${w.code}`} aria-label={`Entrar em ${w.name}`}>
            Entrar
          </Link>
        </Button>
      )}
    </li>
  );
}

/** Maré Brava lobby: pick an island, create one or join by code. */
export function MareHome() {
  const router = useRouter();
  const { isGuest } = useProfile().profile;
  const { worlds, error: listError } = useMareWorlds();
  const [form, setForm] = useState<MareCreateInput>({ name: '', pvp: true, rate: 2, wipeDays: 30, isPublic: true });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const set = (part: Partial<MareCreateInput>) => setForm((f) => ({ ...f, ...part }));

  async function create(e: FormEvent) {
    e.preventDefault();
    const parsed = mareCreateSchema.safeParse(form);
    if (!parsed.success) return setCreateError(parsed.error.issues[0].message);
    setCreating(true);
    setCreateError(null);
    const res = await createMareWorld(parsed.data);
    if (res.ok) return router.push(`/mare/${res.data.code}`);
    setCreateError(res.error.message);
    setCreating(false);
  }

  function join(e: FormEvent) {
    e.preventDefault();
    const parsed = roomCodeSchema.safeParse(code);
    if (!parsed.success) return setCodeError('O código tem 6 letras e números');
    router.push(`/mare/${parsed.data}`);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:max-w-2xl">
      <Link href="/" className="hidden min-h-11 items-center gap-1 self-start text-sm text-violet-200 hover:text-white md:flex">
        <ChevronLeft aria-hidden className="size-4" />
        Jogos
      </Link>
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-marquee text-3xl font-bold">Maré Brava</h1>
        <ProfilePill />
      </header>

      <section className="glass overflow-hidden p-0" aria-label="Sobre">
        <div className="h-40">
          <MareArt />
        </div>
        <div className="p-5">
          <h2 className="font-display text-marquee text-2xl font-bold">Sobreviva à ilha</h2>
          <p className="text-muted-foreground text-sm">O mar deixou você numa ilha esquecida. Colete, fabrique, levante uma base e dispute as ruínas com até {MARE_MAX_PLAYERS} pessoas. O mundo continua quando você sai.</p>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="mare-worlds">
        <h2 id="mare-worlds" className="font-display text-lg font-semibold">
          Ilhas abertas
        </h2>
        {listError && (
          <p role="alert" className="text-destructive text-sm">
            {listError}
          </p>
        )}
        {!worlds && !listError && (
          <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            Procurando ilhas…
          </p>
        )}
        {worlds?.length === 0 && <p className="text-muted-foreground text-sm">Nenhuma ilha pública agora. Crie a sua.</p>}
        <ul className="flex flex-col gap-2">
          {worlds?.map((w) => (
            <WorldRow key={w.code} w={w} />
          ))}
        </ul>
        <form onSubmit={join} className="glass flex flex-col gap-2 p-4" noValidate>
          <Label htmlFor="mare-code">Tenho um código</Label>
          <div className="flex gap-2">
            <Input id="mare-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} autoComplete="off" autoCapitalize="characters" placeholder="ABC123" aria-invalid={!!codeError} aria-describedby={codeError ? 'mare-code-error' : undefined} className="h-12 rounded-xl font-mono text-lg tracking-[0.3em] uppercase" />
            <Button type="submit" variant="secondary" className="h-12 rounded-xl px-5">
              Entrar
            </Button>
          </div>
          {codeError && (
            <p id="mare-code-error" role="alert" className="text-destructive text-sm">
              {codeError}
            </p>
          )}
        </form>
      </section>

      <section className="glass flex flex-col gap-4 p-5" aria-labelledby="mare-create">
        <h2 id="mare-create" className="font-display text-lg font-semibold">
          Criar servidor
        </h2>
        {isGuest ? (
          <p className="text-muted-foreground text-sm">Convidados podem jogar em qualquer ilha. Para ter um servidor próprio, crie uma conta.</p>
        ) : (
          <form onSubmit={(e) => void create(e)} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="mare-name">Nome da ilha</Label>
              <Input id="mare-name" value={form.name} onChange={(e) => set({ name: e.target.value })} maxLength={24} placeholder="Ilha da galera" className="h-12 rounded-xl" />
            </div>
            <Choice legend="Combate" name="mare-pvp" value={form.pvp} onChange={(pvp) => set({ pvp })} options={[[true, 'PvP', 'Todos contra todos'], [false, 'PvE', 'Só contra a ilha']]} />
            <Choice legend="Velocidade da coleta" name="mare-rate" value={form.rate} onChange={(rate) => set({ rate })} options={[[1, '1x', 'Raiz'], [2, '2x', 'Equilibrada'], [5, '5x', 'Rápida']]} />
            <Choice legend="Recomeçar o mundo" name="mare-wipe" value={form.wipeDays} onChange={(wipeDays) => set({ wipeDays })} options={[[0, 'Nunca'], [7, '7 dias'], [15, '15 dias'], [30, '30 dias']]} />
            <Choice legend="Quem pode entrar" name="mare-public" value={form.isPublic} onChange={(isPublic) => set({ isPublic })} options={[[true, 'Pública', 'Aparece na lista'], [false, 'Privada', 'Só com o código']]} />
            <Button type="submit" size="lg" className="h-12 gap-2 rounded-xl text-base" disabled={creating}>
              {creating ? <Loader2 aria-hidden className="animate-spin" /> : <Plus aria-hidden />}
              {creating ? 'Criando…' : 'Criar e entrar'}
            </Button>
            {createError && (
              <p role="alert" className="text-destructive text-sm">
                {createError}
              </p>
            )}
          </form>
        )}
      </section>

      <section className="glass flex flex-col gap-3 p-5" aria-labelledby="mare-howto">
        <h2 id="mare-howto" className="font-display text-lg font-semibold">
          Primeiros passos
        </h2>
        <ol className="text-muted-foreground flex list-decimal flex-col gap-1 pl-5 text-xs leading-relaxed">
          <li>Bata nas árvores e rochas com a pedra e colha sisal. Abra a mochila e fabrique machado e picareta.</li>
          <li>Faça um martelo de obra, levante fundação, paredes, teto e porta. Instale o armário para o território ser seu.</li>
          <li>Coma, beba dos lagos (água do mar faz mal), acenda uma fogueira à noite.</li>
          <li>Bancadas liberam armas e metal. Lúmen, achado nas ruínas, ensina receitas novas.</li>
          <li>Ao morrer, seus itens ficam no corpo. Uma esteira na base vira ponto de retorno.</li>
        </ol>
        <p className="text-muted-foreground text-xs">
          <b className="text-white">Celular:</b> melhor com a tela deitada. <b className="text-white">Computador:</b> mouse e teclado.
        </p>
      </section>
    </main>
  );
}
