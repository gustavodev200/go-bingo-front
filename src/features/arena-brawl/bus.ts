import {
  BRAWL_TILE,
  brawlGrid,
  type BrawlBallSnap,
  type BrawlEvent,
  type BrawlGrid,
  type BrawlMatchStart,
  type BrawlPhase,
  type BrawlPlayerSnap,
  type BrawlProjectileSnap,
  type BrawlSnapshot,
  type BrawlTurretSnap,
} from '@/contracts';
import { ArenaPredictor } from './prediction';

export interface AimPreview {
  active: boolean;
  kind: 'attack' | 'super' | 'kick' | 'super_kick';
  dx: number;
  dz: number;
  mag: number;
}

export interface InterpolatedSnapshot {
  tick: number;
  phase: BrawlPhase;
  timer: number;
  overtime: boolean;
  round: number;
  stormRadius: number | null;
  players: BrawlPlayerSnap[];
  projectiles: BrawlProjectileSnap[];
  turrets: BrawlTurretSnap[];
  powerCubes: { id: number; x: number; z: number }[];
  ball: BrawlBallSnap | null;
  score: [number, number];
}

export type BusMessage =
  | { type: 'match_start'; payload: BrawlMatchStart }
  | { type: 'snapshot'; payload: BrawlSnapshot }
  | { type: 'event'; payload: BrawlEvent };

type BusListener = (msg: BusMessage) => void;

const BUFFER_LIMIT = 8;
const INTERP_DELAY_MS = 90;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function lerpAngle(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

/**
 * Canal de alta frequência entre Socket.IO e o loop Three.js (`requestAnimationFrame`).
 * Mantém snapshots, previsão local e eventos fora do React state.
 */
export class ArenaBrawlBus {
  matchStart: BrawlMatchStart | null = null;
  grid: BrawlGrid | null = null;
  latest: BrawlSnapshot | null = null;
  snapshots: { at: number; snap: BrawlSnapshot }[] = [];
  readonly predictor = new ArenaPredictor();
  aimPreview: AimPreview = { active: false, kind: 'attack', dx: 0, dz: 0, mag: 0 };

  private listeners = new Set<BusListener>();

  subscribe(fn: BusListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(msg: BusMessage): void {
    for (const fn of this.listeners) fn(msg);
  }

  startMatch(ms: BrawlMatchStart): void {
    this.matchStart = ms;
    this.grid = brawlGrid(ms.mapData.rows);
    this.snapshots = [];
    this.latest = ms.initialSnapshot;
    const me = ms.initialSnapshot.players.find((p) => p.slot === ms.mySlot);
    this.predictor.reset(me?.x ?? 0, me?.z ?? 0);
    this.snapshots.push({ at: performance.now(), snap: ms.initialSnapshot });
    this.emit({ type: 'match_start', payload: ms });
  }

  pushSnapshot(snap: BrawlSnapshot): void {
    if (this.latest && snap.tick < this.latest.tick) return;
    const now = performance.now();
    this.latest = snap;
    this.snapshots.push({ at: now, snap });
    if (this.snapshots.length > BUFFER_LIMIT) {
      this.snapshots.shift();
    }

    if (this.matchStart && this.grid) {
      const me = snap.players.find((p) => p.slot === this.matchStart!.mySlot);
      if (me) {
        const canPredict = snap.phase === 'playing' && me.alive && me.leap === null;
        this.predictor.reconcile(this.grid, me, snap.lastProcessedSeq, canPredict);
      }
    }

    this.emit({ type: 'snapshot', payload: snap });
  }

  pushEvent(ev: BrawlEvent): void {
    if (this.grid) {
      if (ev.type === 'wall_break') {
        for (const tile of ev.tiles) {
          if (tile >= 0 && tile < this.grid.cells.length) {
            this.grid.cells[tile] = BRAWL_TILE.FLOOR;
          }
        }
      } else if (ev.type === 'round_start') {
        this.grid = brawlGrid(ev.rows);
      }
    }
    this.emit({ type: 'event', payload: ev });
  }

  sampleView(now: number, dt: number): InterpolatedSnapshot | null {
    if (this.snapshots.length === 0) return null;
    const latestEntry = this.snapshots[this.snapshots.length - 1];
    const renderTime = now - INTERP_DELAY_MS;

    let older = this.snapshots[0];
    let newer = latestEntry;
    for (let i = 0; i < this.snapshots.length - 1; i++) {
      if (this.snapshots[i].at <= renderTime && this.snapshots[i + 1].at >= renderTime) {
        older = this.snapshots[i];
        newer = this.snapshots[i + 1];
        break;
      }
    }
    if (renderTime >= latestEntry.at) {
      older = latestEntry;
      newer = latestEntry;
    }

    const span = newer.at - older.at;
    const t = span > 0 ? Math.max(0, Math.min(1, (renderTime - older.at) / span)) : 1;

    const mySlot = this.matchStart?.mySlot ?? -1;
    const latestSnap = latestEntry.snap;
    const mySnap = latestSnap.players.find((p) => p.slot === mySlot);
    const localPred = this.predictor.renderPos(dt);
    const usePred = Boolean(mySnap && latestSnap.phase === 'playing' && mySnap.alive && mySnap.leap === null);

    const oldPlayers = new Map(older.snap.players.map((p) => [p.slot, p]));
    const players: BrawlPlayerSnap[] = newer.snap.players.map((p) => {
      if (p.slot === mySlot && mySnap && usePred) {
        return { ...mySnap, x: localPred.x, z: localPred.z };
      }
      if (p.slot === mySlot && mySnap) {
        return { ...mySnap };
      }
      const prev = oldPlayers.get(p.slot);
      if (!prev || prev.alive !== p.alive) return { ...p };
      const dist = Math.hypot(p.x - prev.x, p.z - prev.z);
      if (dist > 4) return { ...p };
      return {
        ...p,
        x: lerp(prev.x, p.x, t),
        z: lerp(prev.z, p.z, t),
        rot: lerpAngle(prev.rot, p.rot, t),
        leap: prev.leap !== null && p.leap !== null ? lerp(prev.leap, p.leap, t) : p.leap,
      };
    });

    const oldProj = new Map(older.snap.projectiles.map((q) => [q.id, q]));
    const projectiles: BrawlProjectileSnap[] = newer.snap.projectiles.map((q) => {
      const prev = oldProj.get(q.id);
      if (!prev) return { ...q };
      return {
        ...q,
        x: lerp(prev.x, q.x, t),
        z: lerp(prev.z, q.z, t),
      };
    });

    const oldTurrets = new Map(older.snap.turrets.map((tr) => [tr.id, tr]));
    const turrets: BrawlTurretSnap[] = newer.snap.turrets.map((tr) => {
      const prev = oldTurrets.get(tr.id);
      if (!prev) return { ...tr };
      return {
        ...tr,
        rot: lerpAngle(prev.rot, tr.rot, t),
      };
    });

    let ball: BrawlBallSnap | null = newer.snap.ball ? { ...newer.snap.ball } : null;
    if (ball && older.snap.ball && ball.holder === older.snap.ball.holder) {
      const dist = Math.hypot(ball.x - older.snap.ball.x, ball.z - older.snap.ball.z);
      if (dist <= 4) {
        ball = {
          ...ball,
          x: lerp(older.snap.ball.x, ball.x, t),
          z: lerp(older.snap.ball.z, ball.z, t),
        };
      }
    }

    const stormRadius =
      older.snap.stormRadius !== null && newer.snap.stormRadius !== null
        ? lerp(older.snap.stormRadius, newer.snap.stormRadius, t)
        : latestSnap.stormRadius;

    return {
      tick: latestSnap.tick,
      phase: latestSnap.phase,
      timer: latestSnap.timer,
      overtime: latestSnap.overtime,
      round: latestSnap.round,
      stormRadius,
      players,
      projectiles,
      turrets,
      powerCubes: latestSnap.powerCubes,
      ball,
      score: [latestSnap.score[0], latestSnap.score[1]],
    };
  }
}
