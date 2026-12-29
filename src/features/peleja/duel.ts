import { create } from 'zustand';
import { PELEJA_CARDS, PELEJA_TICK_MS, PELEJA_TIME, PelejaSim, type PelejaCardId, type PelejaFx, type PelejaHand, type PelejaLive, type PelejaMove, type PelejaSide } from '@/contracts';
import { sfx, startMusic } from './audio';
import { call } from './connection';

/** O que a barra da partida mostra; atualizado algumas vezes por segundo. */
interface DuelHud {
  hand: PelejaHand | null;
  /** Mana livre, em milésimos. */
  breath: number;
  /** Segundos restantes; negativo = contagem para começar. */
  clock: number;
  phase: 'count' | 'regular' | 'double' | 'overtime' | 'over';
  crowns: [number, number];
  yard: PelejaSide | -1;
  picked: PelejaCardId | null;
  /** Mana do parceiro de dupla, em milésimos; null no um contra um. */
  mateBreath: number | null;
  /** Lugares de quem está sem conexão. */
  away: number[];
  /** Última fala de cada lugar. */
  emotes: (number | null)[];
  /** Lugar do parceiro que pediu para entregar. */
  quitting: number | null;
  note: string | null;
}
const blank: DuelHud = {
  hand: null,
  breath: 5000,
  clock: -3,
  phase: 'count',
  crowns: [0, 0],
  yard: -1,
  picked: null,
  mateBreath: null,
  away: [],
  emotes: [null, null, null, null],
  quitting: null,
  note: null,
};
export const useDuel = create<DuelHud>(() => ({ ...blank }));

/**
 * A partida no aparelho: roda a mesma simulação do servidor, com as jogadas
 * que ele carimbou, e confere a impressão digital a cada meio segundo.
 */
class Duel {
  live: PelejaLive | null = null;
  sim: PelejaSim | null = null;
  /** Efeitos do último avanço, para o palco consumir. */
  fx: PelejaFx[] = [];
  /** Jogadas minhas ainda sem resposta: fantasma no campo e mana reservada. */
  pending: { card: PelejaCardId; x: number; y: number; at: number }[] = [];
  private log: PelejaMove[] = [];
  /** Instante local em que o tique 0 aconteceu. */
  private origin = 0;
  private beats = new Map<number, number>();
  private resyncing = false;
  private noteTimer: ReturnType<typeof setTimeout> | null = null;

  get side(): PelejaSide {
    return this.live?.side ?? 0;
  }

  /** Meu lugar na partida (0 a 3); no um contra um é o próprio lado. */
  get seat(): number {
    return this.live?.seat ?? 0;
  }

  start(live: PelejaLive): void {
    useDuel.setState({ ...blank, hand: live.hand });
    this.pending = [];
    this.load(live);
  }
  private load(live: PelejaLive): void {
    this.live = live;
    this.origin = performance.now() - live.tick * PELEJA_TICK_MS;
    this.log = [...live.log];
    this.beats.clear();
    this.rebuild();
    useDuel.setState({ hand: live.hand });
  }
  /** Depois de uma queda ou divergência: o retrato do servidor manda. */
  resync(live: PelejaLive): void {
    if (!this.live || this.live.id !== live.id) return this.start(live);
    this.pending = [];
    this.load(live);
  }
  stop(): void {
    this.live = null;
    this.sim = null;
    this.fx = [];
    this.pending = [];
    if (this.noteTimer) clearTimeout(this.noteTimer);
  }

  private rebuild(): void {
    const { live } = this;
    if (!live) return;
    const goal = Math.floor(this.now());
    this.sim = new PelejaSim([live.players[0].towers, live.players[1].towers], live.duo);
    for (const m of this.log) this.sim.add(m);
    while (this.sim.tick < goal && !this.sim.verdict) this.sim.step();
    this.sim.fx.length = 0;
  }

  /** Tique contínuo, para o desenho interpolar. */
  now(): number {
    return (performance.now() - this.origin) / PELEJA_TICK_MS;
  }

  /** Avança até agora. Chamado a cada quadro. */
  advance(): void {
    const { sim } = this;
    if (!sim) return;
    const goal = Math.floor(this.now());
    // Aba ficou escondida: alcança em silêncio.
    const skip = goal - sim.tick > 40;
    while (sim.tick < goal && !sim.verdict) {
      sim.step();
      const theirs = this.beats.get(sim.tick);
      if (theirs !== undefined) this.check(sim.tick, theirs);
      if (this.sim !== sim) return;
    }
    if (!skip) this.fx.push(...sim.fx);
    sim.fx.length = 0;
    this.publish();
  }

  onMove(m: PelejaMove): void {
    if (!this.sim) return;
    this.log.push(m);
    if ((m.seat ?? m.side) === this.seat) this.pending = this.pending.filter((p) => p.card !== m.card);
    // Chegou atrasada: refaz do começo (uma partida inteira leva poucos milésimos).
    if (!this.sim.add(m)) this.rebuild();
  }
  onHand(hand: PelejaHand): void {
    useDuel.setState((s) => ({ hand, picked: s.picked && hand.cards.includes(s.picked) ? s.picked : null }));
  }
  onBeat(tick: number, hash: number): void {
    const { sim } = this;
    if (!sim) return;
    // Acerta o relógio devagar; salto grande só quando a diferença é grande.
    const drift = tick - this.now();
    if (Math.abs(drift) > 8) this.origin -= drift * PELEJA_TICK_MS;
    else this.origin -= drift * PELEJA_TICK_MS * 0.08;
    if (sim.tick === tick) this.check(tick, hash);
    else if (sim.tick < tick) this.beats.set(tick, hash);
  }
  private check(tick: number, hash: number): void {
    this.beats.delete(tick);
    if (!this.sim || this.sim.hash() === hash || this.resyncing) return;
    this.resyncing = true;
    void call('hello', {}).then((res) => {
      this.resyncing = false;
      if (res.ok && res.data.live && res.data.live.id === this.live?.id) this.resync(res.data.live);
    });
  }
  onLink(seat: number, online: boolean): void {
    useDuel.setState((s) => ({ away: online ? s.away.filter((n) => n !== seat) : [...new Set([...s.away, seat])] }));
  }
  onQuit(seat: number): void {
    if (seat === this.seat || !this.live) return;
    useDuel.setState({ quitting: seat });
    this.say(`${this.live.players[seat].name} quer entregar`);
  }
  onEmote(seat: number, id: number): void {
    sfx('emote');
    const put = (v: number | null) =>
      useDuel.setState((s) => {
        const emotes = [...s.emotes];
        emotes[seat] = v;
        return { emotes };
      });
    put(id);
    setTimeout(() => put(null), 2600);
  }

  // ----- Jogar --------------------------------------------------------------

  pick(card: PelejaCardId | null): void {
    if (card) sfx('card');
    useDuel.setState((s) => ({ picked: s.picked === card ? null : card }));
  }
  spare(): number {
    if (!this.sim) return 0;
    return this.pending.reduce((left, p) => left - PELEJA_CARDS[p.card].cost * 1000, this.sim.spare(this.seat));
  }
  canDrop(card: PelejaCardId, x: number, y: number): boolean {
    return !!this.sim && this.sim.canDrop(this.side, card, x, y);
  }
  /** Solta a carta no ponto do campo; devolve se foi aceita para envio. */
  play(card: PelejaCardId, x: number, y: number): boolean {
    const { hand, phase } = useDuel.getState();
    if (!this.sim || phase === 'count' || phase === 'over' || !hand?.cards.includes(card) || this.pending.some((p) => p.card === card)) return false;
    x = Math.round(x);
    y = Math.round(y);
    if (this.spare() < PELEJA_CARDS[card].cost * 1000) {
      this.say('Falta mana!');
      sfx('error');
      return false;
    }
    if (!this.canDrop(card, x, y)) {
      this.say('Aí não dá!');
      sfx('error');
      return false;
    }
    const ghost = { card, x, y, at: performance.now() };
    this.pending.push(ghost);
    useDuel.setState({ picked: null });
    sfx('drop');
    void call('play', { card, x, y }).then((res) => {
      if (res.ok) return;
      this.pending = this.pending.filter((p) => p !== ghost);
      this.say(res.error.message);
    });
    return true;
  }
  say(note: string): void {
    useDuel.setState({ note });
    if (this.noteTimer) clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => useDuel.setState({ note: null }), 1400);
  }

  private publish(): void {
    const { sim } = this;
    if (!sim) return;
    const t = Math.max(0, sim.tick);
    const s = useDuel.getState();
    const before = this.now() < 0;
    const phase: DuelHud['phase'] = sim.verdict ? 'over' : before ? 'count' : t >= PELEJA_TIME.regular ? 'overtime' : t >= PELEJA_TIME.double ? 'double' : 'regular';
    const end = phase === 'overtime' ? PELEJA_TIME.end : PELEJA_TIME.regular;
    const clock = before ? Math.floor((this.now() * PELEJA_TICK_MS) / 1000) : Math.ceil(((end - t) * PELEJA_TICK_MS) / 1000);
    const breath = Math.max(0, Math.floor(this.spare() / 100) * 100);
    const mateBreath = this.live?.duo ? Math.floor(sim.breath[(this.seat + 2) % 4] / 1000) * 1000 : null;
    const crowns = sim.verdict?.crowns ?? sim.crowns();
    if (phase !== s.phase) {
      if (phase === 'regular') startMusic();
      if (phase === 'double') this.say('Mana em dobro!');
      if (phase === 'overtime') this.say('Morte súbita! Quem derrubar, vence');
      if (phase === 'double' || phase === 'overtime') startMusic(true);
    }
    if (phase === 'count' && clock !== s.clock) sfx('count');
    if (phase !== s.phase || clock !== s.clock || breath !== s.breath || mateBreath !== s.mateBreath || crowns[0] !== s.crowns[0] || crowns[1] !== s.crowns[1] || sim.yard.side !== s.yard)
      useDuel.setState({ phase, clock, breath, mateBreath, crowns, yard: sim.yard.side });
  }
}
export const duel = new Duel();
