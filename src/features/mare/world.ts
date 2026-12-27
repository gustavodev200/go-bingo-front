import {
  MARE_DEPLOYS,
  MARE_EYE,
  MARE_EYE_CROUCH,
  MARE_INTERP_MS,
  MARE_ITEMS,
  MARE_NODES,
  MARE_U,
  MareBit,
  MareGrid,
  MareMap,
  mareDeployBoxes,
  mareDirection,
  mareDoorPart,
  mareGround,
  mareNodeBox,
  marePartBox,
  marePieceParts,
  mareRaycast,
  mareSpotKey,
  mareStep,
  mareToLocal,
  mareToWorld,
  mareUnpackBody,
  type MareAct,
  type MareBagState,
  type MareBody,
  type MareCrate,
  type MareDelta,
  type MareDeployState,
  type MareEntity,
  type MareFrame,
  type MareFrameMsg,
  type MareInput,
  type MareNode,
  type MarePieceKind,
  type MarePieceSpot,
  type MarePieceState,
  type MareSnapshot,
  type MareSpace,
} from '@/contracts';

type Command = MareInput['m'][number];
type Vec = { x: number; y: number; z: number };

const REACH = 3.9;
const BUILD_REACH = 7.5;

/** What the crosshair is on, with the action a tap performs. */
export interface Focus {
  key: string;
  label: string;
  verb: string;
  act?: MareAct;
  /** Handled by the interface instead of the server. */
  open?: 'trade' | 'study' | 'bench' | 'garden';
  id?: number;
}

export interface BuildSpot {
  frame: MareFrame;
  /** null = a new base. */
  frameId: number | null;
  spot: MarePieceSpot;
  ok: boolean;
}

export interface Seen {
  key: string;
  e: MareEntity;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  speed: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const spotOf = (p: MarePieceState): MarePieceSpot => ({ kind: p.k, i: p.i, j: p.j, l: p.l, e: p.e });

/**
 * The island as this client knows it. Movement is predicted with the same code
 * the server runs and corrected by every frame; everything else is only mirrored.
 */
export class ClientWorld {
  readonly map: MareMap;
  readonly space: MareSpace;
  readonly frames = new Map<number, MareFrame>();
  readonly pieces = new Map<number, MarePieceState>();
  readonly deploys = new Map<number, MareDeployState>();
  readonly bags = new Map<number, MareBagState>();
  readonly crates = new Map<string, MareCrate>();
  readonly gone = new Set<number>();
  readonly empty = new Set<string>();
  body: MareBody;
  /** Visual offset left over from corrections; fades out. */
  readonly drift = { x: 0, y: 0, z: 0 };
  /** Position one step ago, to draw between steps. */
  readonly prev: Vec;
  /** What the renderer still has to redraw. */
  readonly changed = { frames: new Set<number>(), deploys: true, bags: true, crates: true, nodes: true };
  private readonly nodes = new Map<number, MareNode>();
  private readonly byFrame = new Map<number, Map<string, MarePieceState>>();
  private seq: number;
  private pending: { n: number; cmd: Command }[] = [];
  private outbox: Command[] = [];
  private offset = NaN;
  private clockAt: number;
  private readonly clockBase: number;
  private readonly tracks = new Map<string, { t: number; e: MareEntity }[]>();
  private latest = 0;

  constructor(s: MareSnapshot) {
    this.map = new MareMap(s.seed);
    this.space = { map: this.map, grid: new MareGrid() };
    this.map.addPlaces(this.space.grid);
    for (const id of s.gone) this.gone.add(id);
    for (const n of this.map.nodes) {
      this.nodes.set(n.id, n);
      if (!this.gone.has(n.id)) this.plant(n);
    }
    for (const p of this.map.places) for (const c of p.crates) this.crates.set(c.id, c);
    for (const id of s.empty) this.empty.add(id);
    this.body = { ...s.body };
    this.prev = { x: s.body.x, y: s.body.y, z: s.body.z };
    this.seq = s.seq;
    this.clockAt = s.now;
    this.clockBase = s.clock - s.now / 1000;
    this.apply({ frames: s.frames, pieces: s.pieces, deploys: s.deploys, bags: s.bags });
  }

  // --- World changes --------------------------------------------------------

  private plant(n: MareNode): void {
    const box = mareNodeBox(n);
    if (box) this.space.grid.add(box);
  }

  apply(d: MareDelta): void {
    const { grid } = this.space;
    for (const f of d.frames ?? []) this.frames.set(f.id, f);
    for (const p of d.pieces ?? []) {
      const frame = this.frames.get(p.f);
      if (!frame) continue;
      if (!this.pieces.has(p.id)) for (const part of marePieceParts(spotOf(p))) grid.add(marePartBox(`s${p.id}`, frame, part));
      this.pieces.set(p.id, p);
      const list = this.byFrame.get(p.f) ?? new Map<string, MarePieceState>();
      this.byFrame.set(p.f, list.set(mareSpotKey(spotOf(p)), p));
      grid.remove(`d${p.id}`);
      if (p.door) grid.add(marePartBox(`d${p.id}`, frame, mareDoorPart(spotOf(p), !!p.door[2])));
      this.changed.frames.add(p.f);
    }
    for (const id of d.unpieces ?? []) {
      const p = this.pieces.get(id);
      if (!p) continue;
      this.pieces.delete(id);
      this.byFrame.get(p.f)?.delete(mareSpotKey(spotOf(p)));
      grid.remove(`s${id}`);
      grid.remove(`d${id}`);
      this.changed.frames.add(p.f);
    }
    for (const x of d.deploys ?? []) {
      this.deploys.set(x.id, x);
      grid.remove(`x${x.id}`);
      for (const box of mareDeployBoxes(`x${x.id}`, x.k, x.x, x.y, x.z, x.yaw, x.k === 'gate' && !!x.on)) grid.add(box);
      this.changed.deploys = true;
    }
    for (const id of d.undeploys ?? []) {
      this.deploys.delete(id);
      grid.remove(`x${id}`);
      this.changed.deploys = true;
    }
    for (const b of d.bags ?? []) this.bags.set(b.id, b);
    for (const id of d.unbags ?? []) this.bags.delete(id);
    if (d.bags || d.unbags) this.changed.bags = true;
    for (const id of d.gone ?? []) {
      this.gone.add(id);
      grid.remove(`n${id}`);
      this.changed.nodes = true;
    }
    for (const id of d.back ?? []) {
      if (!this.gone.delete(id)) continue;
      this.plant(this.nodes.get(id)!);
      this.changed.nodes = true;
    }
    for (const id of d.empty ?? []) this.empty.add(id);
    for (const id of d.refill ?? []) this.empty.delete(id);
    if (d.empty || d.refill) this.changed.crates = true;
  }

  piecesOf(frame: number): MarePieceState[] {
    return [...(this.byFrame.get(frame)?.values() ?? [])];
  }

  // --- Movement -------------------------------------------------------------

  /** One predicted step. */
  step(cmd: Command): number {
    this.pending.push({ n: this.seq++, cmd });
    // Offline for seconds: the server will not take them all anyway.
    if (this.pending.length > 90) this.pending.shift();
    this.outbox.push(cmd);
    Object.assign(this.prev, { x: this.body.x, y: this.body.y, z: this.body.z });
    return this.run(this.body, cmd);
  }

  private run(body: MareBody, [mx, mz, yaw, bits]: Command): number {
    return mareStep(body, { mx, mz, yaw, run: (bits & MareBit.RUN) > 0, jump: (bits & MareBit.JUMP) > 0, crouch: (bits & MareBit.CROUCH) > 0 }, this.space);
  }

  /** Steps taken since the last call, ready to send. */
  flush(pitch: number): MareInput | null {
    if (!this.outbox.length) return null;
    const m = this.outbox.splice(0).slice(-12);
    return { s: this.seq - m.length, m, p: pitch };
  }

  onFrame(f: MareFrameMsg, local: number): void {
    const sample = f.t - local;
    this.offset = Number.isNaN(this.offset) || Math.abs(sample - this.offset) > 400 ? sample : this.offset + (sample - this.offset) * 0.08;
    this.clockAt = f.t;
    this.latest = f.t;
    this.pending = this.pending.filter((p) => p.n >= f.s);
    const before = this.body;
    const next = mareUnpackBody(f.b);
    for (const p of this.pending) this.run(next, p.cmd);
    const off = Math.hypot(before.x - next.x, before.y - next.y, before.z - next.z);
    if (off > 4) {
      this.drift.x = this.drift.y = this.drift.z = 0;
      Object.assign(this.prev, { x: next.x, y: next.y, z: next.z });
    } else {
      this.prev.x += next.x - before.x;
      this.prev.y += next.y - before.y;
      this.prev.z += next.z - before.z;
      this.drift.x += before.x - next.x;
      this.drift.y += before.y - next.y;
      this.drift.z += before.z - next.z;
    }
    this.body = next;
    for (const e of f.e) {
      const key = `${e[0]}:${e[1]}`;
      const track = this.tracks.get(key) ?? [];
      track.push({ t: f.t, e });
      if (track.length > 12) track.shift();
      this.tracks.set(key, track);
    }
  }

  settle(dt: number): void {
    const k = Math.exp(-dt * 12);
    this.drift.x *= k;
    this.drift.y *= k;
    this.drift.z *= k;
  }

  /** World time others are drawn at; shots carry it so the server can rewind. */
  seenAt(local: number): number {
    return Number.isNaN(this.offset) ? this.clockAt : local + this.offset - MARE_INTERP_MS;
  }

  clock(local: number): number {
    return this.clockBase + (this.seenAt(local) + MARE_INTERP_MS) / 1000;
  }

  /** Everyone else at the drawing moment. */
  others(local: number): Seen[] {
    const t = this.seenAt(local);
    const list: Seen[] = [];
    for (const [key, track] of this.tracks) {
      const last = track[track.length - 1];
      // Left the view: gone from the newest frames.
      if (last.t < this.latest - 250 && t > last.t) {
        this.tracks.delete(key);
        continue;
      }
      let i = track.length - 1;
      while (i > 0 && track[i].t > t) i--;
      const a = track[i];
      const b = track[Math.min(i + 1, track.length - 1)];
      const k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;
      const mix = (n: 2 | 3 | 4) => a.e[n] + (b.e[n] - a.e[n]) * k;
      const far = Math.hypot(b.e[2] - a.e[2], b.e[4] - a.e[4]);
      list.push({
        key,
        e: b.e,
        x: far > 8 ? b.e[2] : mix(2),
        y: far > 8 ? b.e[3] : mix(3),
        z: far > 8 ? b.e[4] : mix(4),
        yaw: a.e[5] + wrap(b.e[5] - a.e[5]) * k,
        pitch: b.e[0] === 0 ? b.e[6] : 0,
        speed: b.t > a.t && far <= 8 ? far / ((b.t - a.t) / 1000) : 0,
      });
    }
    return list;
  }

  eye(crouch: boolean): Vec {
    return { x: this.body.x, y: this.body.y + (crouch ? MARE_EYE_CROUCH : MARE_EYE), z: this.body.z };
  }

  // --- Looking at things ----------------------------------------------------

  focus(yaw: number, pitch: number, crouch: boolean): Focus | null {
    const o = this.eye(crouch);
    const dir = mareDirection(yaw, pitch);
    const hit = mareRaycast(this.space, o, dir, REACH);
    if (hit) {
      const id = Number(hit.id.slice(1));
      if (hit.id[0] === 'd') {
        const open = this.pieces.get(id)?.door?.[2];
        return { key: hit.id, label: 'Porta', verb: open ? 'Fechar' : 'Abrir', act: { t: 'touch', kind: 'door', id }, id };
      }
      const d = hit.id[0] === 'x' ? this.deploys.get(id) : undefined;
      if (d) return this.deployFocus(d);
    }
    let best: Focus | null = null;
    let score = 0.86;
    const consider = (at: Vec, lift: number, focus: () => Focus) => {
      const dx = at.x - o.x;
      const dy = at.y + lift - o.y;
      const dz = at.z - o.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > REACH || (hit && hit.dist < dist - 1)) return;
      const s = dist < 0.7 ? 1 : (dx * dir.x + dy * dir.y + dz * dir.z) / dist;
      if (s > score) {
        score = s;
        best = focus();
      }
    };
    for (const b of this.bags.values())
      consider(b, 0.3, () => ({ key: `b${b.id}`, label: b.kind === 'body' ? `Mochila de ${b.name}` : b.name || 'Itens no chão', verb: 'Abrir', act: { t: 'touch', kind: 'bag', id: b.id } }));
    for (const c of this.crates.values())
      if (Math.abs(c.x - o.x) < 5 && Math.abs(c.z - o.z) < 5) {
        const empty = this.empty.has(c.id);
        consider(c, 0.4, () => ({ key: c.id, label: empty ? 'Caixa vazia' : 'Caixa de suprimentos', verb: empty ? '' : 'Abrir', act: empty ? undefined : { t: 'touch', kind: 'crate', id: c.id } }));
      }
    for (const d of this.deploys.values()) if (!MARE_DEPLOYS[d.k].solid) consider(d, 0.2, () => this.deployFocus(d));
    for (const n of this.near(o.x, o.z))
      if (MARE_NODES[n.kind].tool === 'hand') consider(n, 0.5, () => ({ key: `n${n.id}`, label: MARE_NODES[n.kind].name, verb: 'Colher', act: { t: 'touch', kind: 'node', id: n.id } }));
    for (const p of this.map.places) if (p.trader) consider(p.trader, 1.2, () => ({ key: 'trader', label: 'Mercador da Lagoa', verb: 'Negociar', open: 'trade' }));
    if (!best && pitch < -0.25 && this.map.freshWater(this.body.x, this.body.z)) best = { key: 'water', label: 'Água doce', verb: 'Beber', act: { t: 'touch', kind: 'water', id: 0 } };
    return best;
  }

  private deployFocus(d: MareDeployState): Focus {
    const base = { key: `x${d.id}`, label: MARE_ITEMS[MARE_DEPLOYS[d.k].item].name, id: d.id };
    const touch: MareAct = { t: 'touch', kind: 'deploy', id: d.id };
    if (d.k === 'gate') return { ...base, verb: d.on ? 'Fechar' : 'Abrir', act: touch };
    if (d.k === 'rain') return { ...base, label: `${base.label} · ${((d.water ?? 0) / 1000).toFixed(1)} L`, verb: 'Beber', act: touch };
    if (d.k === 'planter') return { ...base, verb: 'Cuidar', open: 'garden' };
    if (d.k === 'study') return { ...base, verb: 'Estudar', open: 'study' };
    if (d.k.startsWith('bench')) return { ...base, verb: 'Usar', open: 'bench' };
    if (MARE_DEPLOYS[d.k].slots) return { ...base, verb: 'Abrir', act: touch };
    return { ...base, verb: '' };
  }

  private *near(x: number, z: number): Iterable<MareNode> {
    // Node ids come from a 10 m scatter grid, so neighbours are cheap to list.
    const ci = Math.floor((x + 700) / 10);
    const cj = Math.floor((z + 700) / 10);
    for (let j = cj - 1; j <= cj + 1; j++)
      for (let i = ci - 1; i <= ci + 1; i++) {
        const n = this.nodes.get(j * 140 + i);
        if (n && !this.gone.has(n.id)) yield n;
      }
  }

  /** Piece under the crosshair, for the hammer. */
  aimedPiece(yaw: number, pitch: number, crouch: boolean): { piece?: MarePieceState; deploy?: MareDeployState } {
    const hit = mareRaycast(this.space, this.eye(crouch), mareDirection(yaw, pitch), 6);
    if (!hit) return {};
    const id = Number(hit.id.slice(1));
    return hit.id[0] === 's' || hit.id[0] === 'd' ? { piece: this.pieces.get(id) } : hit.id[0] === 'x' ? { deploy: this.deploys.get(id) } : {};
  }

  // --- Building -------------------------------------------------------------

  private aim(yaw: number, pitch: number, crouch: boolean, reach: number): Vec {
    const o = this.eye(crouch);
    const d = mareDirection(yaw, pitch);
    const dist = mareRaycast(this.space, o, d, reach)?.dist ?? reach;
    return { x: o.x + d.x * dist, y: o.y + d.y * dist, z: o.z + d.z * dist };
  }

  /** Where a deployable would land. */
  deploySpot(yaw: number, pitch: number, crouch: boolean, turn: number): Vec & { yaw: number; ok: boolean } {
    const p = this.aim(yaw, pitch, crouch, 4);
    const y = mareGround(this.space, p.x, p.z, Math.min(p.y + 0.3, this.body.y + 1.6));
    const ok = Math.abs(y - p.y) < 1.2 && !this.map.placeAt(p.x, p.z, 15) && y > this.map.water(p.x, p.z);
    return { x: p.x, y, z: p.z, yaw: wrap(yaw + (turn * Math.PI) / 4), ok };
  }

  /** Door frame without a door under the crosshair. */
  doorway(yaw: number, pitch: number, crouch: boolean): MarePieceState | null {
    const o = this.eye(crouch);
    const d = mareDirection(yaw, pitch);
    let best: MarePieceState | null = null;
    let score = 0.9;
    for (const p of this.pieces.values()) {
      if (p.k !== 'doorway' || p.door) continue;
      const c = this.center(this.frames.get(p.f)!, spotOf(p));
      const v = { x: c.x - o.x, y: c.y - o.y, z: c.z - o.z };
      const len = Math.hypot(v.x, v.y, v.z);
      const s = (v.x * d.x + v.y * d.y + v.z * d.z) / len;
      if (len < 5 && s > score) {
        score = s;
        best = p;
      }
    }
    return best;
  }

  private center(f: MareFrame, s: MarePieceSpot): Vec {
    const wall = !['foundation', 'floor', 'stairs', 'ramp'].includes(s.kind);
    const lx = s.i * MARE_U - (wall && s.e === 1 ? MARE_U / 2 : 0);
    const lz = s.j * MARE_U - (wall && s.e === 0 ? MARE_U / 2 : 0);
    const lift = s.kind === 'foundation' || s.kind === 'floor' ? 0 : s.kind === 'ramp' ? -0.8 : 1.4;
    return { ...mareToWorld(f, lx, lz), y: f.y + s.l * MARE_U + lift };
  }

  /** Quick version of the server's support rules; the server still has the last word. */
  private stands(pieces: Map<string, MarePieceState>, s: MarePieceSpot): boolean {
    const deck = (i: number, j: number, l: number) => {
      const k = pieces.get(`f${i},${j},${l}`)?.k;
      return k === 'foundation' || k === 'floor';
    };
    const wall = (i: number, j: number, l: number, e: number) => {
      const k = pieces.get(`w${i},${j},${l},${e}`)?.k;
      return !!k && k !== 'half';
    };
    const { i, j, l, e } = s;
    if (pieces.has(mareSpotKey(s))) return false;
    switch (s.kind) {
      case 'foundation':
      case 'ramp':
        return l === 0 && (deck(i + 1, j, 0) || deck(i - 1, j, 0) || deck(i, j + 1, 0) || deck(i, j - 1, 0));
      case 'stairs':
        return deck(i, j, l);
      case 'floor':
        return l > 0 && (wall(i, j, l - 1, 0) || wall(i, j + 1, l - 1, 0) || wall(i, j, l - 1, 1) || wall(i + 1, j, l - 1, 1) || deck(i + 1, j, l) || deck(i - 1, j, l) || deck(i, j + 1, l) || deck(i, j - 1, l));
      default:
        return deck(i, j, l) || (e === 0 ? deck(i, j - 1, l) : deck(i - 1, j, l)) || (l > 0 && wall(i, j, l - 1, e));
    }
  }

  /**
   * Snaps a piece to the best place near the crosshair: of all spots that would
   * stand, the one closest to where the player looks. Forgiving on a phone.
   */
  buildSpot(kind: MarePieceKind, yaw: number, pitch: number, crouch: boolean, turn: number): BuildSpot | null {
    const o = this.eye(crouch);
    const dir = mareDirection(yaw, pitch);
    const aim = this.aim(yaw, pitch, crouch, 5);
    let best: BuildSpot | null = null;
    let score = kind === 'foundation' ? 0.93 : 0.8;
    for (const [id, pieces] of this.byFrame) {
      const f = this.frames.get(id)!;
      const here = mareToLocal(f, aim.x, aim.z);
      const ci = Math.round(here.x / MARE_U);
      const cj = Math.round(here.z / MARE_U);
      if (!pieces.size || Math.hypot(here.x, here.z) > 120) continue;
      const level = Math.max(0, Math.round((this.body.y - f.y) / MARE_U));
      const levels = kind === 'foundation' || kind === 'ramp' ? [0] : [level, level + 1, level - 1].filter((l) => l >= 0 && l <= 12);
      const faces = kind === 'foundation' || kind === 'floor' ? [0] : kind === 'stairs' || kind === 'ramp' ? [((turn % 4) + 4) % 4] : [0, 1];
      for (let j = cj - 2; j <= cj + 2; j++)
        for (let i = ci - 2; i <= ci + 2; i++)
          for (const l of levels)
            for (const e of faces) {
              const spot = { kind, i, j, l, e };
              if (!this.stands(pieces, spot)) continue;
              const c = this.center(f, spot);
              const v = { x: c.x - o.x, y: c.y - o.y, z: c.z - o.z };
              const len = Math.hypot(v.x, v.y, v.z);
              if (len > BUILD_REACH) continue;
              const s = (v.x * dir.x + v.y * dir.y + v.z * dir.z) / (len || 1) - len * 0.012;
              if (s > score) {
                score = s;
                best = { frame: f, frameId: id, spot, ok: true };
              }
            }
    }
    if (best || kind !== 'foundation') return best;
    const y0 = yaw + (turn * Math.PI) / 8;
    const c = Math.cos(y0) * 1.5;
    const s = Math.sin(y0) * 1.5;
    const h = [[c + s, c - s], [s - c, s + c], [c - s, -s - c], [-c - s, s - c], [0, 0]].map(([x, z]) => this.map.height(aim.x + x, aim.z + z));
    const top = Math.max(...h);
    const ok = top - Math.min(...h) < 2.3 && !this.map.placeAt(aim.x, aim.z, 25) && Math.min(...h) > this.map.water(aim.x, aim.z) - 0.4;
    return { frame: { id: 0, x: aim.x, y: top + 0.15, z: aim.z, yaw: y0 }, frameId: null, spot: { kind, i: 0, j: 0, l: 0, e: 0 }, ok };
  }
}

export function buildAct(b: BuildSpot): MareAct {
  const { kind, i, j, l, e } = b.spot;
  return { t: 'build', kind, frame: b.frameId, x: b.frame.x, z: b.frame.z, yaw: b.frame.yaw, i, j, l, e };
}
