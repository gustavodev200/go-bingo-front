import type { PelejaBodyId, PelejaCardId, PelejaSide } from '@/contracts';
import { Brush, C, INK, makeCanvas, PAPER, TEAM, TEAM_DARK, type Pt } from './brush';

/** Desenhos em pé: chão em y = 0, olhando para a direita, perto de 110 de altura. */
type Draw = (b: Brush, team: string) => void;

interface Folk {
  skin?: string;
  top: string;
  legs?: string;
  skirt?: string;
  /** Mão da frente. */
  hand?: Pt;
  back?: Pt;
}
/** Gente: pernas, tronco, braços e cabeça; o resto cada um acrescenta. */
function folk(b: Brush, o: Folk) {
  const skin = o.skin ?? C.skin;
  if (o.back) b.line([[-8, -58], [(-8 + o.back[0]) / 2 - 6, (-58 + o.back[1]) / 2 + 5], o.back], 8, skin); // prettier-ignore
  if (o.skirt) {
    b.line([[-8, -20], [-8, -4]], 8, skin); // prettier-ignore
    b.line([[9, -20], [9, -4]], 8, skin); // prettier-ignore
    b.poly([[-13, -46], [13, -46], [30, -12], [-28, -12]], o.skirt, 9); // prettier-ignore
  } else {
    b.line([[-8, -38], [-12, -20], [-13, -4]], 11, o.legs ?? C.dark); // prettier-ignore
    b.line([[8, -38], [12, -20], [14, -4]], 11, o.legs ?? C.dark); // prettier-ignore
    b.oval(-10, -3, 9, 5, C.black);
    b.oval(18, -3, 9, 5, C.black);
  }
  b.blob([[-18, -68], [18, -68], [18, -36], [-18, -36]], o.top, 8); // prettier-ignore
  head(b, 2, -82, skin);
  if (o.hand) b.line([[12, -60], [(12 + o.hand[0]) / 2 + 3, (-60 + o.hand[1]) / 2 + 7], o.hand], 8, skin); // prettier-ignore
}
function head(b: Brush, x: number, y: number, skin: string, r = 16) {
  b.oval(x, y, r, r * 1.05, skin);
  b.poly([[x + r - 3, y - 2], [x + r + 7, y + 5], [x + r - 4, y + 7]], skin); // prettier-ignore
  b.eye(x + 6, y - 3, 4.6);
  b.line([[x + 5, y + 9], [x + 12, y + 8]], 2.4); // prettier-ignore
}

const lizard: Draw = (b, team) => {
  b.line([[-14, -16], [-36, -10], [-46, -26], [-34, -34]], 8, C.leaf); // prettier-ignore
  for (const x of [-10, 12]) {
    b.line([[x, -14], [x - 7, -2]], 5, C.leaf); // prettier-ignore
    b.line([[x + 6, -14], [x + 13, -2]], 5, C.leaf); // prettier-ignore
  }
  b.blob([[-22, -28], [20, -32], [26, -12], [-20, -10]], C.leaf, 7); // prettier-ignore
  b.blob([[14, -40], [42, -38], [54, -24], [38, -15], [14, -20]], '#6aa84a'); // prettier-ignore
  b.line([[30, -22], [48, -23]], 2.4); // prettier-ignore
  b.line([[50, -22], [62, -26]], 3, C.pink); // prettier-ignore
  b.eye(30, -33, 5);
  b.poly([[-12, -31], [-6, -42], [0, -32], [7, -43], [13, -32]], C.ochre); // prettier-ignore
  b.poly([[10, -34], [19, -33], [17, -12], [9, -13]], team); // prettier-ignore
};

const peccary = (b: Brush, team: string) => {
  for (const x of [-26, -14, 14, 26]) b.line([[x, -18], [x, -3]], 7, C.black); // prettier-ignore
  b.blob([[-42, -48], [0, -60], [30, -50], [32, -16], [-38, -14]], C.gray, 7); // prettier-ignore
  b.blob([[22, -54], [44, -50], [60, -30], [56, -18], [28, -18]], '#837b70'); // prettier-ignore
  b.oval(58, -25, 5, 8, C.pink);
  b.poly([[48, -20], [54, -34], [44, -28]], C.white); // prettier-ignore
  b.poly([[24, -52], [26, -68], [38, -52]], C.gray); // prettier-ignore
  b.eye(40, -40, 4.5);
  b.poly([[-34, -53], [-26, -66], [-20, -57], [-12, -70], [-6, -60], [4, -72], [10, -59]], C.black); // prettier-ignore
  b.line([[20, -50], [16, -18]], 6, team); // prettier-ignore
};

const BODIES: Record<Exclude<PelejaBodyId, 'buscape' | 'rede' | 'caju' | 'frevo'>, Draw> = {
  barro(b, team) {
    b.shade = 4;
    b.line([[-9, -34], [-10, -4]], 13, C.clay); // prettier-ignore
    b.line([[10, -34], [11, -4]], 13, C.clay); // prettier-ignore
    b.line([[-15, -62], [-28, -50], [-24, -36]], 9, C.clay); // prettier-ignore
    b.blob([[-20, -70], [20, -70], [20, -32], [-20, -32]], C.clay, 8); // prettier-ignore
    b.line([[-17, -52], [18, -46]], 7, team); // prettier-ignore
    b.oval(2, -84, 16, 16, '#d56a3d');
    b.eye(-3, -86, 4.5, 0.6);
    b.eye(10, -86, 4.5, 0.6);
    b.line([[-2, -76], [10, -76]], 2.4); // prettier-ignore
    b.blob([[-30, -94], [-8, -116], [14, -116], [36, -94], [2, -99]], C.ochre); // prettier-ignore
    b.line([[16, -62], [30, -58], [36, -66]], 9, C.clay); // prettier-ignore
    b.line([[34, -52], [44, -96]], 6, C.brown); // prettier-ignore
  },
  rendeira(b, team) {
    b.shade = 4;
    folk(b, { top: C.white, skirt: team, hand: [34, -66], back: [-24, -46] });
    b.blob([[-18, -84], [-14, -106], [14, -106], [20, -92], [2, -96], [-10, -72], [-22, -62]], C.black); // prettier-ignore
    b.oval(-12, -100, 8, 8, C.pink);
    // Almofada e bilros de renda.
    b.oval(-28, -44, 14, 11, C.ochre, 0.2, 7);
    b.dots([[-34, -47], [-28, -51], [-22, -46], [-30, -40]], 2, C.white); // prettier-ignore
    b.line([[34, -68], [50, -80]], 5, C.bone); // prettier-ignore
    b.oval(52, -82, 6, 6, C.clay);
    b.dots([[-18, -18], [-6, -18], [6, -18], [18, -18]], 3, C.white); // prettier-ignore
  },
  calangos: lizard,
  urubus(b, team) {
    b.shade = 0;
    b.blob([[-10, -70], [-34, -112], [-62, -104], [-44, -84], [-56, -76], [-30, -58]], C.black, 7); // prettier-ignore
    b.blob([[-26, -66], [14, -74], [24, -52], [-10, -42], [-44, -46]], C.black, 7); // prettier-ignore
    b.poly([[-38, -56], [-60, -44], [-54, -58]], C.black); // prettier-ignore
    b.line([[14, -66], [26, -84]], 7, C.pink); // prettier-ignore
    b.oval(30, -88, 11, 10, '#8c5a63');
    b.poly([[38, -92], [56, -84], [50, -76], [38, -82]], C.bone); // prettier-ignore
    b.eye(32, -91, 4.5);
    b.line([[-2, -46], [2, -34]], 4, C.ochre); // prettier-ignore
    b.line([[8, -48], [14, -36]], 4, C.ochre); // prettier-ignore
    b.blob([[0, -68], [18, -112], [44, -116], [30, -98], [40, -90], [14, -58]], '#40342e', 7); // prettier-ignore
    b.oval(17, -70, 9, 6, team, -0.6);
  },
  bode(b, team) {
    for (const x of [-28, -16, 16, 28]) b.line([[x, -26], [x + 2, -4]], 8, C.bone); // prettier-ignore
    b.blob([[-40, -64], [4, -66], [34, -62], [34, -24], [-38, -22]], C.bone, 7); // prettier-ignore
    b.blob([[-34, -62], [-14, -64], [-10, -34], [-34, -38]], C.brown); // prettier-ignore
    b.line([[-40, -56], [-52, -68]], 7, C.bone); // prettier-ignore
    b.blob([[22, -84], [44, -84], [62, -62], [54, -50], [26, -54]], C.bone); // prettier-ignore
    b.line([[28, -80], [10, -104], [-10, -98], [-8, -84]], 9, C.ochre); // prettier-ignore
    b.line([[38, -82], [28, -110], [6, -112]], 9, C.ochre); // prettier-ignore
    b.blob([[24, -72], [8, -66], [12, -58], [26, -62]], C.brown); // prettier-ignore
    b.poly([[42, -52], [52, -50], [44, -30]], C.white); // prettier-ignore
    b.eye(42, -71, 5.5);
    b.line([[33, -76], [48, -80]], 4); // prettier-ignore
    b.line([[22, -62], [28, -38]], 7, team); // prettier-ignore
    b.oval(31, -34, 6, 7, C.ochre);
  },
  zabumba(b, team) {
    b.shade = 12;
    b.line([[-14, -34], [-17, -4]], 17, C.night); // prettier-ignore
    b.line([[14, -34], [17, -4]], 17, C.night); // prettier-ignore
    b.oval(-15, -4, 12, 6, C.brown);
    b.oval(22, -4, 12, 6, C.brown);
    b.blob([[-32, -82], [28, -82], [34, -30], [-34, -30]], team, 8); // prettier-ignore
    head(b, 0, -98, C.skin, 18);
    b.blob([[-34, -106], [-14, -128], [16, -128], [38, -106], [2, -112]], C.brown); // prettier-ignore
    b.dots([[-10, -117], [0, -119], [10, -117]], 3, C.flame); // prettier-ignore
    b.line([[4, -88], [22, -88]], 5); // prettier-ignore
    b.line([[-24, -80], [20, -40]], 5, C.brown); // prettier-ignore
    b.oval(24, -48, 27, 27, C.clay, 0, 0);
    b.oval(28, -48, 21, 24, C.bone);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.line([[24 + Math.cos(a) * 26, -48 + Math.sin(a) * 26], [28 + Math.cos(a) * 21, -48 + Math.sin(a) * 23]], 2.4); // prettier-ignore
    }
    b.line([[20, -78], [44, -84], [50, -70]], 10, C.skin); // prettier-ignore
    b.line([[52, -78], [40, -52]], 5, C.ochre); // prettier-ignore
    b.oval(39, -50, 7, 7, C.white);
  },
  vaqueiro(b, team) {
    b.line([[-24, -34], [-36, -18], [-30, -3]], 8, C.brown); // prettier-ignore
    b.line([[-14, -32], [-10, -3]], 8, C.dark); // prettier-ignore
    b.line([[18, -34], [32, -22], [28, -4]], 8, C.brown); // prettier-ignore
    b.line([[14, -32], [10, -3]], 8, C.dark); // prettier-ignore
    b.line([[-36, -50], [-52, -44], [-50, -20]], 7, C.black); // prettier-ignore
    b.blob([[-40, -58], [22, -58], [30, -30], [-38, -28]], C.brown, 7); // prettier-ignore
    b.blob([[14, -52], [26, -86], [42, -92], [60, -74], [54, -66], [38, -68], [32, -40]], C.brown); // prettier-ignore
    b.line([[24, -84], [12, -58]], 7, C.black); // prettier-ignore
    b.eye(42, -80, 4.4);
    b.line([[40, -68], [6, -62]], 3); // prettier-ignore
    b.poly([[-22, -60], [12, -60], [10, -44], [-20, -44]], team); // prettier-ignore
    b.line([[0, -62], [10, -40]], 9, '#a8743d'); // prettier-ignore
    b.blob([[-20, -92], [10, -92], [12, -58], [-20, -58]], '#b8813f', 8); // prettier-ignore
    head(b, -2, -104, C.skin, 14);
    b.blob([[-26, -110], [-12, -126], [8, -126], [22, -110], [-2, -114]], '#b8813f'); // prettier-ignore
    b.line([[4, -84], [22, -76]], 8, '#b8813f'); // prettier-ignore
    b.line([[-24, -66], [66, -98]], 4.5, C.bone); // prettier-ignore
    b.poly([[62, -102], [80, -104], [68, -92]], C.white); // prettier-ignore
  },
  corposeco(b, team) {
    b.shade = 2;
    const bark = '#8d7a5c';
    b.line([[-6, -40], [-16, -22], [-12, -3]], 7, bark); // prettier-ignore
    b.line([[6, -40], [12, -24], [16, -3]], 7, bark); // prettier-ignore
    b.blob([[-15, -76], [15, -76], [9, -38], [-9, -38]], bark, 6); // prettier-ignore
    for (const y of [-66, -58, -50]) b.line([[-9, y], [9, y - 1]], 2.6); // prettier-ignore
    b.line([[-12, -72], [-34, -62], [-40, -82], [-46, -90]], 6, bark); // prettier-ignore
    b.line([[-40, -82], [-34, -94]], 4, bark); // prettier-ignore
    b.oval(2, -92, 15, 18, '#a3906f');
    b.dots([[-3, -95], [10, -95]], 5.5, INK); // prettier-ignore
    b.dots([[-2, -95], [11, -95]], 2, '#ff5a3a'); // prettier-ignore
    b.poly([[-4, -82], [12, -83], [8, -76], [-1, -76]], INK); // prettier-ignore
    b.dots([[1, -81], [6, -81]], 1.8, C.white); // prettier-ignore
    b.line([[-6, -108], [-14, -124], [-24, -122]], 4, bark); // prettier-ignore
    b.line([[6, -110], [10, -128], [22, -130]], 4, bark); // prettier-ignore
    b.oval(23, -130, 5, 4, C.leaf);
    b.poly([[-17, -78], [18, -76], [14, -66], [-14, -68]], team); // prettier-ignore
    b.line([[12, -70], [32, -74], [46, -62]], 6, bark); // prettier-ignore
    for (const d of [-6, 0, 6]) b.line([[46, -62], [58, -62 + d]], 3, C.bone); // prettier-ignore
  },
  boto(b, team) {
    b.shade = 4;
    folk(b, { skin: C.pink, top: C.white, legs: C.white, hand: [36, -48], back: [-28, -44] });
    b.oval(2, -82, 19, 18, C.pink);
    b.blob([[14, -90], [40, -84], [42, -76], [14, -74]], C.pink); // prettier-ignore
    b.line([[20, -79], [38, -79]], 2.4); // prettier-ignore
    b.eye(9, -87, 5);
    b.poly([[-32, -96], [36, -100], [34, -93], [-30, -89]], C.white); // prettier-ignore
    b.blob([[-18, -96], [-14, -116], [16, -118], [20, -98]], C.white); // prettier-ignore
    b.poly([[-17, -101], [19, -104], [19, -98], [-17, -95]], team); // prettier-ignore
    b.poly([[-4, -66], [10, -66], [3, -58], [12, -48], [-4, -48], [2, -58]], team); // prettier-ignore
    b.oval(40, -46, 7, 6, C.pink);
    b.line([[42, -58], [40, -10]], 5, C.ochre); // prettier-ignore
  },
  fulozinha(b, team) {
    b.shade = 4;
    const hair = '#8c2b1a';
    b.line([[-4, -96], [-40, -100], [-52, -66], [-70, -58], [-62, -36]], 15, hair); // prettier-ignore
    b.line([[-6, -90], [-34, -80], [-36, -40], [-52, -20]], 13, hair); // prettier-ignore
    folk(b, { skin: '#8a5230', top: C.leaf, skirt: '#3f7030', hand: [32, -78] });
    b.blob([[-18, -78], [-16, -104], [14, -106], [20, -92], [6, -95], [-8, -84]], hair); // prettier-ignore
    b.line([[0, -98], [28, -118], [54, -100], [70, -110]], 9, hair); // prettier-ignore
    b.poly([[-18, -64], [18, -64], [18, -56], [-18, -56]], team); // prettier-ignore
    b.oval(-8, -104, 7, 6, C.ochre);
    b.poly([[-24, -14], [-14, -26], [-6, -12], [4, -26], [12, -12], [20, -24], [28, -13]], '#5d9a45'); // prettier-ignore
  },
  curupira(b, team) {
    b.shade = 4;
    const skin = '#5f9a4a';
    b.line([[-8, -36], [-10, -4]], 10, skin); // prettier-ignore
    b.line([[8, -36], [10, -4]], 10, skin); // prettier-ignore
    // Os pés apontam para trás.
    b.blob([[-34, -8], [-8, -11], [-4, 0], [-32, 0]], skin); // prettier-ignore
    b.blob([[-13, -8], [13, -11], [17, 0], [-11, 0]], skin); // prettier-ignore
    b.blob([[-17, -68], [17, -68], [16, -32], [-16, -32]], skin, 8); // prettier-ignore
    b.poly([[-18, -46], [18, -46], [22, -28], [10, -34], [2, -24], [-8, -34], [-20, -27]], C.ochre); // prettier-ignore
    b.flame(0, -86, 50, 44);
    head(b, 3, -80, skin, 15);
    b.line([[-15, -60], [14, -52]], 6, team); // prettier-ignore
    b.line([[34, -100], [50, -72], [34, -40]], 5, C.brown); // prettier-ignore
    b.line([[34, -100], [34, -40]], 1.8); // prettier-ignore
    b.line([[10, -60], [26, -62], [42, -70]], 8, skin); // prettier-ignore
    b.line([[18, -70], [62, -70]], 3.5, C.bone); // prettier-ignore
    b.poly([[60, -76], [74, -70], [60, -64]], C.clay); // prettier-ignore
  },
  lobisomem(b, team) {
    const fur = '#4a4658';
    b.shade = 6;
    b.line([[-22, -36], [-44, -46], [-50, -66]], 9, fur); // prettier-ignore
    b.line([[-12, -42], [-22, -24], [-12, -4]], 13, fur); // prettier-ignore
    b.line([[10, -40], [20, -24], [16, -4]], 13, fur); // prettier-ignore
    b.blob([[-30, -84], [16, -88], [28, -60], [14, -34], [-20, -34], [-30, -56]], fur, 7); // prettier-ignore
    b.poly([[-20, -46], [18, -46], [24, -28], [10, -32], [2, -22], [-8, -32], [-22, -26]], team); // prettier-ignore
    b.blob([[-4, -106], [22, -110], [32, -98], [56, -90], [52, -78], [26, -76], [-2, -80]], fur); // prettier-ignore
    b.poly([[0, -102], [-2, -128], [14, -108]], fur); // prettier-ignore
    b.poly([[14, -106], [20, -130], [28, -106]], fur); // prettier-ignore
    b.oval(54, -88, 5, 4, INK);
    b.poly([[28, -82], [52, -84], [50, -79], [44, -84], [38, -77], [34, -82], [30, -76]], C.white); // prettier-ignore
    b.eye(24, -97, 5.5, 1.6, '#c62f22');
    b.line([[16, -72], [38, -62], [50, -70]], 11, fur); // prettier-ignore
    for (const d of [-8, 0, 8]) b.line([[52, -70], [63, -74 + d]], 3, C.bone); // prettier-ignore
    b.line([[-22, -72], [-36, -54], [-26, -40]], 11, fur); // prettier-ignore
  },
  caipora(b, team) {
    peccary(b, team);
    b.line([[-2, -60], [10, -38]], 9, '#8a4a2c'); // prettier-ignore
    b.blob([[-18, -88], [10, -88], [10, -56], [-18, -56]], '#8a4a2c', 8); // prettier-ignore
    b.poly([[-20, -64], [12, -64], [14, -54], [-22, -54]], C.leaf); // prettier-ignore
    b.blob([[-18, -96], [-28, -124], [-8, -114], [2, -134], [10, -114], [24, -120], [16, -96]], '#b3331f'); // prettier-ignore
    head(b, 0, -98, '#8a4a2c', 14);
    b.line([[8, -80], [28, -84], [40, -90]], 7, '#8a4a2c'); // prettier-ignore
    b.line([[18, -92], [70, -98]], 4, C.bone); // prettier-ignore
    b.poly([[68, -104], [84, -99], [68, -92]], C.clay); // prettier-ignore
  },
  caititu: peccary,
  perna(b, team) {
    b.shade = 4;
    const skin = '#b5794c';
    b.blob([[-18, -118], [18, -118], [22, -84], [12, -58], [-12, -58], [-20, -86]], skin, 7); // prettier-ignore
    b.oval(0, -58, 13, 11, skin);
    b.blob([[-12, -56], [14, -56], [12, -16], [-8, -16]], skin, 7); // prettier-ignore
    b.blob([[-14, -20], [10, -22], [40, -10], [40, 0], [-14, 0]], skin); // prettier-ignore
    for (const x of [22, 29, 36]) b.line([[x, -10], [x + 2, -3]], 2.4); // prettier-ignore
    for (const [x, y] of [[-15, -104], [14, -98], [-17, -88], [18, -86], [-11, -44], [13, -40], [-9, -30], [12, -28], [-2, -74], [4, -98], [-6, -110], [2, -36]] as Pt[]) b.line([[x, y], [x + (x < 0 ? -9 : 9), y + 6]], 2.6); // prettier-ignore
    b.poly([[-22, -126], [22, -126], [21, -106], [-21, -106]], team); // prettier-ignore
    b.poly([[-22, -128], [-12, -140], [-4, -130], [6, -142], [12, -130], [22, -138], [22, -124], [-22, -124]], C.white); // prettier-ignore
    b.eye(-6, -80, 6);
    b.eye(9, -80, 6);
    b.line([[-6, -68], [2, -64], [11, -68]], 3); // prettier-ignore
  },
  boitata(b, team) {
    b.shade = 10;
    b.line([[-58, -14], [-34, -4], [-14, -18], [4, -30], [28, -14], [20, -2], [2, -4]], 21, C.fire); // prettier-ignore
    b.line([[4, -30], [-22, -48], [-10, -80], [20, -84]], 23, C.fire); // prettier-ignore
    b.flame(-32, -52, 26, 30);
    b.flame(-20, -84, 26, 34);
    b.flame(-46, -18, 22, 26);
    b.flame(14, -28, 20, 24);
    b.line([[-52, -14], [-34, -7], [-14, -20]], 5, C.flame); // prettier-ignore
    b.line([[0, -34], [-16, -50], [-6, -74]], 6, C.flame); // prettier-ignore
    b.blob([[-2, -104], [28, -112], [64, -92], [58, -76], [28, -68], [2, -74]], C.clay, 8); // prettier-ignore
    b.poly([[34, -80], [60, -82], [56, -76], [50, -82], [44, -74]], C.white); // prettier-ignore
    b.eye(26, -95, 10, 2.4, C.fire);
    b.line([[60, -84], [74, -80], [80, -88]], 3, C.pink); // prettier-ignore
    b.line([[-22, -60], [-2, -56]], 8, team); // prettier-ignore
  },
  mula(b, team) {
    const coat = '#54301f';
    b.line([[-28, -40], [-44, -24], [-36, -3]], 9, coat); // prettier-ignore
    b.line([[-18, -38], [-14, -3]], 9, C.black); // prettier-ignore
    b.line([[24, -40], [42, -30], [40, -8]], 9, coat); // prettier-ignore
    b.line([[18, -38], [14, -3]], 9, C.black); // prettier-ignore
    b.flame(-50, -44, 24, 34);
    b.blob([[-44, -70], [0, -66], [30, -72], [36, -40], [-42, -34]], coat, 7); // prettier-ignore
    b.blob([[10, -60], [26, -92], [48, -92], [42, -60], [32, -44]], coat); // prettier-ignore
    b.flame(38, -88, 46, 52);
    b.oval(37, -92, 12, 5, C.flame);
    b.poly([[-22, -72], [8, -70], [8, -46], [-22, -46]], team); // prettier-ignore
    b.dots([[-16, -50], [-8, -50], [0, -50]], 3, C.flame); // prettier-ignore
    b.line([[24, -78], [44, -72]], 5, C.ochre); // prettier-ignore
  },
  saci(b, team) {
    b.shade = 4;
    // Redemoinho no lugar da perna que falta.
    b.pen = 2.6;
    for (const [y, w] of [[-4, 14], [-13, 22], [-23, 30]] as const) b.oval(0, y, w, 6, C.bone); // prettier-ignore
    b.pen = 3.2;
    b.line([[0, -46], [4, -14]], 11, C.dark); // prettier-ignore
    b.blob([[-16, -76], [16, -76], [15, -44], [-15, -44]], C.dark, 7); // prettier-ignore
    b.poly([[-17, -54], [17, -54], [20, -36], [6, -40], [-4, -34], [-18, -38]], team); // prettier-ignore
    b.line([[-12, -70], [-30, -80], [-36, -96]], 7, C.dark); // prettier-ignore
    b.oval(2, -90, 17, 17, C.dark);
    b.eye(-1, -93, 5);
    b.eye(12, -93, 5);
    b.blob([[-4, -84], [16, -84], [10, -76], [0, -76]], C.white); // prettier-ignore
    b.blob([[-18, -98], [-22, -126], [-44, -120], [-40, -132], [0, -138], [22, -100], [2, -104]], '#d8341f'); // prettier-ignore
    b.line([[12, -68], [30, -66], [36, -76]], 7, C.dark); // prettier-ignore
    b.dots([[42, -86], [50, -96], [40, -102]], 4, C.leaf); // prettier-ignore
  },
  iara(b, team) {
    b.shade = 4;
    b.line([[-2, -40], [-18, -20], [-44, -14], [-56, -34]], 18, C.teal); // prettier-ignore
    b.poly([[-56, -30], [-78, -44], [-62, -50], [-58, -68], [-44, -42]], '#3fb3a6'); // prettier-ignore
    for (const [x, y] of [[-10, -28], [-22, -18], [-34, -16]] as Pt[]) b.line([[x - 5, y], [x, y + 5], [x + 5, y]], 2.2); // prettier-ignore
    b.line([[-6, -96], [-28, -84], [-24, -52], [-36, -38]], 15, '#1f4a3d'); // prettier-ignore
    b.blob([[-15, -72], [15, -72], [13, -36], [-15, -36]], '#8f5a38', 7); // prettier-ignore
    b.oval(-5, -62, 8, 7, C.ochre);
    b.oval(9, -62, 8, 7, C.ochre);
    head(b, 2, -86, '#8f5a38', 15);
    b.blob([[-16, -80], [-16, -106], [12, -110], [20, -94], [4, -96], [-8, -88]], '#1f4a3d'); // prettier-ignore
    b.oval(-4, -106, 8, 7, C.pink);
    b.dots([[-4, -106]], 3, C.flame);
    b.line([[-15, -46], [14, -44]], 6, team); // prettier-ignore
    b.line([[10, -66], [26, -62], [34, -76]], 7, '#8f5a38'); // prettier-ignore
    b.blob([[32, -92], [50, -90], [48, -72], [36, -72]], C.bone); // prettier-ignore
    b.pen = 2;
    for (const r of [9, 17]) b.line([[56 + r * 0.4, -92 - r * 0.4], [58 + r, -82], [56 + r * 0.4, -72 + r * 0.4]], 3); // prettier-ignore
    b.pen = 3.2;
  },
  boi(b, team) {
    b.shade = 16;
    for (const x of [-34, -20, 14, 28]) {
      b.line([[x, -20], [x, -4]], 9, C.skin); // prettier-ignore
      b.oval(x + 3, -3, 8, 4, C.brown);
    }
    b.blob([[-54, -84], [-6, -94], [36, -84], [42, -26], [36, -16], [-50, -16], [-56, -44]], C.black, 0); // prettier-ignore
    b.poly([[-53, -28], [40, -28], [40, -14], [30, -20], [20, -13], [10, -20], [0, -13], [-10, -20], [-20, -13], [-30, -20], [-40, -13], [-52, -20]], team); // prettier-ignore
    // Couro bordado de lantejoula.
    const pen = b.pen;
    b.pen = 1.6;
    for (const [x, y, k] of [[-28, -58, 1], [10, -60, 0.85]] as const) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.oval(x + Math.cos(a) * 11 * k, y + Math.sin(a) * 11 * k, 6 * k, 6 * k, i % 2 ? C.pink : C.flame);
      }
      b.oval(x, y, 6 * k, 6 * k, C.white);
    }
    b.pen = pen;
    b.dots([[-46, -72], [-46, -44], [-9, -80], [-9, -40], [26, -78], [28, -40]], 3, C.flame); // prettier-ignore
    b.blob([[30, -92], [56, -96], [72, -70], [66, -52], [44, -48], [30, -62]], C.black); // prettier-ignore
    b.oval(62, -58, 11, 9, C.bone);
    b.dots([[59, -58], [66, -58]], 2.2, INK); // prettier-ignore
    b.eye(50, -78, 6.5);
    b.line([[34, -92], [22, -112], [36, -124]], 9, C.bone); // prettier-ignore
    b.line([[54, -94], [66, -110], [58, -126]], 9, C.bone); // prettier-ignore
    b.poly([[40, -90], [44, -78], [36, -80]], C.flame); // prettier-ignore
    for (const [x, f] of [[-50, C.pink], [-58, C.flame], [-66, C.teal]] as const) b.line([[-50, -78], [x - 6, -56], [x - 2, -32]], 5, f); // prettier-ignore
  },
  carranca(b, team) {
    b.shade = 10;
    b.poly([[-34, 0], [-26, -22], [30, -22], [38, 0]], C.brown, 7); // prettier-ignore
    b.blob([[-26, -20], [-30, -84], [0, -108], [34, -92], [34, -20]], C.clay, 8); // prettier-ignore
    b.blob([[-34, -72], [-44, -112], [-14, -100], [2, -124], [16, -102], [38, -112], [34, -80], [4, -96]], C.black); // prettier-ignore
    b.eye(-6, -76, 11, 2.5);
    b.eye(20, -76, 11, 2.5);
    b.line([[-20, -92], [0, -84]], 6); // prettier-ignore
    b.line([[32, -92], [12, -84]], 6); // prettier-ignore
    b.oval(8, -60, 10, 8, '#d56a3d');
    b.blob([[-20, -50], [36, -52], [32, -24], [-14, -24]], INK); // prettier-ignore
    b.poly([[-14, -47], [-8, -36], [-2, -47], [5, -36], [12, -47], [19, -36], [26, -47]], C.white); // prettier-ignore
    b.poly([[-10, -26], [-4, -34], [2, -26], [9, -34], [16, -26], [23, -34], [28, -26]], C.white); // prettier-ignore
    b.poly([[-36, -14], [40, -14], [41, -4], [-38, -4]], team); // prettier-ignore
  },
  forno(b, team) {
    b.shade = 16;
    b.poly([[-48, 0], [-44, -20], [46, -20], [50, 0]], C.gray, 7); // prettier-ignore
    b.blob([[-46, -20], [-46, -74], [-16, -98], [22, -98], [48, -70], [46, -20]], C.clay, 9); // prettier-ignore
    b.poly([[10, -92], [12, -122], [30, -122], [32, -84]], C.brown); // prettier-ignore
    b.oval(21, -122, 11, 4, INK);
    b.oval(-6, -40, 24, 24, INK);
    b.flame(-6, -20, 34, 34);
    b.line([[-42, -72], [-4, -80], [42, -70]], 8, team); // prettier-ignore
    b.line([[18, -22], [44, -34], [58, -26]], 6, C.leaf); // prettier-ignore
    b.oval(60, -28, 8, 6, '#6aa84a');
    b.eye(62, -31, 3);
    b.oval(26, -138, 9, 7, '#d8cdb9');
    b.oval(38, -150, 7, 5, '#d8cdb9');
  },
  fogueira(b, team) {
    b.flame(0, -14, 76, 96);
    b.flame(-26, -12, 32, 50);
    b.flame(28, -12, 32, 46);
    b.line([[-44, -4], [38, -26]], 13, C.brown); // prettier-ignore
    b.line([[44, -4], [-38, -26]], 13, C.dark); // prettier-ignore
    b.oval(-44, -4, 6, 7, C.bone);
    b.oval(44, -4, 6, 7, C.bone);
    b.poly([[-20, -18], [20, -18], [16, -4], [-16, -4]], team); // prettier-ignore
  },
  violeiro(b, team) {
    b.shade = 14;
    b.poly([[-44, 0], [-36, -58], [36, -58], [44, 0]], C.brown, 9); // prettier-ignore
    b.poly([[-12, 0], [-12, -34], [0, -42], [12, -34], [12, 0]], INK); // prettier-ignore
    b.line([[-36, -56], [-36, -118]], 6, C.dark); // prettier-ignore
    b.line([[36, -56], [36, -118]], 6, C.dark); // prettier-ignore
    b.blob([[-14, -92], [14, -92], [16, -58], [-16, -58]], team, 8); // prettier-ignore
    head(b, 1, -102, C.skin, 13);
    b.blob([[-24, -106], [-10, -122], [12, -122], [26, -106], [2, -110]], C.ochre); // prettier-ignore
    b.line([[-18, -66], [34, -86]], 5, C.dark); // prettier-ignore
    b.oval(-10, -70, 13, 10, C.ochre, -0.35);
    b.dots([[-10, -70]], 4, INK);
    b.poly([[-46, -56], [46, -56], [44, -66], [-44, -66]], C.bone); // prettier-ignore
    b.poly([[-52, -114], [0, -150], [52, -114]], team, 0); // prettier-ignore
    b.poly([[-18, -114], [0, -150], [18, -114]], C.white); // prettier-ignore
    b.poly([[-52, -114], [-40, -102], [-28, -114], [-14, -102], [0, -114], [14, -102], [28, -114], [40, -102], [52, -114]], C.flame); // prettier-ignore
  },
  coreto(b, team) {
    b.shade = 26;
    b.poly([[-74, 0], [-68, -30], [68, -30], [74, 0]], C.bone, 9); // prettier-ignore
    for (const x of [-44, 0, 44]) b.poly([[x - 11, -4], [x - 11, -20], [x, -27], [x + 11, -20], [x + 11, -4]], team); // prettier-ignore
    for (const x of [-58, 58]) b.line([[x, -30], [x, -100]], 8, C.white); // prettier-ignore
    b.blob([[-22, -76], [22, -76], [26, -30], [-26, -30]], team, 9); // prettier-ignore
    head(b, 0, -88, C.skin, 16);
    b.blob([[-13, -80], [14, -80], [8, -62], [-6, -62]], C.white); // prettier-ignore
    b.poly([[-18, -98], [-20, -116], [-9, -106], [0, -120], [9, -106], [20, -116], [18, -98]], C.flame); // prettier-ignore
    // Sanfona do mestre.
    b.poly([[-36, -64], [-20, -66], [-20, -38], [-36, -40]], C.clay); // prettier-ignore
    b.poly([[20, -66], [36, -64], [36, -40], [20, -38]], C.clay); // prettier-ignore
    for (let i = 0; i < 5; i++) b.poly([[-20 + i * 8, -66], [-16 + i * 8, -62], [-12 + i * 8, -66], [-12 + i * 8, -38], [-16 + i * 8, -42], [-20 + i * 8, -38]], i % 2 ? C.white : C.flame); // prettier-ignore
    b.poly([[-70, -34], [70, -34], [70, -27], [-70, -27]], C.brown); // prettier-ignore
    b.poly([[-80, -100], [-34, -142], [34, -142], [80, -100]], team); // prettier-ignore
    b.poly([[-28, -100], [-13, -142], [13, -142], [28, -100]], C.white); // prettier-ignore
    b.poly([[-80, -100], [-66, -86], [-52, -100], [-38, -86], [-24, -100], [-10, -86], [4, -100], [18, -86], [32, -100], [46, -86], [62, -100], [70, -88], [80, -100]], C.flame); // prettier-ignore
    b.line([[0, -142], [0, -168]], 5, C.dark); // prettier-ignore
    b.poly([[2, -168], [32, -160], [2, -150]], team); // prettier-ignore
  },
};

/** Magias não têm corpo: a carta mostra a cena. */
const SPELL_ART: Record<'buscape' | 'rede' | 'caju' | 'frevo', Draw> = {
  buscape(b) {
    b.line([[-54, -20], [-30, -50], [-12, -22], [10, -54]], 4); // prettier-ignore
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.line([[22 + Math.cos(a) * 26, -72 + Math.sin(a) * 26], [22 + Math.cos(a) * (i % 2 ? 40 : 50), -72 + Math.sin(a) * (i % 2 ? 40 : 50)]], 5, i % 2 ? C.flame : C.fire); // prettier-ignore
    }
    b.blob([[2, -58], [30, -92], [44, -78], [16, -46]], C.clay); // prettier-ignore
    b.line([[12, -66], [28, -54]], 5, C.white); // prettier-ignore
    b.eye(30, -78, 5);
    b.dots([[-54, -20], [-44, -44], [-22, -40], [-4, -28]], 5, C.fire); // prettier-ignore
  },
  rede(b) {
    b.blob([[-52, -60], [0, -118], [54, -60], [36, -10], [-34, -10]], C.teal); // prettier-ignore
    for (let i = -3; i <= 3; i++) {
      b.line([[0, -108], [i * 15, -58], [i * 13, -12]], 2.6, C.bone); // prettier-ignore
    }
    for (const [y, w] of [[-80, 28], [-58, 42], [-36, 40]] as const) b.line([[-w, y], [0, y + 11], [w, y]], 2.6, C.bone); // prettier-ignore
    b.blob([[-18, -48], [14, -56], [30, -44], [14, -32], [-18, -38], [-32, -30], [-30, -58]], C.ochre); // prettier-ignore
    b.eye(16, -46, 4);
    for (const x of [-34, -12, 12, 36]) b.oval(x, -8, 6, 6, C.gray);
  },
  caju(b) {
    const one = (x: number, y: number, k: number, f: string) => {
      b.blob([[x - 17 * k, y - 34 * k], [x + 17 * k, y - 34 * k], [x + 21 * k, y], [x, y + 8 * k], [x - 21 * k, y]], f, 0); // prettier-ignore
      b.line([[x - 8 * k, y - 26 * k], [x - 9 * k, y - 8 * k]], 3 * k, C.white); // prettier-ignore
      b.blob([[x - 12 * k, y + 6 * k], [x + 10 * k, y + 4 * k], [x + 13 * k, y + 20 * k], [x - 2 * k, y + 15 * k], [x - 12 * k, y + 20 * k]], C.gray); // prettier-ignore
    };
    for (const [x, y] of [[-50, -110], [-14, -128], [28, -120], [52, -90]] as Pt[]) b.line([[x, y], [x - 9, y - 20]], 3); // prettier-ignore
    one(-34, -66, 0.9, C.fire);
    one(30, -78, 0.8, C.ochre);
    one(4, -24, 1.15, '#d8341f');
  },
  frevo(b) {
    b.line([[0, -70], [10, 0]], 5, C.brown); // prettier-ignore
    const fills = ['#d8341f', C.flame, C.leaf, '#1f66ad'];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const n = a + Math.PI / 4;
      b.poly([[0, -76], [Math.cos(a) * 50, -76 + Math.sin(a) * 46], [Math.cos((a + n) / 2) * 44, -76 + Math.sin((a + n) / 2) * 40], [Math.cos(n) * 50, -76 + Math.sin(n) * 46]], fills[i % 4]); // prettier-ignore
    }
    b.oval(0, -76, 6, 6, C.white);
    b.line([[-52, -22], [-40, -12], [-52, -2]], 4, C.pink); // prettier-ignore
    b.line([[42, -26], [54, -14], [42, -4]], 4, C.teal); // prettier-ignore
  },
};

export interface Puppet {
  image: HTMLCanvasElement;
  /** Largura e altura em unidades do desenho; os pés ficam em (ox, oy). */
  w: number;
  h: number;
  ox: number;
  oy: number;
}
const BOX = { w: 200, h: 200, ox: 100, oy: 182 };
const cache = new Map<string, Puppet>();

/** Boneco recortado: desenho + borda de papel. `k` = pixels por unidade do desenho. */
export function puppet(id: PelejaBodyId, side: PelejaSide, k: number, flash = false): Puppet {
  const key = `${id}:${side}:${k}:${flash}`;
  const known = cache.get(key);
  if (known) return known;
  const art = makeCanvas(BOX.w * k, BOX.h * k);
  const image = makeCanvas(BOX.w * k, BOX.h * k);
  const c = art.getContext('2d');
  const out = image.getContext('2d');
  const made: Puppet = { image, ...BOX };
  if (c && out) {
    c.scale(k, k);
    c.translate(BOX.ox, BOX.oy);
    const b = new Brush(c);
    if (id in SPELL_ART) SPELL_ART[id as keyof typeof SPELL_ART](b, TEAM[side]);
    else BODIES[id as keyof typeof BODIES](b, TEAM[side]);
    const rim = (r: number, color: string) => {
      const m = makeCanvas(image.width, image.height);
      const mc = m.getContext('2d')!;
      for (let i = 0; i < 16; i++) mc.drawImage(art, Math.cos((i / 16) * Math.PI * 2) * r * k, Math.sin((i / 16) * Math.PI * 2) * r * k);
      mc.globalCompositeOperation = 'source-in';
      mc.fillStyle = color;
      mc.fillRect(0, 0, m.width, m.height);
      out.drawImage(m, 0, 0);
    };
    rim(5.4, TEAM_DARK[side]);
    rim(4, PAPER);
    out.drawImage(art, 0, 0);
    if (flash) {
      out.globalCompositeOperation = 'source-atop';
      out.fillStyle = 'rgba(255,250,235,.62)';
      out.fillRect(0, 0, image.width, image.height);
    }
  }
  cache.set(key, made);
  return made;
}
export const isSpellArt = (id: PelejaCardId): boolean => id in SPELL_ART;
