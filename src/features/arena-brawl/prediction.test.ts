import { brawlGrid, type BrawlInput, type BrawlPlayerSnap } from '@/contracts';
import { ArenaPredictor } from './prediction';

const openRows = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
];

function makeInput(seq: number, moveX: number, moveZ: number): BrawlInput {
  return {
    seq,
    moveX,
    moveZ,
    aimX: 0,
    aimZ: 0,
    fire: false,
    super: false,
    autoAim: true,
  };
}

function makeSnap(x: number, z: number, overrides: Partial<BrawlPlayerSnap> = {}): BrawlPlayerSnap {
  return {
    slot: 0,
    x,
    z,
    rot: 0,
    hp: 5000,
    maxHp: 5000,
    alive: true,
    inBush: false,
    leap: null,
    cubes: 0,
    respawnIn: 0,
    ...overrides,
  };
}

describe('ArenaPredictor', () => {
  it('increments seq starting from 1 and predicts movement locally', () => {
    const grid = brawlGrid(openRows);
    const predictor = new ArenaPredictor();
    predictor.reset(0, 0);

    const seq1 = predictor.nextSeq();
    const seq2 = predictor.nextSeq();
    expect(seq1).toBe(1);
    expect(seq2).toBe(2);

    predictor.recordAndStep(grid, makeInput(seq1, 1, 0), 4, true);
    predictor.recordAndStep(grid, makeInput(seq2, 1, 0), 4, true);

    expect(predictor.position.x).toBeCloseTo(0.4, 3);
    expect(predictor.pendingCount).toBe(2);
  });

  it('reconciles pending inputs after lastProcessedSeq', () => {
    const grid = brawlGrid(openRows);
    const predictor = new ArenaPredictor();
    predictor.reset(0, 0);

    const seq1 = predictor.nextSeq();
    const seq2 = predictor.nextSeq();
    predictor.recordAndStep(grid, makeInput(seq1, 1, 0), 4, true);
    predictor.recordAndStep(grid, makeInput(seq2, 1, 0), 4, true);

    // Server confirms seq1 at x=0.2; seq2 (0.2 more) should still be replayed -> x=0.4
    predictor.reconcile(grid, makeSnap(0.2, 0), seq1, true);
    expect(predictor.pendingCount).toBe(1);
    expect(predictor.position.x).toBeCloseTo(0.4, 3);

    // Server confirms seq2 at x=0.4 -> pending empties
    predictor.reconcile(grid, makeSnap(0.4, 0), seq2, true);
    expect(predictor.pendingCount).toBe(0);
    expect(predictor.position.x).toBeCloseTo(0.4, 3);
  });

  it('does not predict or queue when canPredict is false and snaps on large desync', () => {
    const grid = brawlGrid(openRows);
    const predictor = new ArenaPredictor();
    predictor.reset(0, 0);

    predictor.recordAndStep(grid, makeInput(predictor.nextSeq(), 1, 0), 4, false);
    expect(predictor.pendingCount).toBe(0);
    expect(predictor.position.x).toBe(0);

    // Large teleport (> 2.5 units) snaps visual error immediately
    predictor.reconcile(grid, makeSnap(5, 0), 1, false);
    expect(predictor.renderPos(0.016).x).toBeCloseTo(5, 3);
  });

  it('smoothly decays small visual corrections across renderPos frames', () => {
    const grid = brawlGrid(openRows);
    const predictor = new ArenaPredictor();
    predictor.reset(0, 0);

    predictor.reconcile(grid, makeSnap(0.5, 0), 0, true);
    const first = predictor.renderPos(0.016);
    expect(first.x).toBeGreaterThan(0);
    expect(first.x).toBeLessThan(0.5);

    const later = predictor.renderPos(0.1);
    expect(later.x).toBeGreaterThan(first.x);
  });
});
