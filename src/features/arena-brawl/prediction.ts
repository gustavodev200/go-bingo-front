import { BRAWL, BRAWL_DT, brawlWalk, type BrawlGrid, type BrawlInput, type BrawlPlayerSnap } from '@/contracts';

interface PendingInput {
  seq: number;
  moveX: number;
  moveZ: number;
  speed: number;
}

const MAX_PENDING = 30;
const SNAP_THRESHOLD = 2.5;
const SMOOTH_DECAY = 16;

/**
 * Predição local com reconciliação autoritativa para o próprio jogador.
 * Usa exatamente `brawlWalk` do contrato compartilhado com o servidor.
 */
export class ArenaPredictor {
  private seq = 0;
  private pending: PendingInput[] = [];
  private pos = { x: 0, z: 0 };
  private visualError = { x: 0, z: 0 };
  private initialized = false;

  reset(x = 0, z = 0): void {
    this.seq = 0;
    this.pending = [];
    this.pos = { x, z };
    this.visualError = { x: 0, z: 0 };
    this.initialized = true;
  }

  nextSeq(): number {
    this.seq += 1;
    return this.seq;
  }

  get currentSeq(): number {
    return this.seq;
  }

  get pendingCount(): number {
    return this.pending.length;
  }

  get position(): { x: number; z: number } {
    return { x: this.pos.x, z: this.pos.z };
  }

  recordAndStep(
    grid: BrawlGrid,
    input: BrawlInput,
    speed: number,
    canPredict: boolean,
  ): void {
    if (!canPredict) return;
    this.pending.push({
      seq: input.seq,
      moveX: input.moveX,
      moveZ: input.moveZ,
      speed,
    });
    if (this.pending.length > MAX_PENDING) {
      this.pending.shift();
    }
    brawlWalk(grid, this.pos, input.moveX, input.moveZ, speed, BRAWL.playerRadius, BRAWL_DT);
  }

  reconcile(
    grid: BrawlGrid,
    me: BrawlPlayerSnap,
    lastProcessedSeq: number,
    canPredict: boolean,
  ): void {
    this.pending = this.pending.filter((p) => p.seq > lastProcessedSeq);

    if (!this.initialized) {
      this.pos = { x: me.x, z: me.z };
      this.visualError = { x: 0, z: 0 };
      this.initialized = true;
      return;
    }

    const prevVisualX = this.pos.x + this.visualError.x;
    const prevVisualZ = this.pos.z + this.visualError.z;

    if (!canPredict) {
      this.pending = [];
      this.pos = { x: me.x, z: me.z };
      const dist = Math.hypot(prevVisualX - me.x, prevVisualZ - me.z);
      if (dist > SNAP_THRESHOLD) {
        this.visualError = { x: 0, z: 0 };
      } else {
        this.visualError = { x: prevVisualX - me.x, z: prevVisualZ - me.z };
      }
      return;
    }

    const replay = { x: me.x, z: me.z };
    for (const p of this.pending) {
      brawlWalk(grid, replay, p.moveX, p.moveZ, p.speed, BRAWL.playerRadius, BRAWL_DT);
    }

    const errX = prevVisualX - replay.x;
    const errZ = prevVisualZ - replay.z;
    const dist = Math.hypot(errX, errZ);

    this.pos = replay;
    if (dist > SNAP_THRESHOLD) {
      this.visualError = { x: 0, z: 0 };
    } else {
      this.visualError = { x: errX, z: errZ };
    }
  }

  renderPos(dt: number): { x: number; z: number } {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    const decay = Math.exp(-SMOOTH_DECAY * safeDt);
    this.visualError.x *= decay;
    this.visualError.z *= decay;
    if (Math.abs(this.visualError.x) < 0.001) this.visualError.x = 0;
    if (Math.abs(this.visualError.z) < 0.001) this.visualError.z = 0;
    return {
      x: this.pos.x + this.visualError.x,
      z: this.pos.z + this.visualError.z,
    };
  }
}
