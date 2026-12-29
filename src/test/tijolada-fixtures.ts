import { DEFAULT_TIJO_RULES, tijoNewBody, tijoPack, type TijoBody, type TijoFrameMessage, type TijoFramePlayer, type TijoMe, type TijoRoomState, type TijoSeatPlayer } from '@/contracts';

export const NAMES = ['Ana', 'Bia', 'Caio', 'Duda', 'Edu', 'Fê', 'Gui', 'Hugo', 'Iara', 'João'];
export const userId = (seat: number) => `00000000-0000-4000-8000-0000000000${String(seat + 10)}`;

export function seatPlayer(seat: number, over: Partial<TijoSeatPlayer> = {}): TijoSeatPlayer {
  return { seat, userId: userId(seat), nickname: NAMES[seat], character: null, bot: false, ready: false, connected: true, reconnectDeadline: null, ...over };
}

export function seatsWith(...players: TijoSeatPlayer[]): (TijoSeatPlayer | null)[] {
  return Array.from({ length: 10 }, (_, i) => players.find((p) => p.seat === i) ?? null);
}

/** Ana (vermelho, lugar 0) contra Fê (azul, lugar 5). */
export function roomState(over: Partial<TijoRoomState> = {}): TijoRoomState {
  return {
    code: 'ABC234',
    version: 1,
    hostId: userId(0),
    isPublic: true,
    stake: 30,
    rules: { ...DEFAULT_TIJO_RULES },
    phase: 'PLAYING',
    lobbyStatus: null,
    seats: seatsWith(seatPlayer(0), seatPlayer(5)),
    result: null,
    ...over,
  };
}

export const framePlayer = (seat: number, over: Partial<{ x: number; z: number; flags: number; kills: number; deaths: number }> = {}): TijoFramePlayer => {
  const o = { x: seat < 5 ? -20 : 20, z: 0, flags: 3, kills: 0, deaths: 0, ...over };
  return [seat, o.x * 100, 0, o.z * 100, 0, 0, 0, o.flags, 1, o.kills, o.deaths];
};

export const me = (over: Partial<TijoMe> = {}, body: Partial<TijoBody> = {}): TijoMe => ({
  tick: 1,
  seq: 0,
  b: tijoPack({ ...tijoNewBody(-20, 0), ...body }),
  hp: 100,
  armor: 0,
  helmet: false,
  money: 800,
  dead: 0,
  buy: 10,
  blind: 0,
  ev: [],
  ...over,
});

export function frame(over: Partial<TijoFrameMessage> = {}): TijoFrameMessage {
  return { tick: 1, phase: 'play', left: 0, clock: 290, overtime: false, score: [0, 0], p: [framePlayer(0), framePlayer(5)], g: [], sm: [], ev: [], me: me(), ...over };
}
