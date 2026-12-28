import type { PelejaBodyId } from '@/contracts';
import { axe, belt, bow, crown, dagger, hood, shield, spear, staff, sword } from './arms';
import { C, mix, type Brush, type Pt } from './brush';
import { beast, face, human, limb, TAU, turn, type Draw, type Pose } from './rig';

type BodyArt = Exclude<PelejaBodyId, 'frasco' | 'raizes' | 'estrelas' | 'bencao'>;
/** Força do golpe: 0 fora dele, 1 no contato. */
const blow = (p: Pose) => (p.k === 'hit' ? Math.max(0, 1 - Math.abs(p.f - 0.5) * 2.4) : 0);
const hair = (b: Brush, fill: string, tail = 0) => {
  if (tail) b.blob([[-17, -26], [-6, -32], [-9, -4], [-14 - tail * 0.3, tail * 0.6], [-22 - tail * 0.4, tail], [-24, -6]], fill); // prettier-ignore
};
const fringe = (b: Brush, fill: string) => b.blob([[-18, -13], [-19, -28], [-6, -36], [10, -34], [18, -24], [15, -20], [6, -25], [-6, -23], [-11, -13]], fill); // prettier-ignore

const lancer: Draw = (b, team, p) =>
  human(b, {
    top: team, legs: C.cloak, sleeve: C.iron, glove: C.leather, move: 'thrust',
    chest: (d) => {
      d.poly([[-6, -33], [6, -33], [7, 10], [-7, 10]], C.bone); // prettier-ignore
      belt(d);
    },
    head: (d) => {
      face(d, { skin: C.tan, mouth: 'grim' });
      d.blob([[-18, -13], [-18, -30], [-6, -40], [10, -39], [19, -27], [20, -20], [-3, -21], [-8, -8]], C.steel); // prettier-ignore
      d.poly([[-21, -20], [23, -21], [23, -17], [-21, -16]], C.iron); // prettier-ignore
      d.poly([[8, -20], [13, -20], [12, -8], [9, -8]], C.steel); // prettier-ignore
    },
    weapon: (d) => spear(d),
    aside: (d, _, h) => shield(d, h[0], h[1] + 2, team, 0.86),
  }, p); // prettier-ignore

const huntress: Draw = (b, team, p) =>
  human(b, {
    top: C.moss, legs: '#5b4632', boots: '#4a2f20', sleeve: '#59754e', glove: C.leather, cape: team, bulk: 0.86, move: 'bow',
    chest: (d) => {
      belt(d, 13);
      d.line([[-11, -30], [11, -8]], 3.6, C.leather); // prettier-ignore
    },
    behind: (d) => {
      d.poly([[-20, -72], [-11, -76], [-3, -46], [-12, -43]], C.leather); // prettier-ignore
      for (const x of [-20, -15, -11]) d.line([[x, -73], [x - 4, -86]], 2.2, C.bone); // prettier-ignore
    },
    head: (d, q) => {
      hair(d, '#8c3f22', 16 + Math.sin(turn(q)) * 4);
      face(d, { iris: '#2f7a4a', lips: '#b4434a', brow: '#6a2c16' });
      fringe(d, '#a34a26');
      d.poly([[-15, -24], [17, -27], [17, -23], [-15, -20]], C.leaf); // prettier-ignore
    },
    aside: (d, q, h) => bow(d, 'bow', q, h),
  }, p); // prettier-ignore

const thief: Draw = (b, team, p) =>
  human(b, {
    top: C.cloak, legs: '#262038', boots: '#3a2a2a', glove: C.leather, cape: '#3d3856', bulk: 0.9, move: 'slash',
    chest: (d) => {
      belt(d, 14, C.blood);
      d.oval(-12, 6, 6, 7, C.leather);
    },
    head: (d) => {
      hood(d, '#4a4468', '#ffe27a');
      d.blob([[-8, -6], [16, -9], [18, 2], [2, 8], [-10, 4]], team); // prettier-ignore
    },
    weapon: (d) => dagger(d),
    aside: (d, _, h) => {
      d.c.save();
      d.c.translate(h[0], h[1]);
      d.c.rotate(-0.5);
      dagger(d);
      d.c.restore();
    },
  }, p); // prettier-ignore

const crow: Draw = (b, team, p) => {
  const { c } = b;
  const flap = Math.sin(turn(p) * (p.k === 'idle' ? 2 : 1));
  const dive = blow(p);
  c.save();
  c.translate(dive * 12, -46 + dive * 18 - flap * 3);
  c.rotate(dive * 0.5);
  const wing = (tone: string, dx: number) =>
    b.poly([[dx - 6, -8], [dx - 18, -22 - flap * 26], [dx - 52, -30 - flap * 44], [dx - 45, -16 - flap * 28], [dx - 48, -8 - flap * 22], [dx - 34, -4 - flap * 10], [dx - 33, 5 - flap * 4], [dx + 10, 6]], tone); // prettier-ignore
  wing('#17131f', 14);
  b.poly([[-22, 2], [-54, 10], [-44, 14], [-52, 22], [-18, 14]], '#1f1a2b'); // prettier-ignore
  b.blob([[-26, 0], [-4, -16], [22, -12], [26, 4], [6, 16], [-18, 12]], '#2b2540'); // prettier-ignore
  b.oval(27, -13, 13, 12, '#2f2946');
  b.poly([[36, -18], [58, -8], [36, -5]], '#d9a441'); // prettier-ignore
  b.flat(() => b.oval(31, -16, 3, 3, '#ff5340'));
  b.glow(31, -16, 9, '#ff5340', 0.7);
  b.poly([[14, -4], [24, -2], [20, 10], [10, 8]], team); // prettier-ignore
  wing('#3a3354', 6);
  for (const x of [0, 9]) b.line([[x, 13], [x + 5, 24 + dive * 4], [x + 11, 22 + dive * 6]], 2.6, '#d9a441'); // prettier-ignore
  c.restore();
};

const boar: Draw = (b, team, p) => {
  const { c } = b;
  const hit = blow(p);
  c.save();
  c.translate(hit * 14, 0);
  const rise = beast(b, { hide: '#6a4a3c', long: 40, back: 66, deep: 40, leg: 10 }, p, () => {
    b.blob([[-34, -72], [-6, -82], [22, -76], [26, -50], [0, -38], [-32, -44]], C.iron); // prettier-ignore
    b.dots([[-24, -62], [-8, -68], [10, -66], [-22, -50], [12, -50]], 2.4, C.steel); // prettier-ignore
    b.poly([[-14, -78], [4, -80], [6, -36], [-12, -38]], team); // prettier-ignore
    for (const x of [-26, -12, 2, 16]) b.poly([[x, -74], [x + 5, -94], [x + 11, -74]], C.steel); // prettier-ignore
  });
  c.save();
  c.translate(38, -52 - rise);
  c.rotate(p.k === 'hit' ? (p.f < 0.5 ? 0.5 * p.f * 2 : 0.5 - (p.f - 0.5) * 2.4) * 0.8 : 0);
  b.blob([[-12, -22], [12, -26], [30, -8], [36, 8], [24, 18], [-8, 16]], '#7a5646'); // prettier-ignore
  b.blob([[-10, -26], [10, -30], [24, -10], [6, -4], [-10, -8]], C.steel); // prettier-ignore
  b.oval(35, 6, 6, 8, '#c98a7c');
  b.dots([[35, 3], [36, 9]], 1.5, '#4a2520'); // prettier-ignore
  b.blob([[16, 12], [26, 10], [36, -8], [32, 14], [22, 20]], C.bone); // prettier-ignore
  b.flat(() => b.oval(13, -9, 2.8, 2.8, '#ffcf3f'));
  b.poly([[-8, -24], [-4, -40], [6, -27]], '#5b3f34'); // prettier-ignore
  c.restore();
  c.restore();
};

const headsman: Draw = (b, team, p) =>
  human(b, {
    skin: C.tan, top: '#4b3442', legs: '#2b2433', boots: '#241c22', sleeve: C.tan, glove: C.leather, bulk: 1.38, move: 'smash',
    chest: (d) => {
      d.poly([[-8, -34], [9, -34], [11, 14], [-10, 14]], team); // prettier-ignore
      d.line([[-15, -30], [13, -4]], 4.5, C.leather); // prettier-ignore
      belt(d, 15);
    },
    head: (d) => {
      d.blob([[-21, 8], [-19, -18], [-11, -36], [6, -38], [20, -24], [20, -2], [12, 9]], '#231b2b'); // prettier-ignore
      d.flat(() => {
        for (const x of [3, 13]) d.oval(x, -16, 3.4, 2.6, C.white);
        for (const x of [4, 14]) d.oval(x, -16, 1.5, 1.7, C.blood);
      });
      d.line([[-2, -22], [18, -21]], 2, '#4a3c56'); // prettier-ignore
    },
    weapon: (d) => axe(d),
  }, p); // prettier-ignore

const horseHead = (b: Brush, x: number, y: number, hide: string, mane: string, armor: string | null, tilt: number) => {
  const { c } = b;
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  b.blob([[-18, 14], [-8, -18], [8, -36], [22, -30], [16, -6], [8, 18]], hide); // prettier-ignore
  b.blob([[6, -42], [22, -40], [42, -20], [42, -10], [30, -9], [12, -20]], hide); // prettier-ignore
  b.blob([[-20, 10], [-14, -22], [2, -46], [8, -40], [-4, -16], [-8, 12]], mane); // prettier-ignore
  b.poly([[4, -40], [8, -55], [15, -40]], hide); // prettier-ignore
  if (armor) b.blob([[9, -43], [22, -41], [38, -23], [28, -20], [14, -28]], armor); // prettier-ignore
  b.flat(() => b.oval(20, -31, 2.4, 2.8, '#1a1016'));
  b.line([[34, -12], [14, -14], [2, 6]], 2, C.leather); // prettier-ignore
  c.restore();
};
const knight: Draw = (b, team, p) => {
  const { c } = b;
  const run = p.k === 'walk';
  c.save();
  c.translate(-6 + blow(p) * 10, 0);
  const a = turn(p);
  b.blob([[-46, -58], [-60, -50 + Math.sin(a) * 5], [-66, -22 + Math.sin(a) * 8], [-54, -30], [-42, -44]], '#2c2230'); // prettier-ignore
  horseHead(b, 44, -58, '#7d5842', '#2c2230', C.steel, run ? Math.sin(a) * 0.09 : 0);
  const rise = beast(b, { hide: '#7d5842', long: 42, back: 66, deep: 32, leg: 9 }, p, () => {
    b.blob([[-46, -68], [10, -72], [38, -66], [44, -40], [30, -26], [8, -34], [-14, -24], [-34, -34], [-48, -28]], team); // prettier-ignore
    b.dots([[-32, -48], [-8, -50], [18, -50]], 4, C.gold); // prettier-ignore
  });
  c.translate(-6, -32 - rise);
  human(b, {
    top: C.steel, legs: C.iron, boots: C.iron, sleeve: C.steel, glove: C.iron, cape: team, move: 'thrust', seated: true,
    chest: (d) => d.poly([[-7, -32], [8, -32], [9, 4], [-8, 4]], team), // prettier-ignore
    head: (d, q) => {
      const w = Math.sin(turn(q)) * 4;
      d.blob([[-4, -34], [-14, -52 + w], [-32, -50 + w], [-38, -34 + w], [-24, -38], [-12, -30]], team); // prettier-ignore
      d.blob([[-17, 4], [-18, -22], [-8, -38], [8, -38], [20, -24], [21, -6], [12, 5]], C.steel); // prettier-ignore
      d.poly([[-2, -22], [21, -21], [20, -14], [-2, -15]], '#14101c'); // prettier-ignore
      for (const x of [6, 11, 16]) d.line([[x, -8], [x, -2]], 1.6); // prettier-ignore
      d.line([[8, -38], [9, -23]], 3, C.gold); // prettier-ignore
    },
    weapon: (d, q) => {
      d.c.rotate(q.k === 'hit' ? 0 : run ? 1.05 : 0.55);
      d.poly([[-24, -4], [8, -5], [72, -1.5], [72, 1.5], [8, 5], [-24, 4]], C.bone); // prettier-ignore
      for (const x of [16, 34, 52]) d.flat(() => d.poly([[x, -4], [x + 8, -3.4], [x + 14, 3], [x + 6, 4]], team)); // prettier-ignore
      d.poly([[5, -11], [13, 0], [5, 11]], C.steel); // prettier-ignore
    },
    aside: (d, _, h) => shield(d, h[0] + 2, h[1], team, 0.8),
  }, { k: p.k === 'hit' ? 'hit' : 'idle', f: p.f }); // prettier-ignore
  c.restore();
};

const count: Draw = (b, team, p) =>
  human(b, {
    skin: C.pale, top: '#2a2233', legs: '#1d1826', boots: '#15101c', sleeve: '#2a2233', cape: '#8d1530', move: 'claw',
    behind: (d) => d.blob([[-22, -58], [-26, -96], [-6, -78], [12, -78], [26, -92], [22, -60]], '#8d1530'), // prettier-ignore
    chest: (d) => {
      d.poly([[-5, -36], [9, -36], [6, -6], [-2, -6]], C.bone); // prettier-ignore
      d.poly([[-2, -34], [6, -34], [4, -14], [2, -10], [0, -14]], team); // prettier-ignore
      d.oval(2, -32, 3.6, 3.6, C.gold);
    },
    head: (d) => {
      face(d, { skin: C.pale, iris: '#d6182c', mouth: 'grin', brow: '#1b1420' });
      d.blob([[-18, -8], [-19, -28], [-6, -37], [10, -35], [17, -27], [10, -28], [6, -22], [0, -28], [-9, -22], [-12, -8]], '#1b1420'); // prettier-ignore
      d.flat(() => {
        d.poly([[4, -6], [6.5, -6], [5.2, -1]], '#ffffff'); // prettier-ignore
        d.poly([[9, -6], [11.5, -6], [10.2, -1]], '#ffffff'); // prettier-ignore
      });
      d.poly([[-17, -14], [-25, -21], [-15, -20]], C.pale); // prettier-ignore
    },
    weapon: (d) => {
      for (const y of [-5, 0, 5]) d.line([[2, y], [13, y * 1.5]], 2, C.bone); // prettier-ignore
      if (p.k === 'hit') d.glow(8, 0, 26, '#ff2f4f', blow(p));
    },
  }, p); // prettier-ignore

const ballista: Draw = (b, team, p) => {
  const { c } = b;
  const kick = p.k === 'hit' && p.f >= 0.5 ? Math.sin((p.f - 0.5) * TAU) * 9 : 0;
  const load = p.k === 'hit' ? (p.f < 0.5 ? p.f * 2 : 0) : 0.35;
  b.line([[-30, -4], [0, -44]], 9, C.wood); // prettier-ignore
  b.line([[32, -4], [2, -44]], 9, C.wood); // prettier-ignore
  b.line([[-36, -4], [38, -4]], 8, C.wood); // prettier-ignore
  for (const x of [-28, 30]) {
    b.oval(x, -10, 13, 13, C.leather);
    b.oval(x, -10, 5, 5, C.iron);
  }
  c.save();
  c.translate(-kick, -58);
  c.rotate(-0.14);
  b.line([[-46, 0], [46, 0]], 12, C.wood); // prettier-ignore
  b.poly([[-30, 4], [-4, 4], [-10, 34], [-17, 26], [-24, 34]], team); // prettier-ignore
  const back = 30 - load * 48;
  b.line([[30, -4], [40, -30], [20 - load * 12, -46]], 7, C.iron); // prettier-ignore
  b.line([[30, 4], [40, 24], [20 - load * 12, 38]], 7, C.iron); // prettier-ignore
  b.flat(() => {
    b.line([[20 - load * 12, -46], [back, -2]], 2, C.bone); // prettier-ignore
    b.line([[back, -2], [20 - load * 12, 38]], 2, C.bone); // prettier-ignore
  });
  if (p.k !== 'hit' || p.f < 0.5) {
    b.line([[back, -4], [58, -4]], 5, C.bone); // prettier-ignore
    b.poly([[54, -12], [76, -4], [54, 4]], C.steel); // prettier-ignore
  }
  b.oval(-40, 0, 9, 9, C.gold);
  c.restore();
};

const tavern: Draw = (b, team, p) => {
  const a = turn(p);
  b.poly([[-52, 0], [-50, -54], [50, -54], [52, 0]], '#c9a878'); // prettier-ignore
  for (const x of [-50, -22, 24, 50]) b.line([[x, -2], [x, -54]], 6, C.wood); // prettier-ignore
  b.line([[-50, -30], [-24, -52]], 5, C.wood); // prettier-ignore
  b.poly([[28, -98], [42, -98], [42, -124], [28, -124]], C.stone); // prettier-ignore
  b.flat(() => {
    for (let i = 0; i < 3; i++) {
      const t = (p.f + i / 3) % 1;
      b.oval(35 + Math.sin(t * 5 + i) * 6, -128 - t * 34, 6 + t * 8, 5 + t * 7, `rgba(200,195,215,${(1 - t) * 0.5})`);
    }
  });
  b.poly([[-66, -48], [-40, -106], [40, -106], [66, -48]], '#6d3b34'); // prettier-ignore
  for (const y of [-64, -80, -94]) b.flat(() => b.line([[-58 + (y + 48) * -0.44, y], [58 - (y + 48) * -0.44, y]], 2, '#472420')); // prettier-ignore
  b.blob([[-13, 0], [-13, -30], [0, -42], [13, -30], [13, 0]], '#2a1a1e'); // prettier-ignore
  b.glow(0, -14, 24, '#ffb14a', 0.55 + Math.sin(a) * 0.1);
  for (const x of [-37, 37]) {
    b.poly([[x - 8, -20], [x - 8, -40], [x + 8, -40], [x + 8, -20]], '#ffcf6b'); // prettier-ignore
    b.line([[x, -20], [x, -40]], 2); // prettier-ignore
    b.glow(x, -30, 20, '#ffb14a', 0.5);
  }
  b.line([[50, -62], [78, -62]], 4, C.iron); // prettier-ignore
  b.c.save();
  b.c.translate(68, -60);
  b.c.rotate(Math.sin(a) * 0.12);
  b.poly([[-13, 2], [13, 2], [13, 26], [0, 32], [-13, 26]], team); // prettier-ignore
  b.poly([[-5, 9], [4, 9], [4, 22], [-5, 22]], C.gold); // prettier-ignore
  b.c.restore();
};

const corsair: Draw = (b, team, p) =>
  human(b, {
    skin: C.tan, top: '#7a2436', legs: '#3b3a55', boots: '#2b1d1a', sleeve: C.bone, bulk: 0.94, move: 'slash',
    chest: (d) => {
      d.poly([[-3, -35], [8, -35], [6, -6], [0, -6]], C.bone); // prettier-ignore
      d.poly([[-14, -8], [14, -9], [14, 1], [-14, 2]], team); // prettier-ignore
      d.blob([[-14, 0], [-4, 0], [-14, 20], [-22, 16]], team); // prettier-ignore
      d.oval(3, -3, 4, 4, C.gold);
    },
    head: (d, q) => {
      hair(d, '#241a2e', 20 + Math.sin(turn(q)) * 5);
      face(d, { skin: C.tan, lips: '#c03a46', mouth: 'calm', iris: '#2f8f9a' });
      d.flat(() => d.oval(1.8, -15, 4.6, 4.4, '#15101c'));
      d.line([[-16, -20], [16, -21]], 2); // prettier-ignore
      d.blob([[-30, -24], [-18, -34], [-10, -48], [8, -50], [18, -36], [32, -28], [16, -27], [0, -30], [-16, -24]], '#2c2540'); // prettier-ignore
      d.line([[-26, -26], [-14, -33], [2, -34], [18, -31], [28, -28]], 2.4, C.gold); // prettier-ignore
      d.blob([[-8, -46], [-24, -60], [-34, -52], [-22, -46], [-12, -38]], team); // prettier-ignore
    },
    weapon: (d) => {
      d.blob([[4, -4], [26, -5], [46, -18], [40, -2], [24, 5], [4, 4]], C.steel); // prettier-ignore
      d.oval(3, 0, 5, 8, C.gold);
    },
  }, p); // prettier-ignore

const dancer: Draw = (b, team, p) =>
  human(b, {
    skin: C.dark, top: team, legs: '#e6cf9a', boots: C.gold, sleeve: C.dark, bulk: 0.86, move: 'spin',
    chest: (d) => {
      d.blob([[-14, -14], [14, -14], [13, -2], [-13, -2]], C.dark); // prettier-ignore
      const s = Math.sin(turn(p)) * 5;
      d.poly([[-14, -5], [14, -5], [20 + s, 18], [8, 12], [2, 22], [-6, 12], [-20 + s, 18]], C.gold); // prettier-ignore
    },
    head: (d, q) => {
      const s = Math.sin(turn(q)) * 5 - (q.k === 'hit' ? 14 : 0);
      d.blob([[-12, -34], [-20, -44], [-34, -38 + s], [-44, -14 + s], [-34, -20 + s], [-22, -30]], '#1d1524'); // prettier-ignore
      face(d, { skin: C.dark, lips: '#e0566a', iris: '#c98a1c' });
      fringe(d, '#1d1524');
      d.poly([[-16, -24], [18, -26], [18, -22], [-16, -20]], C.gold); // prettier-ignore
      d.flat(() => d.oval(5, -24, 2.6, 2.6, '#3fd0c0'));
      d.blob([[-6, -9], [15, -10], [15, 0], [4, 5], [-6, 0]], mix(team, '#ffffff', 0.35)); // prettier-ignore
    },
    weapon: (d) => sword(d, 42),
    aside: (d, _, h) => {
      d.c.save();
      d.c.translate(h[0], h[1]);
      d.c.rotate(Math.PI + 0.35);
      sword(d, 42);
      d.c.restore();
    },
  }, p); // prettier-ignore

const thiefKing: Draw = (b, team, p) =>
  human(b, {
    top: '#3d2f2a', legs: '#2c2733', boots: '#1d1618', glove: C.leather, cape: '#1f4a3c', move: 'bow',
    chest: (d) => {
      d.poly([[-6, -34], [8, -34], [10, 8], [-8, 8]], team); // prettier-ignore
      belt(d);
      for (const x of [-9, 11]) d.oval(x, 5, 4, 5, C.gold);
    },
    head: (d) => {
      hood(d, '#28604d', '#8dffb0');
      crown(d, -1, -33, 13, 11);
    },
    aside: (d, q, h) => {
      const armed = q.k !== 'hit' || q.f < 0.5;
      d.c.save();
      d.c.translate(h[0] - 6, h[1] + (q.k === 'hit' ? 0 : 6));
      d.c.rotate(q.k === 'hit' ? 0 : 0.25);
      d.line([[-24, 2], [22, 0]], 6, C.wood); // prettier-ignore
      d.line([[12, -22], [24, -10], [24, 10], [12, 22]], 4.6, C.steel); // prettier-ignore
      d.flat(() => {
        const x = armed ? -8 : 12;
        d.line([[12, -22], [x, 0]], 1.5, C.bone); // prettier-ignore
        d.line([[x, 0], [12, 22]], 1.5, C.bone); // prettier-ignore
      });
      if (armed) d.poly([[-8, -1.5], [28, -1.5], [36, 0], [28, 2.5], [-8, 2.5]], C.gold); // prettier-ignore
      d.c.restore();
    },
  }, p); // prettier-ignore

const werewolf: Draw = (b, team, p) => {
  const tail = Math.sin(turn(p)) * 6;
  b.blob([[-12, -38], [-32, -40 + tail], [-50, -26 + tail], [-44, -16 + tail], [-26, -24], [-10, -28]], '#4d4353'); // prettier-ignore
  human(b, {
    skin: C.fur, top: '#5d5265', legs: '#4a4052', boots: '#4a4052', sleeve: '#5d5265', glove: '#3c3344', bulk: 1.2, move: 'claw',
    chest: (d) => {
      d.blob([[-7, -32], [9, -32], [10, -8], [1, -2], [-7, -10]], '#94879a'); // prettier-ignore
      d.poly([[-15, -6], [15, -6], [18, 10], [8, 6], [2, 14], [-6, 6], [-16, 12]], team); // prettier-ignore
    },
    head: (d, q) => {
      const open = q.k === 'hit' ? 7 : 1;
      d.blob([[-24, 4], [-24, -20], [-10, -36], [10, -34], [18, -20], [10, 2], [-6, 8]], '#5d5265'); // prettier-ignore
      d.poly([[-14, -28], [-16, -50], [0, -34]], '#5d5265'); // prettier-ignore
      d.poly([[2, -33], [8, -52], [15, -30]], '#6c6074'); // prettier-ignore
      d.blob([[6, -8 + open], [34, -9 + open], [30, -1 + open], [8, 2 + open]], '#4a4052'); // prettier-ignore
      d.blob([[4, -22], [20, -22], [40, -15], [38, -7], [8, -6]], '#766a7e'); // prettier-ignore
      d.flat(() => {
        for (const x of [14, 21, 28, 34]) d.poly([[x, -8], [x + 4, -8], [x + 2, -2]], '#ffffff'); // prettier-ignore
        d.oval(39, -14, 3.4, 3, '#15101c');
        d.oval(9, -20, 3, 2.4, '#ffd23f');
      });
      d.glow(9, -20, 11, '#ffb02f', 0.8);
    },
    weapon: (d) => {
      for (const y of [-6, 0, 6]) d.poly([[3, y - 2], [18, y * 1.7], [3, y + 2]], C.bone); // prettier-ignore
    },
  }, p); // prettier-ignore
};

const stag = (b: Brush, team: string, p: Pose, rider: boolean) => {
  const { c } = b;
  const a = turn(p);
  const nod = p.k === 'walk' ? Math.sin(a) * 0.08 : !rider && p.k === 'hit' ? blow(p) * 0.7 : 0;
  c.save();
  c.translate(38, -62);
  c.rotate(nod);
  const horn = (dx: number, tone: string) => {
    b.line([[dx, -46], [dx - 8, -66], [dx + 4, -88]], 4, tone); // prettier-ignore
    b.line([[dx - 5, -62], [dx - 20, -76]], 3.2, tone); // prettier-ignore
    b.line([[dx - 2, -74], [dx + 14, -84]], 3.2, tone); // prettier-ignore
  };
  horn(20, '#c8a860');
  b.blob([[-16, 14], [-8, -18], [6, -36], [18, -28], [12, -4], [6, 18]], '#f0ebe4'); // prettier-ignore
  b.blob([[4, -44], [18, -44], [36, -26], [35, -17], [24, -16], [8, -24]], '#fbf7f0'); // prettier-ignore
  b.poly([[2, -40], [-12, -48], [4, -34]], '#e0d6cc'); // prettier-ignore
  horn(10, C.gold);
  b.flat(() => {
    b.oval(18, -34, 2.6, 3, rider ? '#3a2a4a' : '#5fd0ff');
    b.oval(35, -22, 2.6, 2.4, '#5a4650');
  });
  if (!rider) b.glow(18, -34, 12, '#5fd0ff', 0.8);
  b.poly([[-12, 0], [8, 6], [6, 14], [-14, 10]], team); // prettier-ignore
  b.oval(0, 12, 4, 4, C.gold);
  c.restore();
  b.blob([[-44, -60], [-56, -62], [-54, -48], [-44, -48]], '#ffffff'); // prettier-ignore
  return beast(b, { hide: '#efe9e2', long: 36, back: 62, deep: 27, leg: 6.6, hoof: C.gold }, p, () => {
    b.blob([[-24, -66], [16, -68], [18, -46], [-4, -36], [-26, -46]], team); // prettier-ignore
    b.dots([[-16, -48], [-2, -44], [10, -50]], 2.6, C.gold); // prettier-ignore
  });
};
const princess: Draw = (b, team, p) => {
  const { c } = b;
  c.save();
  c.translate(-6, 0);
  const rise = stag(b, team, p, true);
  c.translate(-8, -28 - rise);
  human(b, {
    top: '#b9d7f2', robe: undefined, legs: '#dbe8f5', boots: C.gold, sleeve: '#dbe8f5', cape: team, bulk: 0.86, move: 'bow', seated: true,
    chest: (d) => {
      d.poly([[-13, -6], [13, -6], [13, 0], [-13, 0]], C.gold); // prettier-ignore
      d.poly([[-4, -34], [7, -34], [4, -14], [0, -14]], C.gold); // prettier-ignore
    },
    head: (d, q) => {
      hair(d, '#f3d27a', 26 + Math.sin(turn(q)) * 5);
      face(d, { skin: '#f2c6a2', iris: '#3f7fd0', lips: '#cf4a5c', brow: '#a57a30' });
      fringe(d, '#f7dc8c');
      crown(d, 0, -30, 12, 11, C.gold, '#4fb4ff');
    },
    aside: (d, q, h) => bow(d, 'bow', q, h, C.gold),
  }, { k: p.k === 'hit' ? 'hit' : 'idle', f: p.f }); // prettier-ignore
  c.restore();
};

const brazier: Draw = (b, team, p) => {
  const a = turn(p);
  b.poly([[-46, 0], [-38, -15], [38, -15], [46, 0]], C.stone); // prettier-ignore
  b.poly([[-28, -15], [-20, -44], [20, -44], [28, -15]], mix(C.stone, '#2b2547', 0.3)); // prettier-ignore
  b.poly([[-10, -18], [-8, -40], [8, -40], [10, -18]], team); // prettier-ignore
  b.flat(() => b.line([[0, -22], [-5, -30], [4, -31], [0, -38]], 2.4, '#ffe9a8')); // prettier-ignore
  b.glow(0, -30, 20, '#ff9a3c', 0.6);
  b.flame(0, -56, 62, 62, a);
  b.flame(-18, -54, 26, 34, a + 2);
  b.flame(19, -54, 26, 32, a + 4);
  b.blob([[-46, -64], [46, -64], [36, -46], [18, -40], [-18, -40], [-36, -46]], C.iron); // prettier-ignore
  for (const x of [-38, -13, 13, 38]) b.poly([[x - 5, -62], [x, -76], [x + 5, -62]], C.iron); // prettier-ignore
  b.glow(0, -84, 60, '#ff7a24', 0.5 + Math.sin(a) * 0.08);
};

const gargoyle: Draw = (b, team, p) => {
  const { c } = b;
  const a = turn(p);
  const leap = p.k === 'walk' ? Math.abs(Math.sin(a / 2)) * 24 : blow(p) * -4;
  const flap = p.k === 'walk' ? Math.cos(a) : Math.sin(a) * 0.25;
  const rock = '#7f8799';
  c.save();
  c.translate(blow(p) * 10, -Math.max(0, leap));
  const wing = (dx: number, tone: string) =>
    b.poly([[dx, -56], [dx - 18, -92 - flap * 12], [dx - 52, -96 - flap * 22], [dx - 44, -74 - flap * 12], [dx - 50, -58 - flap * 6], [dx - 32, -58], [dx - 28, -42], [dx - 6, -40]], tone); // prettier-ignore
  wing(10, '#5b6277');
  human(b, {
    skin: rock, top: rock, legs: mix(rock, '#1a1630', 0.25), boots: mix(rock, '#1a1630', 0.3), sleeve: rock, bulk: 1.1, move: 'claw',
    chest: (d) => {
      d.poly([[-15, -6], [15, -6], [9, 12], [0, 6], [-9, 12]], team); // prettier-ignore
      d.flat(() => d.line([[-8, -30], [-2, -22], [-7, -14]], 1.8, '#4a5164')); // prettier-ignore
    },
    head: (d) => {
      d.blob([[-17, 2], [-18, -22], [-6, -34], [10, -32], [20, -20], [18, -4], [6, 5]], rock); // prettier-ignore
      d.poly([[-12, -26], [-24, -46], [-2, -32]], '#5b6277'); // prettier-ignore
      d.poly([[6, -31], [14, -50], [15, -26]], '#5b6277'); // prettier-ignore
      d.flat(() => {
        for (const x of [3, 13]) d.oval(x, -17, 3, 2.4, '#7dffe0');
        d.poly([[2, -5], [6, -5], [4, -11]], C.white); // prettier-ignore
        d.poly([[11, -5], [15, -5], [13, -11]], C.white); // prettier-ignore
      });
      d.line([[0, -5], [17, -6]], 2); // prettier-ignore
      d.glow(8, -17, 14, '#40ffd0', 0.7);
    },
    weapon: (d) => {
      for (const y of [-6, 0, 6]) d.poly([[3, y - 2], [15, y * 1.6], [3, y + 2]], C.bone); // prettier-ignore
    },
  }, p.k === 'walk' ? { k: 'idle', f: p.f } : p); // prettier-ignore
  wing(-4, '#8b93a8');
  c.restore();
};

const dragon: Draw = (b, team, p) => {
  const { c } = b;
  const a = turn(p);
  const hide = '#5a4a5e';
  const flap = p.k === 'walk' ? Math.sin(a) * 9 : Math.sin(a) * 4;
  const lunge = p.k === 'hit' ? (p.f < 0.5 ? -p.f * 2 : 1 - (p.f - 0.5) * 2) : 0;
  const wave = Math.sin(a) * 7;
  c.save();
  c.translate(-15, 0);
  c.scale(0.94, 0.94);
  b.line([[-32, -44], [-58, -36], [-76, -20 + wave], [-92, -34 + wave]], 11, hide); // prettier-ignore
  b.poly([[-88, -34 + wave], [-104, -44 + wave], [-96, -26 + wave]], C.fire); // prettier-ignore
  const wing = (dx: number, tone: string, skin: string) => {
    b.poly([[dx, -66], [dx - 22, -112 - flap], [dx - 66, -122 - flap * 1.6], [dx - 58, -96 - flap], [dx - 72, -82 - flap], [dx - 48, -78], [dx - 48, -58], [dx - 12, -52]], skin); // prettier-ignore
    b.line([[dx, -64], [dx - 22, -112 - flap], [dx - 66, -122 - flap * 1.6]], 5, tone); // prettier-ignore
    b.line([[dx - 22, -112 - flap], [dx - 48, -78]], 3, tone); // prettier-ignore
  };
  wing(22, '#3b2f42', '#6e2330');
  const rise = beast(b, { hide, long: 38, back: 66, deep: 38, leg: 11, hoof: C.black }, p, () => {
    b.blob([[-26, -34], [24, -40], [34, -28], [6, -22], [-24, -24]], '#c08a58'); // prettier-ignore
    b.poly([[-10, -76], [10, -76], [12, -40], [2, -34], [-10, -40]], team); // prettier-ignore
    b.flat(() => b.dots([[-24, -50], [22, -52], [-18, -38]], 3, C.fire)); // prettier-ignore
  });
  wing(4, '#4a3b50', '#8f2f38');
  c.save();
  c.translate(34 + lunge * 9, -62 - rise);
  b.line([[-4, 6], [14, -8], [16, -30 + lunge * 8], [24 + lunge * 8, -42 + lunge * 14]], 17, hide); // prettier-ignore
  for (const [x, y] of [[4, -10], [6, -24], [10, -38]] as Pt[]) b.poly([[x - 5, y + 4], [x - 13, y - 6], [x + 2, y - 5]], C.fire); // prettier-ignore
  c.translate(26 + lunge * 9, -48 + lunge * 15);
  c.rotate(lunge * 0.18);
  const jaw = p.k === 'hit' && p.f > 0.35 && p.f < 0.85 ? 10 : 2;
  b.blob([[0, 2], [26, 2 + jaw], [30, 7 + jaw], [6, 14 + jaw * 0.4]], '#4a3b4e'); // prettier-ignore
  b.blob([[-12, -10], [6, -18], [22, -10], [40, -6], [40, 3], [8, 6], [-10, 6]], hide); // prettier-ignore
  b.poly([[-6, -14], [-28, -30], [4, -18]], C.bone); // prettier-ignore
  b.poly([[-10, -6], [-32, -14], [-6, 2]], C.bone); // prettier-ignore
  b.flat(() => {
    for (const x of [16, 24, 32]) b.poly([[x, 3], [x + 4, 3], [x + 2, 8]], '#ffffff'); // prettier-ignore
    b.oval(11, -9, 3.4, 2.8, '#ffd23f');
    b.oval(12, -9, 1, 2.6, '#1a0f14');
  });
  b.glow(11, -9, 11, '#ff9a2f', 0.7);
  if (p.k === 'hit' && p.f > 0.42 && p.f < 0.9) {
    b.flame(38, 12, 14, 12, a * 2);
    b.glow(46, 8, 34, C.fire, blow(p) + 0.2);
  }
  c.restore();
  c.restore();
};

const mage = (hat: (b: Brush) => void, beard: string | null) => (d: Brush) => {
  if (beard) face(d, { iris: '#3a5fc0', brow: beard, mouth: 'none' });
  if (beard) d.blob([[-9, -8], [2, -11], [15, -8], [15, 8], [8, 30], [2, 38], [-3, 24], [-9, 8]], beard); // prettier-ignore
  hat(d);
};
const pyromancer: Draw = (b, team, p) => {
  human(b, {
    top: '#8f2a1f', robe: '#a83524', boots: '#3a1c18', sleeve: '#8f2a1f', cape: team, bulk: 0.95, move: 'throw',
    chest: (d) => {
      belt(d, 13, C.gold);
      d.poly([[-4, 2], [6, 2], [8, 30], [-6, 30]], team); // prettier-ignore
      d.flat(() => d.flame(1, 26, 9, 14, 0, [C.flame, '#fff3c4']));
    },
    head: (d, q) => {
      face(d, { skin: C.tan, iris: '#ff8a1f', mouth: 'grin', brow: '#c04a16' });
      d.flame(0, -24, 38, 30, turn(q));
      d.flame(-13, -22, 18, 18, turn(q) + 2);
      d.poly([[-16, -22], [18, -25], [18, -20], [-16, -17]], C.gold); // prettier-ignore
      d.glow(0, -38, 26, C.fire, 0.45);
    },
    weapon: (d, q) => {
      if (q.k === 'hit' && q.f >= 0.5) return;
      const s = q.k === 'hit' ? 1 + q.f * 1.6 : 0.75;
      d.flame(0, 2, 20 * s, 24 * s, turn(q) * 2);
      d.glow(0, -8, 28 * s, C.fire, 0.8);
    },
    aside: (d, q, h) => {
      d.flame(h[0], h[1] - 2, 15, 18, turn(q) * 2 + 2);
      d.glow(h[0], h[1] - 8, 18, C.fire, 0.6);
    },
  }, p); // prettier-ignore
};
const archmage: Draw = (b, team, p) =>
  human(b, {
    top: '#3b3f8f', robe: '#474ca8', boots: '#2b2547', sleeve: '#5a5fc0', cape: team, move: 'cast',
    chest: (d) => {
      belt(d, 14, C.gold);
      d.flat(() => d.dots([[-12, 18], [10, 24], [-4, 30], [14, 10]], 1.9, '#ffe9a8')); // prettier-ignore
    },
    head: mage((d) => {
      d.blob([[-14, -26], [-14, -48], [-26, -66], [-8, -62], [6, -50], [16, -28]], '#474ca8'); // prettier-ignore
      d.oval(1, -26, 27, 6.4, '#5a5fc0', -0.05);
      d.poly([[-14, -34], [15, -36], [16, -29], [-14, -28]], C.gold); // prettier-ignore
      d.flat(() => d.dots([[-10, -48], [2, -44]], 1.8, '#ffe9a8')); // prettier-ignore
    }, '#eef0f7'),
    weapon: (d, q) => staff(d, C.arcane, q),
    aside: (d, q, h) => d.glow(h[0], h[1], 14 + blow(q) * 18, C.arcane, 0.6 + blow(q) * 0.4),
  }, p); // prettier-ignore

const frostWitch: Draw = (b, team, p) =>
  human(b, {
    skin: '#c7dcec', top: '#3f6d99', robe: '#578bb8', boots: '#2b3e5c', sleeve: '#a9d3ec', cape: '#e8f4fb', bulk: 0.88, move: 'cast',
    chest: (d) => {
      d.poly([[-13, -7], [13, -7], [13, -1], [-13, -1]], team); // prettier-ignore
      d.poly([[-3, 0], [6, 0], [9, 28], [-6, 28]], team); // prettier-ignore
      d.poly([[2, -30], [7, -23], [2, -15], [-3, -23]], C.frost); // prettier-ignore
    },
    head: (d, q) => {
      const s = Math.sin(turn(q)) * 4;
      d.blob([[-17, -26], [-4, -33], [-8, -4], [-14, 26 + s], [-24, 38 + s], [-30, 16 + s], [-25, -8]], '#eef7fd'); // prettier-ignore
      face(d, { skin: '#c7dcec', iris: '#1f9ae0', lips: '#5a6fc0', brow: '#9fc0d6', mouth: 'grim' });
      fringe(d, '#ffffff');
      for (const [x, h] of [[-12, 14], [-5, 20], [3, 26], [11, 19], [17, 12]] as Pt[]) d.poly([[x - 4, -26], [x, -26 - h], [x + 4, -26]], C.frost); // prettier-ignore
      d.glow(3, -42, 22, C.frost, 0.4);
    },
    weapon: (d, q) => staff(d, C.frost, q, '#9db7cc'),
    aside: (d, q, h) => d.glow(h[0], h[1], 12 + blow(q) * 18, C.frost, 0.5 + blow(q) * 0.4),
  }, p); // prettier-ignore

const skullKing: Draw = (b, team, p) =>
  human(b, {
    skin: C.bone, top: '#4d5468', legs: '#363b4c', boots: '#2c303e', sleeve: '#5d6679', glove: '#5d6679', cape: team, bulk: 1.42, move: 'smash',
    behind: (d) => {
      for (const x of [-26, 24]) d.poly([[x - 7, -68], [x, -92], [x + 8, -68]], C.iron); // prettier-ignore
    },
    chest: (d) => {
      d.flat(() => {
        for (const y of [-28, -21, -14]) d.line([[-8, y], [1, y + 3], [10, y]], 2.6, C.bone); // prettier-ignore
      });
      d.poly([[-15, -6], [15, -6], [18, 16], [6, 10], [0, 20], [-6, 10], [-18, 16]], team); // prettier-ignore
      d.oval(1, -4, 6, 6, C.gold);
      d.glow(1, -20, 20, '#52f0b0', 0.45);
    },
    head: (d) => {
      d.blob([[-18, -8], [-19, -26], [-6, -37], [10, -36], [20, -24], [19, -9], [12, -5], [12, 4], [-2, 5], [-5, -4]], C.bone); // prettier-ignore
      d.flat(() => {
        d.oval(2, -17, 5, 5.6, '#1a1420');
        d.oval(14, -17, 4.2, 5.4, '#1a1420');
        d.poly([[7, -11], [11, -11], [9, -6]], '#1a1420'); // prettier-ignore
        for (const x of [0, 4, 8]) d.line([[x, -3], [x, 3]], 1.4, '#1a1420'); // prettier-ignore
        for (const x of [2, 14]) d.oval(x, -17, 2.2, 2.2, '#8dffd0');
      });
      for (const x of [2, 14]) d.glow(x, -17, 11, '#3fffb0', 0.9);
      crown(d, 1, -30, 18, 17);
    },
    weapon: (d) => {
      sword(d, 66, '#8fa6b8');
      d.flat(() => d.line([[14, 0], [52, 0]], 2.4, '#66ffc0')); // prettier-ignore
      d.glow(34, 0, 24, '#3fffb0', 0.35);
    },
  }, p); // prettier-ignore

const banner = (b: Brush, x: number, y: number, team: string, p: Pose, s = 1) => {
  const w = Math.sin(turn(p)) * 5 * s;
  b.line([[x, y], [x, y - 44 * s]], 3.4, C.wood); // prettier-ignore
  b.poly([[x, y - 44 * s], [x + 17 * s, y - 40 * s + w * 0.5], [x + 34 * s, y - 42 * s + w], [x + 27 * s, y - 33 * s + w], [x + 34 * s, y - 24 * s + w], [x + 17 * s, y - 24 * s + w * 0.5], [x, y - 25 * s]], team); // prettier-ignore
};
const wall = (b: Brush, x: number, w: number, y: number, h: number, tone: string) => {
  b.poly([[x - w * 1.06, y], [x - w, y - h], [x + w, y - h], [x + w * 1.06, y]], tone); // prettier-ignore
  b.flat(() => {
    for (let r = 0, yy = y - 9; yy > y - h + 6; yy -= 11, r++)
      for (let q = -w + 6 + (r % 2) * 9; q < w - 9; q += 18) if ((r * 7 + q * 3) % 5 > 1) b.line([[x + q, yy], [x + q + 9, yy]], 1.8, mix(tone, '#1a1630', 0.35)); // prettier-ignore
  });
};
const battlement = (b: Brush, x: number, w: number, y: number, tone: string, teeth: number) => {
  b.poly([[x - w, y], [x - w - 4, y - 9], [x + w + 4, y - 9], [x + w, y]], mix(tone, '#ffffff', 0.12)); // prettier-ignore
  const step = (w * 2 + 8) / (teeth * 2 - 1);
  for (let i = 0; i < teeth; i++) {
    const l = x - w - 4 + i * 2 * step;
    b.poly([[l, y - 9], [l, y - 21], [l + step, y - 21], [l + step, y - 9]], tone); // prettier-ignore
  }
};
const window = (b: Brush, x: number, y: number) => {
  b.blob([[x - 5, y], [x - 5, y - 12], [x, y - 18], [x + 5, y - 12], [x + 5, y]], '#ffce6a'); // prettier-ignore
  b.glow(x, y - 8, 16, '#ffb14a', 0.5);
};
const tower: Draw = (b, team, p) => {
  const { c } = b;
  const tone = '#8e90a4';
  b.oval(0, -3, 50, 13, '#5c5e70');
  wall(b, 0, 36, -2, 82, tone);
  window(b, 0, -44);
  b.blob([[-9, -4], [-9, -22], [0, -31], [9, -22], [9, -4]], C.leather); // prettier-ignore
  b.poly([[-29, -78], [-13, -78], [-13, -46], [-21, -38], [-29, -46]], team); // prettier-ignore
  b.poly([[13, -78], [29, -78], [29, -46], [21, -38], [13, -46]], team); // prettier-ignore
  c.save();
  c.translate(0, -90);
  c.scale(0.8, 0.8);
  human(b, {
    top: team, legs: C.cloak, sleeve: C.iron, glove: C.leather, move: 'bow',
    chest: (d) => belt(d),
    head: (d) => {
      face(d, { mouth: 'grim' });
      d.blob([[-18, -8], [-19, -28], [-6, -39], [10, -38], [19, -26], [18, -20], [-2, -21], [-9, -4]], C.steel); // prettier-ignore
    },
    aside: (d, q, h) => bow(d, 'bow', q, h),
  }, p); // prettier-ignore
  c.restore();
  battlement(b, 0, 40, -82, tone, 5);
};
const castle: Draw = (b, team, p) => {
  const tone = '#83859b';
  b.oval(0, -3, 74, 15, '#555769');
  for (const x of [-48, 48]) {
    wall(b, x, 17, -4, 92, mix(tone, '#1a1630', 0.12));
    battlement(b, x, 18, -92, tone, 3);
    b.poly([[x - 21, -110], [x, -146], [x + 21, -110]], team); // prettier-ignore
    window(b, x, -56);
  }
  wall(b, 0, 36, 0, 100, tone);
  b.blob([[-18, 0], [-18, -28], [0, -44], [18, -28], [18, 0]], '#33233a'); // prettier-ignore
  for (const x of [-10, 0, 10]) b.line([[x, -2], [x, -33]], 2.6, C.iron); // prettier-ignore
  b.line([[-15, -18], [15, -18]], 2.6, C.iron); // prettier-ignore
  shield(b, 0, -68, team, 0.95);
  window(b, -24, -58);
  window(b, 24, -58);
  battlement(b, 0, 40, -98, tone, 5);
  // Orbe do castelo: carrega antes de disparar.
  const heat = p.k === 'hit' ? 1 - Math.abs(p.f - 0.45) * 1.6 : 0.2;
  b.line([[0, -106], [0, -122]], 7, C.gold); // prettier-ignore
  b.oval(0, -132, 11, 11, mix(team, '#ffffff', 0.35));
  b.glow(0, -132, 26 + Math.max(0, heat) * 26, mix(team, '#ffffff', 0.3), 0.8);
  banner(b, -48, -142, team, p, 0.62);
  banner(b, 48, -142, team, p, 0.62);
};

export const BODIES: Record<BodyArt, Draw> = {
  lanceiros: lancer, cacadoras: huntress, ladroes: thief, corvos: crow, javali: boar, carrasco: headsman, cavaleiro: knight, conde: count, balista: ballista, taverna: tavern,
  corsaria: corsair, dancarina: dancer, reiladrao: thiefKing, lobisomem: werewolf, princesa: princess, braseiro: brazier, gargula: gargoyle, dragao: dragon, piromante: pyromancer,
  arquimago: archmage, bruxa: frostWitch, rei: skullKing, cervo: (b, team, p) => void stag(b, team, p, false), torre: tower, castelo: castle,
}; // prettier-ignore

// ----- Magias: só no rosto da carta e no fantasma da mira ----------------------

const flask: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -46, 62, C.fire, 0.7);
  b.flame(-26, -8, 30, 40, a);
  b.flame(28, -6, 28, 34, a + 2);
  b.c.save();
  b.c.translate(0, -44);
  b.c.rotate(0.24);
  b.blob([[-9, -22], [9, -22], [30, 10], [22, 34], [-22, 34], [-30, 10]], '#bfe3da'); // prettier-ignore
  b.blob([[-22, 4], [0, 9], [22, 2], [27, 14], [20, 30], [-20, 30], [-27, 14]], '#57d06a'); // prettier-ignore
  b.dots([[-10, 18], [6, 22], [12, 12]], 3.4, '#d9ffc0'); // prettier-ignore
  b.poly([[-10, -24], [-10, -44], [10, -44], [10, -24]], '#bfe3da'); // prettier-ignore
  b.poly([[-12, -26], [12, -26], [12, -18], [-12, -18]], team); // prettier-ignore
  b.poly([[-7, -44], [-7, -54], [7, -54], [7, -44]], C.leather); // prettier-ignore
  b.flame(0, -52, 20, 30, a + 1);
  b.c.restore();
};
const roots: Draw = (b, team, p) => {
  const s = Math.sin(turn(p)) * 3;
  b.glow(0, -30, 60, '#5fe08a', 0.45);
  b.oval(0, -4, 58, 14, '#3a2a22');
  for (const [x, h, k] of [[-44, 56, -1], [-22, 92, 1], [4, 108, -1], [28, 84, 1], [48, 50, -1]] as const) {
    b.line([[x, -4], [x + 14 * k, -h * 0.45], [x - 8 * k + s, -h * 0.78], [x + 12 * k + s, -h]], 10, '#6a4a33'); // prettier-ignore
    for (const t of [0.35, 0.65]) b.poly([[x + 6 * k, -h * t - 5], [x + 20 * k, -h * t - 13], [x + 8 * k, -h * t + 5]], '#8a6a45'); // prettier-ignore
    b.oval(x + 12 * k + s, -h, 6, 4, '#5fb060', 0.6 * k);
  }
  b.flat(() => b.dots([[-32, -40], [14, -62], [38, -30]], 3.4, '#b6ffb0')); // prettier-ignore
  b.poly([[-9, -8], [9, -8], [5, 4], [-5, 4]], team); // prettier-ignore
};
const stars: Draw = (b, team, p) => {
  const j = Math.sin(turn(p)) * 3;
  const rock = (x: number, y: number, r: number) => {
    b.glow(x, y, r * 3, C.fire, 0.7);
    b.flat(() => {
      b.poly([[x - r * 0.6, y - r * 0.8], [x + r * 3.2, y - r * 4], [x + r * 0.9, y + r * 0.4]], C.fire); // prettier-ignore
      b.poly([[x - r * 0.3, y - r * 0.6], [x + r * 2.2, y - r * 2.8], [x + r * 0.6, y + r * 0.2]], C.flame); // prettier-ignore
    });
    b.blob([[x - r, y - r * 0.2], [x - r * 0.3, y - r], [x + r * 0.8, y - r * 0.7], [x + r, y + r * 0.4], [x + r * 0.1, y + r], [x - r * 0.9, y + r * 0.6]], '#5a3c48'); // prettier-ignore
    b.dots([[x - r * 0.3, y], [x + r * 0.3, y + r * 0.4]], r * 0.18, C.flame); // prettier-ignore
  };
  b.oval(0, -4, 50, 11, '#3a2530');
  b.flat(() => b.oval(0, -5, 34, 6, team));
  rock(26, -78 + j, 13);
  rock(-36, -62 - j, 11);
  rock(-2, -30 + j, 21);
};
const blessing: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -54, 78, '#ffd35c', 0.8);
  b.flat(() => {
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * TAU + a / 12;
      const r = i % 2 ? 60 : 48;
      b.poly([[Math.cos(t - 0.1) * 26, -54 + Math.sin(t - 0.1) * 26], [Math.cos(t) * r, -54 + Math.sin(t) * r], [Math.cos(t + 0.1) * 26, -54 + Math.sin(t + 0.1) * 26]], '#ffe9a8'); // prettier-ignore
    }
  });
  b.blob([[-27, -80], [27, -80], [25, -54], [8, -38], [-8, -38], [-25, -54]], C.gold); // prettier-ignore
  b.oval(0, -80, 27, 7, '#fff3c4');
  b.poly([[-5, -40], [5, -40], [6, -20], [-6, -20]], C.gold); // prettier-ignore
  b.blob([[-20, -10], [-8, -22], [8, -22], [20, -10], [18, -5], [-18, -5]], C.gold); // prettier-ignore
  b.poly([[0, -72], [9, -61], [0, -48], [-9, -61]], team); // prettier-ignore
  limb(b, [-24, -74], [-24, -52], 15, 1, 4, C.gold);
  limb(b, [24, -74], [24, -52], 15, -1, 4, C.gold);
};
export const SPELL_ART = { frasco: flask, raizes: roots, estrelas: stars, bencao: blessing } as const;
