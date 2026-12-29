'use client';

import type { ReactNode } from 'react';
import { TIJO_BUY_TIME, TIJO_GEAR, TIJO_MONEY, TIJO_OVERTIME, TIJO_PROTECT, TIJO_RESPAWN, TIJO_SHOP, TIJO_SMOKE_TIME, TIJO_WEAPONS } from '@/contracts';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { GunIcon } from './gun-icon';
import { money } from './hud-state';

const KEYS: [string, string][] = [
  ['W A S D', 'andar'],
  ['Mouse', 'mirar; botão esquerdo atira'],
  ['Botão direito', 'luneta (armas que têm)'],
  ['Espaço', 'pular'],
  ['C', 'agachar (segure)'],
  ['Shift', 'andar sem barulho'],
  ['R', 'recarregar'],
  ['1 a 6 ou roda', 'trocar de arma'],
  ['Q', 'faca / volta'],
  ['G', 'granadas'],
  ['B', 'abrir a loja'],
  ['F', 'repetir a última compra'],
  ['Tab', 'tabela da partida'],
  ['M', 'som'],
  ['Esc', 'soltar o mouse e abrir o menu'],
];

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2">
    <h3 className="font-display text-lg font-bold">{title}</h3>
    {children}
  </section>
);
const List = ({ items }: { items: string[] }) => (
  <ul className="flex list-disc flex-col gap-1 pl-5">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

/** Conteúdo do manual. Os números saem da tabela de balanceamento. */
export function ManualBody() {
  return (
    <div className="flex flex-col gap-5 text-sm leading-relaxed">
      <Part title="Objetivo">
        <List
          items={[
            'Mata-mata em primeira pessoa: elimine os rivais. Vence quem tiver mais eliminações no fim do tempo ou chegar antes ao limite.',
            'Times: Vermelho contra Azul, até 5 de cada lado, sem fogo amigo. Todos contra todos: cada um por si.',
            `Morreu? Volta em ${String(TIJO_RESPAWN).replace('.', ',')} s, com ${TIJO_PROTECT} s de proteção (acaba quando você atira) e sem as armas: compre de novo.`,
            `Empate no fim vira prorrogação de até ${TIJO_OVERTIME} s: a primeira vantagem vence.`,
          ]}
        />
      </Part>
      <Part title="No computador">
        <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
          {KEYS.map(([k, what]) => (
            <div key={k} className="flex items-baseline gap-2">
              <dt className="shrink-0 rounded-md bg-white/15 px-1.5 font-mono text-xs font-bold">{k}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </Part>
      <Part title="No celular">
        <List
          items={[
            'Arraste no lado esquerdo para andar e no direito para mirar. O botão vermelho atira e também mira enquanto você arrasta.',
            'O tiro automático dispara quando o inimigo está na mira. Dá para desligar no menu.',
            'Toque na arma, à direita, para trocar. Deitado, o celular mostra bem mais do mapa.',
          ]}
        />
      </Part>
      <Part title="Loja e dinheiro">
        <List
          items={[
            `Compre na contagem inicial, enquanto estiver fora ou até ${TIJO_BUY_TIME} s depois de voltar.`,
            `Você começa com ${money(TIJO_MONEY.start)}. Cada eliminação paga conforme a arma, assistência paga ${money(TIJO_MONEY.assist)} e pingam ${money(TIJO_MONEY.drip)} a cada ${TIJO_MONEY.dripEvery} s.`,
            `Quem cai recebe de ${money(TIJO_MONEY.death)} a ${money(TIJO_MONEY.deathMax)} de consolo.`,
          ]}
        />
      </Part>
      <Part title="Mira">
        <List
          items={[
            'Parado ou agachado o tiro sai reto. Correndo ou pulando ele se espalha: olhe a abertura da mira.',
            'Segurar o gatilho faz a arma subir. De longe, atire em rajadas curtas.',
            'Na cabeça dói muito mais. O capacete segura parte disso.',
            'Armas de precisão só acertam com a luneta aberta. Facada pelas costas vale o triplo.',
          ]}
        />
      </Part>
      <Part title="Arsenal">
        {TIJO_SHOP.filter((s) => s.id !== 'gear').map((s) => (
          <div key={s.id}>
            <h4 className="font-bold text-amber-200">{s.label}</h4>
            <ul>
              {TIJO_WEAPONS.filter((w) => w.kind === s.id).map((w) => (
                <li key={w.id} className="flex items-center gap-3 border-t border-white/10 py-1.5">
                  <GunIcon id={w.id} className="h-7 w-16 shrink-0" />
                  <span className="flex-1">
                    <b>{w.name}</b>
                    <span className="block text-xs text-white/75">
                      Dano {w.dmg}
                      {w.pellets > 1 && ` × ${w.pellets}`} · pente {w.mag} · eliminação {money(w.reward)}
                    </span>
                  </span>
                  <span className="font-black text-emerald-300 tabular-nums">{w.price ? money(w.price) : 'Grátis'}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Part>
      <Part title="Equipamento">
        <ul>
          {TIJO_GEAR.map((g) => (
            <li key={g.id} className="flex items-center gap-3 border-t border-white/10 py-1.5">
              <GunIcon id={g.id} className="h-7 w-16 shrink-0" />
              <span className="flex-1">
                <b>{g.name}</b>
                <span className="block text-xs text-white/75">{g.id === 'smoke' ? `Tampa a visão por ${TIJO_SMOKE_TIME} s` : g.hint}</span>
              </span>
              <span className="font-black text-emerald-300 tabular-nums">{money(g.price)}</span>
            </li>
          ))}
        </ul>
      </Part>
      <Part title="Arena">
        <List items={['A mesa pode valer moedas e ranking quando só há gente de verdade. Com CPU vale só um agrado em moedas.', 'Quem entra com a partida andando joga normalmente, mas aquela não conta para ele.']} />
      </Part>
    </div>
  );
}

export function Manual({ onClose }: { onClose(): void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[88dvh] flex-col overflow-y-auto sm:max-w-2xl">
        <DialogTitle className="font-display text-2xl font-bold">Manual da Tijolada</DialogTitle>
        <DialogDescription>Regras, controles, loja e armas.</DialogDescription>
        <ManualBody />
      </DialogContent>
    </Dialog>
  );
}
