import { REINOS_BUILDINGS, REINOS_PRODUCERS, REINOS_TROOP_IDS, reinosBuildCost, reinosCanPlace, reinosPending, type ReinosBuilding, type ReinosThemeId } from '@/contracts';
import { readQualityOverride, POWER_SAVE_QUALITY } from '@/features/game/scene3d/scene-prefs';
import { sfx } from '../audio';
import { duration, short } from '../format';
import { serverNow, useReinos } from '../store';
import { attachPointer } from './pointer';
import { Stage, type Piece } from './stage';

export const isLite = () => readQualityOverride() === POWER_SAVE_QUALITY;

/** Liga o palco a um canvas que ocupa o contêiner e roda o laço de desenho. */
export function runStage(canvas: HTMLCanvasElement, frame: (stage: Stage, dt: number) => void) {
  const stage = new Stage(canvas);
  stage.lite = isLite();
  const fit = () => stage.resize(canvas.clientWidth || 1, canvas.clientHeight || 1, stage.lite ? 1 : window.devicePixelRatio || 1);
  fit();
  stage.cam.zoom = Math.min(1, Math.max(0.55, canvas.clientWidth / 900));
  stage.cam.clamp();
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  let last = performance.now();
  let handle = 0;
  const loop = (now: number) => {
    handle = requestAnimationFrame(loop);
    // Economia de bateria: metade dos quadros.
    if (stage.lite && now - last < 30) return;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    frame(stage, dt);
    stage.frame(dt);
  };
  handle = requestAnimationFrame(loop);
  return {
    stage,
    stop() {
      cancelAnimationFrame(handle);
      observer.disconnect();
    },
  };
}

function toPiece(b: ReinosBuilding, now: number): Piece {
  const piece: Piece = { key: b.id, type: b.type, level: b.level, x: b.x, y: b.y };
  if (b.endsAt && b.endsAt > now) {
    const total = reinosBuildCost(b.type, b.level + 1).seconds * 1000;
    piece.work = { progress: Math.min(1, 1 - (b.endsAt - now) / Math.max(1, total)), label: duration(b.endsAt - now) };
  } else if (b.since !== undefined) {
    const producer = REINOS_PRODUCERS[b.type];
    // Só chama atenção quando vale a pena: 5 minutos de produção.
    if (producer && reinosPending(b.type, b.level, b.since, now) > 0 && now - b.since > 5 * 60_000) piece.ready = producer.resource;
  }
  return piece;
}

/** Minha vila: desenha o estado da loja e traduz toques em seleção, coleta e obra. */
export function mountVillage(canvas: HTMLCanvasElement): () => void {
  const store = useReinos;
  let tick = 1;
  let asked = 0;
  let source: unknown = null;

  const { stage, stop } = runStage(canvas, (s, dt) => {
    const { snap, placing, selected } = store.getState();
    s.selected = placing?.id ?? selected;
    tick += dt;
    if (snap && (tick > 0.5 || source !== snap)) {
      tick = 0;
      const now = serverNow();
      s.theme = snap.state.theme;
      s.pieces = snap.state.buildings.map((b) => toPiece(b, now));
      if (source !== snap) {
        const camps = snap.state.buildings.filter((b) => b.type === 'camp');
        const kinds = REINOS_TROOP_IDS.flatMap((id) => Array.from({ length: Math.min(5, snap.state.army[id] ?? 0) }, () => id));
        s.campers = camps.length === 0 ? [] : kinds.slice(0, 18).map((kind, i) => {
          const c = camps[i % camps.length];
          const a = i * 2.4;
          return { kind, x: c.x + 2 + Math.cos(a) * 1.2, y: c.y + 2 + Math.sin(a) * 1.2, seed: i * 1.7 };
        });
      }
      source = snap;
      // Algo ficou pronto: pede o estado novo ao servidor (uma vez por prazo).
      const due = [
        ...snap.state.buildings.map((b) => b.endsAt),
        snap.state.research?.endsAt,
        snap.state.headEndsAt,
        ...Object.values(snap.state.heroes).map((h) => h.endsAt),
        snap.lockedUntil,
      ].filter((t): t is number => !!t && t <= now && t > asked);
      if (due.length > 0) {
        asked = Math.max(...due);
        void store.getState().refresh();
      }
    }
    s.ghost = placing && snap ? { ...placing, ok: reinosCanPlace(snap.state.buildings, placing.type, placing.x, placing.y, placing.id ?? undefined) } : null;
  });

  let off = { x: 0, y: 0 };
  const moveGhost = (x: number, y: number) => {
    const { placing, place } = store.getState();
    if (placing && (placing.x !== x || placing.y !== y)) place({ ...placing, x, y });
  };
  const detach = attachPointer(canvas, stage, {
    grab(x, y) {
      const p = store.getState().placing;
      if (!p) return false;
      const s = REINOS_BUILDINGS[p.type].size;
      off = { x: x - p.x, y: y - p.y };
      return off.x > -1 && off.y > -1 && off.x < s + 1 && off.y < s + 1;
    },
    drag: (x, y) => moveGhost(Math.round(x - off.x), Math.round(y - off.y)),
    tap(x, y) {
      const { placing, snap, select, act } = store.getState();
      if (!snap) return;
      if (placing) {
        const half = REINOS_BUILDINGS[placing.type].size / 2;
        moveGhost(Math.round(x - half), Math.round(y - half));
        return;
      }
      const hit = stage.pick(x, y);
      if (hit?.ready) {
        const b = snap.state.buildings.find((o) => o.id === hit.key);
        const got = b?.since === undefined ? 0 : reinosPending(b.type, b.level, b.since, serverNow());
        const color = { amber: '#f5a623', sap: '#7ed957', moon: '#b9c4ff' }[hit.ready];
        const cx = hit.x + 1.5;
        void act('collect', { id: hit.key }).then((ok) => {
          if (!ok) return;
          sfx('coin');
          stage.float(cx, hit.y + 1.5, `+${short(got)}`, color);
          stage.burst(cx, hit.y + 1.5, color, 14, 2);
        });
        return;
      }
      sfx('tap');
      select(hit ? hit.key : null);
    },
  });
  return () => {
    detach();
    stop();
  };
}

/** Vila de outro jogador (só olhar). */
export function mountShowcase(canvas: HTMLCanvasElement, buildings: readonly { type: ReinosBuilding['type']; level: number; x: number; y: number }[], theme: ReinosThemeId): () => void {
  const { stage, stop } = runStage(canvas, () => {});
  stage.theme = theme;
  stage.pieces = buildings.map((b, key) => ({ key, type: b.type, level: b.level, x: b.x, y: b.y }));
  stage.cam.zoom = Math.max(0.45, Math.min(0.8, canvas.clientWidth / 1300));
  stage.cam.clamp();
  const detach = attachPointer(canvas, stage, {
    tap(x, y) {
      stage.selected = stage.pick(x, y)?.key ?? null;
    },
  });
  return () => {
    detach();
    stop();
  };
}
