import { create } from 'zustand';
import {
  REINOS_BATTLE_TICKS,
  REINOS_HERO_IDS,
  REINOS_MAP,
  REINOS_SPELL_IDS,
  REINOS_TICK_MS,
  REINOS_TROOP_IDS,
  ReinosBattleSim,
  type ReinosBattleResult,
  type ReinosBattleSetup,
  type ReinosCommand,
  type ReinosHeroId,
  type ReinosLiveBattle,
  type ReinosLoot,
  type ReinosReplay,
  type ReinosSpellId,
  type ReinosThemeId,
  type ReinosTroopId,
} from '@/contracts';
import { sfx } from './audio';
import { call } from './connection';
import { attachPointer } from './engine/pointer';
import { runStage } from './engine/village-scene';

export type BattleCard = { k: 'troop'; id: ReinosTroopId } | { k: 'spell'; id: ReinosSpellId } | { k: 'hero'; id: ReinosHeroId };
export interface BattleHud {
  phase: 'fighting' | 'finishing' | 'over';
  troops: { id: ReinosTroopId; left: number }[];
  spells: { id: ReinosSpellId; left: number }[];
  heroes: { id: ReinosHeroId; state: 'ready' | 'field' | 'used' | 'down'; hp: number }[];
  stars: number;
  destruction: number;
  loot: ReinosLoot;
  seconds: number;
  card: BattleCard | null;
  speed: number;
  hint: string | null;
  offline: boolean;
  result: ReinosBattleResult | null;
}
const blank: BattleHud = { phase: 'fighting', troops: [], spells: [], heroes: [], stars: 0, destruction: 0, loot: { amber: 0, sap: 0, moon: 0 }, seconds: 180, card: null, speed: 1, hint: null, offline: false, result: null };
export const useBattle = create<BattleHud>(() => blank);

const SEND_MS = 700;
const RETRY_MS = 1200;
const STREAM_MS = 110;
/** Tempo máximo de simulação por quadro ao recuperar atraso (aparelho fraco não congela). */
const BUDGET_MS = 10;

export interface BattleControl {
  ability(id: ReinosHeroId): void;
  surrender(): void;
  setSpeed(speed: number): void;
  stop(): void;
}

/** Batalha ao vivo (manda comandos ao servidor) ou replay (`live` ausente). */
export function mountBattle(canvas: HTMLCanvasElement, source: { live: ReinosLiveBattle } | { replay: ReinosReplay }): BattleControl {
  const live = 'live' in source ? source.live : null;
  const theme: ReinosThemeId = 'live' in source ? source.live.opponent.theme : source.replay.theme;
  const setup: ReinosBattleSetup = 'live' in source ? source.live.opponent.setup : source.replay.setup;
  let sim = new ReinosBattleSim(setup);
  let sent = live ? live.commands.length : 0;
  let outbox: ReinosCommand[] = [];
  let origin = performance.now() - (live?.elapsed ?? 0) * REINOS_TICK_MS;
  let clock = 0;
  let closed = false;
  let sending = false;
  let finishing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stream: ReturnType<typeof setInterval> | undefined;
  let hudAt = 0;
  let hintAt = 0;

  for (const c of 'live' in source ? source.live.commands : source.replay.commands) sim.queue(c);
  useBattle.setState({ ...blank, card: firstCard(sim) }, true);

  const { stage, stop } = runStage(canvas, (s, dt) => {
    if (live) clock = (performance.now() - origin) / REINOS_TICK_MS;
    else clock += (dt * 1000 * useBattle.getState().speed) / REINOS_TICK_MS;
    const goal = Math.min(REINOS_BATTLE_TICKS, Math.floor(clock));
    const catchingUp = goal - sim.tick > 40;
    const t0 = performance.now();
    while (!sim.ended && sim.tick < goal) {
      sim.step();
      // Recuperando atraso: sem efeitos, só o estado.
      if (!catchingUp) {
        s.consume(sim);
        sounds(sim);
      }
      if (performance.now() - t0 > BUDGET_MS) break;
    }
    if (!live && !sim.ended) clock = Math.min(clock, sim.tick + 40);
    sim.buildings.forEach((b, i) => {
      const p = s.pieces[i];
      p.hp = b.hp / b.maxHp;
      p.dead = b.hp <= 0;
    });
    if (performance.now() - hudAt > 150) publish();
    if (sim.ended && !finishing) finish();
  });
  stage.theme = theme;
  stage.sim = sim;
  stage.cam.zoom = Math.max(0.5, Math.min(0.75, canvas.clientWidth / 1400));
  stage.cam.clamp();
  const setPieces = () => {
    stage.pieces = sim.buildings.map((b, key) => ({ key, type: b.type, level: b.level, x: b.x, y: b.y }));
  };
  setPieces();

  function sounds(s: ReinosBattleSim) {
    for (const e of s.events) {
      if (e.e === 'shot') sfx('hit');
      else if (e.e === 'fall' && e.building.type !== 'hedge') sfx('crash');
      else if (e.e === 'spell' || e.e === 'ability') sfx('spell');
      else if (e.e === 'star') sfx('star');
    }
  }
  function publish() {
    hudAt = performance.now();
    // Depois do resultado oficial, nada local o sobrescreve.
    if (useBattle.getState().phase === 'over') return;
    const troops = REINOS_TROOP_IDS.filter((id) => setup.army[id]).map((id) => ({ id, left: sim.army[id] ?? 0 }));
    const spells = REINOS_SPELL_IDS.filter((id) => setup.spells[id]).map((id) => ({ id, left: sim.spells[id] ?? 0 }));
    const heroes = REINOS_HERO_IDS.filter((id) => setup.heroes[id]).map((id) => {
      const unit = sim.heroUnits[id];
      const state = !unit ? ('ready' as const) : unit.hp <= 0 ? ('down' as const) : sim.abilityUsed[id] ? ('used' as const) : ('field' as const);
      return { id, state, hp: unit ? Math.max(0, unit.hp / unit.maxHp) : 1 };
    });
    let { card } = useBattle.getState();
    if (card && !available(sim, card)) card = firstCard(sim);
    stage.showMask = !!live && !sim.ended && card !== null && card.k !== 'spell';
    useBattle.setState({ troops, spells, heroes, card, stars: sim.stars, destruction: sim.destruction, loot: { ...sim.loot }, seconds: Math.ceil(((REINOS_BATTLE_TICKS - sim.tick) * REINOS_TICK_MS) / 1000), ...(hintAt && performance.now() - hintAt > 2200 ? { hint: null } : {}) });
  }
  function hint(text: string) {
    hintAt = performance.now();
    useBattle.setState({ hint: text });
  }
  function command(c: ReinosCommand) {
    sim.queue(c);
    outbox.push(c);
    timer ??= setTimeout(flush, SEND_MS);
  }

  async function flush() {
    timer = undefined;
    if (!live || closed || sending || outbox.length === 0) return;
    sending = true;
    const batch = outbox.slice(0, 50);
    const res = await call('battle_commands', { battleId: live.id, from: sent, commands: batch });
    sending = false;
    if (closed) return;
    if (res.ok) {
      sent += batch.length;
      outbox = outbox.slice(batch.length);
      useBattle.setState({ offline: false });
      if (outbox.length > 0) timer ??= setTimeout(flush, 50);
      return;
    }
    // Rede caiu: reenvia (o servidor ignora o que já recebeu).
    if (res.error.code === 'INTERNAL') {
      useBattle.setState({ offline: true });
      timer ??= setTimeout(flush, RETRY_MS);
      return;
    }
    await resync();
  }
  /** O servidor recusou algo: vale a versão dele. */
  async function resync() {
    if (!live) return;
    const res = await call('battle_resume', {});
    if (closed) return;
    if (!res.ok) {
      timer ??= setTimeout(() => {
        timer = undefined;
        void resync();
      }, RETRY_MS);
      return;
    }
    outbox = [];
    if (!res.data || res.data.id !== live.id) {
      finish();
      return;
    }
    sim = new ReinosBattleSim(setup);
    for (const c of res.data.commands) sim.queue(c);
    sent = res.data.commands.length;
    origin = performance.now() - res.data.elapsed * REINOS_TICK_MS;
    stage.sim = sim;
    setPieces();
    finishing = false;
    useBattle.setState({ offline: false, phase: 'fighting' });
    hint('Batalha ressincronizada com o servidor');
  }

  function finish() {
    if (finishing) return;
    finishing = true;
    clearInterval(stream);
    publish();
    if (!live) {
      useBattle.setState({ phase: 'over' });
      return;
    }
    useBattle.setState({ phase: 'finishing' });
    void settle();
  }
  async function settle() {
    if (!live || closed || !finishing) return;
    if (outbox.length > 0) await flush();
    if (closed || !finishing) return;
    if (outbox.length === 0) {
      const res = await call('battle_finish', { battleId: live.id });
      if (closed) return;
      if (res.ok) {
        sfx(res.data.stars > 0 ? 'win' : 'lose');
        useBattle.setState({ phase: 'over', offline: false, result: res.data, stars: res.data.stars, destruction: res.data.destruction });
        return;
      }
      if (res.error.code === 'NOT_FOUND') {
        useBattle.setState({ phase: 'over' });
        return;
      }
    }
    setTimeout(() => void settle(), RETRY_MS);
  }

  function deploy(x: number, y: number, quiet = false): boolean {
    const { card } = useBattle.getState();
    if (!live || sim.ended || finishing) return false;
    if (!card || !available(sim, card)) {
      if (!quiet) hint('Escolha um guerreiro na barra');
      return false;
    }
    if (x < 0 || y < 0 || x >= REINOS_MAP || y >= REINOS_MAP) return false;
    if (card.k !== 'spell' && !sim.canDeploy(x, y)) {
      if (!quiet) {
        sfx('error');
        hint('Fora da área vermelha! Solte mais longe das construções');
      }
      return false;
    }
    // Comandos já na fila deste tick ainda não foram descontados da reserva.
    const waiting = outbox.filter((c) => c.t >= sim.tick && c.k === card.k && c.id === card.id).length;
    if (waiting >= stock(sim, card)) return false;
    command({ k: card.k, t: sim.tick, id: card.id, x: Math.floor(x * 100), y: Math.floor(y * 100) } as ReinosCommand);
    if (card.k !== 'spell') sfx('deploy');
    return true;
  }

  let finger = { x: 0, y: 0 };
  const detach = attachPointer(canvas, stage, {
    tap: (x, y) => {
      if (live) deploy(x, y);
      else stage.selected = stage.pick(x, y)?.key ?? null;
    },
    // Segurar o dedo despeja a tropa escolhida em sequência.
    hold(x, y) {
      const { card } = useBattle.getState();
      if (!live || card?.k !== 'troop' || !deploy(x, y)) return false;
      finger = { x, y };
      stream = setInterval(() => {
        // Acabou a tropa escolhida: para, em vez de despejar a próxima da barra.
        if (useBattle.getState().card?.id === card.id) deploy(finger.x, finger.y, true);
        else clearInterval(stream);
      }, STREAM_MS);
      return true;
    },
    drag: (x, y) => {
      finger = { x, y };
    },
    drop: () => clearInterval(stream),
  });

  return {
    ability(id) {
      const unit = sim.heroUnits[id];
      if (live && !sim.ended && unit && unit.hp > 0 && !sim.abilityUsed[id] && !outbox.some((c) => c.k === 'ability' && c.id === id)) command({ k: 'ability', t: sim.tick, id });
    },
    surrender() {
      if (live && !sim.ended) command({ k: 'end', t: sim.tick });
    },
    setSpeed: (speed) => useBattle.setState({ speed }),
    stop() {
      closed = true;
      clearTimeout(timer);
      clearInterval(stream);
      detach();
      stop();
    },
  };
}

function stock(sim: ReinosBattleSim, card: BattleCard): number {
  if (card.k === 'troop') return sim.army[card.id] ?? 0;
  if (card.k === 'spell') return sim.spells[card.id] ?? 0;
  return sim.heroes[card.id] ? 1 : 0;
}
const available = (sim: ReinosBattleSim, card: BattleCard) => stock(sim, card) > 0;
function firstCard(sim: ReinosBattleSim): BattleCard | null {
  const troop = REINOS_TROOP_IDS.find((id) => sim.army[id]);
  if (troop) return { k: 'troop', id: troop };
  const hero = REINOS_HERO_IDS.find((id) => sim.heroes[id]);
  return hero ? { k: 'hero', id: hero } : null;
}
