'use client';

import { RotateCcw, X } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { TIJO_GEAR, TIJO_SHOP, TIJO_WEAPONS, tijoBuyProblem, type TijoWallet, type TijoWeapon } from '@/contracts';
import { cn } from '@/lib/utils';
import { GunIcon } from './gun-icon';
import { money } from './hud-state';

type Tab = (typeof TIJO_SHOP)[number]['id'];
interface Item {
  id: string;
  name: string;
  price: number;
  hint?: string;
  gun?: TijoWeapon;
}
const itemsOf = (tab: Tab): Item[] => (tab === 'gear' ? [...TIJO_GEAR] : TIJO_WEAPONS.filter((w) => w.kind === tab && w.price > 0).map((w) => ({ id: w.id, name: w.name, price: w.price, gun: w })));

const TOP = { dmg: 120, rpm: 850 };
/** Firmeza parado: 1 = reto como régua. */
const steady = (w: TijoWeapon) => 1 - Math.min(1, w.spread / 0.06) * 0.85;

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-white/70">
      <span className="w-14 text-left">{label}</span>
      <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-xs bg-white/15">
        <span className="block h-full bg-amber-300" style={{ width: `${Math.round(Math.min(1, value) * 100)}%` }} />
      </span>
    </span>
  );
}

/** Loja: abas em cima, cartões embaixo. No teclado, 1 a 6 compra e ← → troca de aba. */
export function BuyMenu({ wallet, seconds, last, onBuy, onClose }: { wallet: TijoWallet; seconds: number; last: string[]; onBuy(items: string[]): void; onClose(): void }) {
  const [tab, setTab] = useState<Tab>(wallet.money >= 2000 ? 'rifle' : wallet.money >= 1100 ? 'smg' : 'pistol');
  const items = itemsOf(tab);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) {
      const item = items[Number(digit[1]) - 1];
      if (item && !tijoBuyProblem(wallet, item.id)) onBuy([item.id]);
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      const i = TIJO_SHOP.findIndex((s) => s.id === tab);
      setTab(TIJO_SHOP[(i + (e.code === 'ArrowRight' ? 1 : -1) + TIJO_SHOP.length) % TIJO_SHOP.length].id);
    } else if (e.code === 'Escape') onClose();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const fn = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Loja" className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-2 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
      <div className="flex max-h-full w-full max-w-4xl flex-col gap-2 rounded-xl border-2 border-slate-950 bg-slate-800/97 p-3">
        <header className="flex items-center gap-2">
          <h2 className="font-display text-xl font-bold">Loja</h2>
          <span className="rounded-md bg-slate-950/60 px-2 py-0.5 text-lg font-black text-emerald-300 tabular-nums" aria-label={`Você tem ${wallet.money}`}>
            {money(wallet.money)}
          </span>
          <span className="flex-1 text-sm font-semibold text-white/75 tabular-nums">fecha em {seconds}s</span>
          {last.length > 0 && (
            <button type="button" onClick={() => onBuy(last)} className="flex min-h-11 items-center gap-1.5 rounded-md bg-white/10 px-3 text-sm font-bold hover:bg-white/20">
              <RotateCcw aria-hidden className="size-4" />
              <span className="max-sm:sr-only">Repetir última</span>
            </button>
          )}
          <button type="button" aria-label="Fechar loja" onClick={onClose} className="grid size-11 place-items-center rounded-md bg-white/10 hover:bg-white/20">
            <X aria-hidden className="size-5" />
          </button>
        </header>
        <div role="tablist" aria-label="Categorias" className="flex shrink-0 gap-1 overflow-x-auto">
          {TIJO_SHOP.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={tab === s.id} onClick={() => setTab(s.id)} className={cn('min-h-11 shrink-0 grow rounded-md px-3 text-sm font-bold', tab === s.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-950/45 hover:bg-slate-950/70')}>
              {s.label}
            </button>
          ))}
        </div>
        <ul className="grid min-h-0 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {items.map((item, i) => {
            const problem = tijoBuyProblem(wallet, item.id);
            const owned = problem === 'Você já tem';
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={problem !== null}
                  onClick={() => onBuy([item.id])}
                  className={cn('flex h-full w-full flex-col gap-1 rounded-lg border-2 border-white/15 bg-slate-950/45 p-2 text-left enabled:hover:border-amber-300 enabled:active:bg-amber-300/20', owned && 'border-emerald-400/70', problem && !owned && 'opacity-50')}
                >
                  <span className="flex items-baseline gap-1.5 leading-tight">
                    <span aria-hidden className="text-xs font-bold text-white/50 pointer-coarse:hidden">
                      {i + 1}
                    </span>
                    <b className="flex-1 text-sm">{item.name}</b>
                    <span className={cn('text-sm font-black tabular-nums', owned ? 'text-emerald-300' : problem ? 'text-red-300' : 'text-emerald-300')}>{owned ? 'Seu' : money(item.price)}</span>
                  </span>
                  <GunIcon id={item.id} className="h-10 w-full self-center py-1" />
                  {item.gun ? (
                    <span className="flex flex-col gap-0.5">
                      <Bar label="Dano" value={(item.gun.dmg * Math.min(item.gun.pellets, 5)) / TOP.dmg} />
                      <Bar label="Cadência" value={item.gun.rpm / TOP.rpm} />
                      <Bar label="Firmeza" value={steady(item.gun)} />
                      <span className="text-[11px] text-white/70">
                        Pente {item.gun.mag}
                        {item.gun.scope > 0 && ' · luneta'}
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs text-white/75">{item.hint}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
