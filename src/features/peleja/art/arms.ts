import { Brush, C, mix, type Pt } from './brush';
import { strike, turn, type Move, type Pose } from './rig';

/** Armas: origem na mão, ponta para +x. */
export function sword(b: Brush, long = 46, blade: string = C.steel, hilt: string = C.gold) {
  b.line([[-9, 0], [4, 0]], 4, C.leather); // prettier-ignore
  b.poly([[6, -4], [long - 9, -3.4], [long, 0], [long - 9, 3.4], [6, 4]], blade); // prettier-ignore
  b.flat(() => b.line([[9, 0], [long - 10, 0]], 1.3, mix(blade, '#ffffff', 0.6))); // prettier-ignore
  b.line([[5, -9], [5, 9]], 4, hilt); // prettier-ignore
  b.oval(-11, 0, 3.4, 3.4, hilt);
}
export function spear(b: Brush, from = -34, to = 50) {
  b.line([[from, 0], [to, 0]], 4, C.wood); // prettier-ignore
  b.poly([[to - 3, -5.5], [to + 18, 0], [to - 3, 5.5], [to + 1, 0]], C.steel); // prettier-ignore
}
export function dagger(b: Brush, blade: string = C.steel) {
  b.poly([[4, -3.4], [22, -2], [27, 0], [22, 3], [4, 3.4]], blade); // prettier-ignore
  b.line([[4, -6], [4, 6]], 3, C.iron); // prettier-ignore
}
export function axe(b: Brush) {
  b.line([[-30, 0], [56, 0]], 6, C.wood); // prettier-ignore
  b.blob([[36, -4], [32, -28], [50, -38], [66, -26], [62, -4]], C.steel); // prettier-ignore
  b.blob([[38, 4], [34, 20], [48, 28], [62, 20], [60, 4]], C.steel); // prettier-ignore
  b.oval(48, 0, 7, 7, C.iron);
}
export function staff(b: Brush, orb: string, p: Pose, wood: string = C.wood) {
  b.line([[-46, 0], [34, 0]], 4.6, wood); // prettier-ignore
  b.line([[30, 0], [40, -12], [52, -9]], 4, wood); // prettier-ignore
  b.line([[30, 0], [40, 12], [52, 9]], 4, wood); // prettier-ignore
  const heat = p.k === 'hit' ? 1 - Math.abs(p.f - 0.5) * 1.6 : 0.15 + Math.sin(turn(p)) * 0.08;
  b.oval(46, 0, 7.5, 7.5, orb);
  b.glow(46, 0, 18 + Math.max(0, heat) * 24, orb, 0.75);
}
/** Arco na mão de apoio com a corda puxada até a outra. */
export function bow(b: Brush, move: Move, p: Pose, hand: Pt, wood: string = C.wood) {
  const s = strike(move, p);
  const drawn = p.k === 'hit' && p.f < 0.5;
  const [x, y] = hand;
  const pull: Pt = drawn ? s.hand : [x - 7, y];
  b.line([[x - 8, y - 32], [x + 9, y - 16], [x + 2, y], [x + 9, y + 16], [x - 8, y + 32]], 4.6, wood); // prettier-ignore
  b.flat(() => {
    b.line([[x - 8, y - 32], pull], 1.5, '#efe6d2');
    b.line([pull, [x - 8, y + 32]], 1.5, '#efe6d2');
  });
  if (drawn) {
    b.line([pull, [x + 20, y]], 2.4, C.wood); // prettier-ignore
    b.poly([[x + 18, y - 4], [x + 29, y], [x + 18, y + 4]], C.steel); // prettier-ignore
  }
}
export function shield(b: Brush, x: number, y: number, team: string, s = 1) {
  b.blob([[x - 14 * s, y - 20 * s], [x + 14 * s, y - 20 * s], [x + 16 * s, y + 2 * s], [x, y + 25 * s], [x - 16 * s, y + 2 * s]], C.gold); // prettier-ignore
  b.blob([[x - 11 * s, y - 16 * s], [x + 11 * s, y - 16 * s], [x + 12 * s, y + 1 * s], [x, y + 19 * s], [x - 12 * s, y + 1 * s]], team); // prettier-ignore
  b.flat(() => b.poly([[x, y - 11 * s], [x + 5 * s, y - 2 * s], [x, y + 9 * s], [x - 5 * s, y - 2 * s]], C.gold)); // prettier-ignore
}
export function belt(b: Brush, w = 14, fill: string = C.leather) {
  b.poly([[-w, -5], [w, -5], [w, 2], [-w, 2]], fill); // prettier-ignore
  b.oval(2, -1.5, 4, 4, C.gold);
}
/** Coroa assentada sobre a cabeça. */
export function crown(b: Brush, x: number, y: number, w: number, h: number, fill: string = C.gold, gem: string = C.blood) {
  b.poly([[x - w, y], [x - w - 2, y - h], [x - w * 0.45, y - h * 0.5], [x, y - h * 1.25], [x + w * 0.45, y - h * 0.5], [x + w + 2, y - h], [x + w, y]], fill); // prettier-ignore
  b.flat(() => {
    b.oval(x, y - h * 0.32, 2.4, 2.4, gem);
    b.oval(x - w * 0.6, y - h * 0.25, 1.6, 1.6, '#fff6d8');
    b.oval(x + w * 0.6, y - h * 0.25, 1.6, 1.6, '#fff6d8');
  });
}
/** Capuz que deixa o rosto na sombra. */
export function hood(b: Brush, cloth: string, eyes?: string) {
  b.blob([[-19, 6], [-20, -20], [-14, -37], [4, -39], [19, -27], [21, -8], [14, 6]], cloth); // prettier-ignore
  b.blob([[-5, -4], [-6, -20], [2, -28], [15, -25], [18, -12], [12, -1], [3, 1]], '#171020'); // prettier-ignore
  if (eyes)
    b.flat(() => {
      for (const x of [3, 12]) {
        b.oval(x, -14, 2.6, 2, eyes);
        b.glow(x, -14, 8, eyes, 0.8);
      }
    });
}
