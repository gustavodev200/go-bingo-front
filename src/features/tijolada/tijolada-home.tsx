'use client';

import { BookOpen, ChevronLeft, Loader2, Play, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { roomCodeSchema, TIJO_SEATS } from '@/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProfilePill } from '@/features/profile/profile-pill';
import { TijoladaArt } from './tijolada-art';
import { createTijoladaRoom, startQuickTijolada, usePublicTijoladaRooms } from './connection';
import { Manual } from './manual';
import { PublicRooms } from './public-rooms';

export function TijoladaHome() {
  const router = useRouter();
  const [busy, setBusy] = useState<'quick' | 'create' | null>(null);
  const [manual, setManual] = useState(false);
  const rooms = usePublicTijoladaRooms();
  const [isPublic, setIsPublic] = useState(true);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  function fail(message: string) {
    setError(message);
    setBusy(null);
  }

  /** Entra na partida com mais gente; sem nenhuma, abre uma cheia de CPU que os outros podem tomar o lugar. */
  async function quick() {
    setBusy('quick');
    setError(null);
    const open = rooms?.filter((r) => r.humans < TIJO_SEATS).sort((a, b) => Number(b.playing) - Number(a.playing) || b.humans - a.humans)[0];
    if (open) return router.push(`/tijolada/${open.code}`);
    const res = await startQuickTijolada();
    if (res.ok) router.push(`/tijolada/${res.data.state.code}`);
    else fail(res.error.message);
  }

  async function create() {
    setBusy('create');
    setError(null);
    const res = await createTijoladaRoom(isPublic);
    if (res.ok) router.push(`/tijolada/${res.data.state.code}`);
    else fail(res.error.message);
  }

  function join(e: FormEvent) {
    e.preventDefault();
    const parsed = roomCodeSchema.safeParse(code);
    if (!parsed.success) return setError('O código tem 6 letras e números');
    router.push(`/tijolada/${parsed.data}`);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:max-w-2xl">
      <Link href="/" className="hidden min-h-11 items-center gap-1 self-start text-sm text-violet-200 hover:text-white md:flex">
        <ChevronLeft aria-hidden className="size-4" />
        Jogos
      </Link>
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-marquee text-3xl font-bold">Tijolada</h1>
        <ProfilePill />
      </header>

      <section className="glass flex flex-col gap-4 overflow-hidden p-0" aria-label="Jogar">
        <div className="h-44 sm:h-64">
          <TijoladaArt />
        </div>
        <div className="flex flex-col gap-4 px-5 pb-5">
          <div>
            <h2 className="font-display text-marquee text-2xl font-bold">Tiroteio de blocos, em primeira pessoa</h2>
            <p className="text-muted-foreground text-sm">Compre armas, troque tiro com até 10 na arena e desmonte os rivais peça por peça.</p>
          </div>
          <Button size="lg" className="h-14 gap-2 rounded-xl bg-amber-400 text-lg font-black text-slate-950 hover:bg-amber-300" disabled={busy !== null} onClick={() => void quick()}>
            {busy === 'quick' ? <Loader2 aria-hidden className="animate-spin" /> : <Play aria-hidden className="fill-current" />}
            {busy === 'quick' ? 'Procurando partida…' : 'Jogar agora'}
          </Button>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Quem pode entrar</legend>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: true, label: 'Pública', hint: 'Aparece na lista' },
                { value: false, label: 'Privada', hint: 'Só com o código' },
              ].map((option) => (
                <label
                  key={option.label}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-white/15 px-3 py-2 has-checked:border-amber-300/70 has-checked:bg-amber-300/10"
                >
                  <input type="radio" name="tijolada-visibility" className="accent-amber-400" checked={isPublic === option.value} onChange={() => setIsPublic(option.value)} />
                  <span className="flex flex-col leading-tight">
                    <span className="text-sm font-semibold">{option.label}</span>
                    <span className="text-muted-foreground text-xs">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Button size="lg" className="h-12 gap-2 rounded-xl text-base" variant="secondary" disabled={busy !== null} onClick={() => void create()}>
            {busy === 'create' ? <Loader2 aria-hidden className="animate-spin" /> : <Plus aria-hidden />}
            {busy === 'create' ? 'Abrindo sala…' : 'Criar sala'}
          </Button>
          <div aria-hidden className="flex items-center gap-3 text-xs font-semibold tracking-widest text-violet-200/60 uppercase">
            <span className="h-px flex-1 bg-white/15" />
            ou
            <span className="h-px flex-1 bg-white/15" />
          </div>
          <form onSubmit={join} className="flex flex-col gap-2" noValidate>
            <Label htmlFor="tijolada-code">Código da sala</Label>
            <div className="flex gap-2">
              <Input
                id="tijolada-code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={6}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="ABC123"
                aria-invalid={!!error}
                aria-describedby={error ? 'tijolada-error' : undefined}
                className="h-12 rounded-xl font-mono text-lg tracking-[0.3em] uppercase"
              />
              <Button type="submit" variant="secondary" className="h-12 rounded-xl px-5">
                Entrar
              </Button>
            </div>
          </form>
          {error && (
            <p id="tijolada-error" role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="tijolada-public-title">
        <h2 id="tijolada-public-title" className="font-display flex items-center gap-2 text-lg font-semibold">
          <span aria-hidden className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2.5 rounded-full bg-amber-500" />
          </span>
          Salas públicas
        </h2>
        <PublicRooms rooms={rooms} />
      </section>

      <section className="glass flex flex-col gap-3 p-5" aria-labelledby="tijolada-howto-title">
        <h2 id="tijolada-howto-title" className="font-display text-lg font-semibold">
          Como jogar
        </h2>
        <ul className="text-muted-foreground flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
          <li>
            <b className="text-white">Computador:</b> WASD anda, mouse mira e atira, B abre a loja, R recarrega, C agacha.
          </li>
          <li>
            <b className="text-white">Celular:</b> esquerda anda, direita mira, botão vermelho atira. Melhor com o aparelho deitado.
          </li>
          <li>Caiu? Volta em instantes e compra arma nova com o dinheiro das eliminações.</li>
        </ul>
        <Button variant="secondary" className="h-11 gap-2 self-start rounded-xl" onClick={() => setManual(true)}>
          <BookOpen aria-hidden /> Manual completo
        </Button>
      </section>
      {manual && <Manual onClose={() => setManual(false)} />}
    </main>
  );
}
