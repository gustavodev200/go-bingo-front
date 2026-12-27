'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import {
  MARE_NAMESPACE,
  MareClientEvents,
  MareServerEvents,
  type Ack,
  type MareAct,
  type MareClientAckData,
  type MareCreateInput,
  type MareInput,
  type MareServerEvent,
  type MareServerPayloads,
  type MareSnapshot,
  type MareWorldInfo,
} from '@/contracts';
import { createSocket } from '@/lib/socket';
import { useMareStore } from './store';

const ACK_TIMEOUT_MS = 8_000;
const CONNECT_TIMEOUT_MS = 10_000;
const RETRY_MS = 1_500;
const MAX_ATTEMPTS = 5;

let shared: Socket | null = null;
export function mareSocket(): Socket {
  shared ??= createSocket(MARE_NAMESPACE);
  return shared;
}

export async function emitMare<E extends keyof MareClientAckData>(socket: Socket, event: E, payload: object = {}): Promise<Ack<MareClientAckData[E]>> {
  try {
    return (await socket.timeout(ACK_TIMEOUT_MS).emitWithAck(event, payload)) as Ack<MareClientAckData[E]>;
  } catch {
    return { ok: false, error: { code: 'INTERNAL', message: 'Sem resposta do servidor' } };
  }
}

function connected(socket: Socket): Promise<boolean> {
  if (socket.connected) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      socket.off('connect', yes);
      socket.off('connect_error', no);
      resolve(ok);
    };
    const yes = () => done(true);
    const no = () => done(false);
    const timer = setTimeout(no, CONNECT_TIMEOUT_MS);
    socket.on('connect', yes);
    socket.on('connect_error', no);
    socket.connect();
  });
}

const OFFLINE = { ok: false, error: { code: 'INTERNAL', message: 'Sem conexão com o servidor' } } as const;

export async function createMareWorld(input: MareCreateInput): Promise<Ack<{ code: string }>> {
  const socket = mareSocket();
  return (await connected(socket)) ? emitMare(socket, 'mare:create', input) : OFFLINE;
}

const LIST_MS = 8_000;

/** Worlds to pick from, refreshed while the lobby is open. */
export function useMareWorlds(): { worlds: MareWorldInfo[] | null; error: string | null } {
  const [state, setState] = useState<{ worlds: MareWorldInfo[] | null; error: string | null }>({ worlds: null, error: null });
  useEffect(() => {
    let active = true;
    const load = async () => {
      const socket = mareSocket();
      const res = (await connected(socket)) ? await emitMare(socket, 'mare:list') : OFFLINE;
      if (!active) return;
      setState((s) => (res.ok ? { worlds: res.data, error: null } : { ...s, error: res.error.message }));
    };
    void load();
    const timer = setInterval(() => void load(), LIST_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return state;
}

/** What the running game needs to hear straight from the socket. */
export interface MareListener {
  start(snapshot: MareSnapshot): void;
  frame(f: MareServerPayloads['mare:frame']): void;
  world(d: MareServerPayloads['mare:world']): void;
  fx(list: MareServerPayloads['mare:fx']): void;
}

export interface MareActions {
  act(action: MareAct): void;
  input(msg: MareInput): void;
}

/** Joins a world and keeps store and game in sync; joins again after every reconnection. */
export function useMareWorld(code: string, listener: MareListener): MareActions {
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const store = useMareStore.getState;
    store().reset();
    const socket = mareSocket();
    const bound: (() => void)[] = [];
    const listen = (event: string, fn: (payload: never) => void) => {
      socket.on(event, fn as (payload: unknown) => void);
      bound.push(() => socket.off(event, fn as (payload: unknown) => void));
    };
    const on = <E extends MareServerEvent>(event: E, fn: (payload: MareServerPayloads[E]) => void) => listen(event, fn as (payload: never) => void);

    // Until the snapshot arrives, events belong to a world this client has not drawn yet.
    let ready = false;
    on(MareServerEvents.FRAME, (f) => ready && listener.frame(f));
    on(MareServerEvents.WORLD, (d) => {
      if (!ready) return;
      listener.world(d);
      if (d.players) store().applyPlayers(d.players);
    });
    on(MareServerEvents.FX, (list) => {
      if (!ready) return;
      for (const fx of list) if (fx.k === 'gain') store().gain(fx.item, fx.n);
      listener.fx(list);
    });
    on(MareServerEvents.ME, (part) => ready && store().patchMe(part));
    on(MareServerEvents.CHAT, (msg) => store().say(msg));
    on(MareServerEvents.DEAD, ({ by, seconds }) => useMareStore.setState({ dead: { by, until: Date.now() + seconds * 1000 }, panel: null }));
    on(MareServerEvents.RESET, ({ message }) => useMareStore.setState({ exit: message }));

    const join = async (attempt: number): Promise<void> => {
      const res = await emitMare(socket, 'mare:join', { code });
      if (!active || store().exit) return;
      if (res.ok) {
        store().joined(res.data);
        listener.start(res.data);
        ready = true;
      } else if (res.error.code === 'INTERNAL' && attempt < MAX_ATTEMPTS) {
        useMareStore.setState({ connection: 'reconnecting' });
        timer = setTimeout(() => void join(attempt + 1), RETRY_MS);
      } else useMareStore.setState({ exit: res.error.message });
    };
    listen('connect', () => {
      clearTimeout(timer);
      if (!store().exit) void join(1);
    });
    listen('disconnect', () => {
      ready = false;
      useMareStore.setState({ connection: 'reconnecting' });
    });
    listen('connect_error', (error: Error) => useMareStore.setState(error.message === 'UNAUTHENTICATED' ? { exit: 'Sua sessão expirou. Entre de novo.' } : { connection: 'reconnecting' }));

    if (socket.connected) void join(1);
    else socket.connect();
    return () => {
      active = false;
      clearTimeout(timer);
      for (const off of bound) off();
      socket.disconnect();
    };
  }, [code, listener]);

  return useMemo<MareActions>(
    () => ({
      act: (action) => {
        void emitMare(mareSocket(), 'mare:act', action).then((res) => {
          // One toast at a time: holding the button on something refused must not flood the screen.
          if (!res.ok && res.error.code !== 'RATE_LIMITED') toast.error(res.error.message, { id: 'mare', duration: 1800 });
        });
      },
      input: (msg) => {
        const socket = mareSocket();
        if (socket.connected) socket.emit(MareClientEvents.INPUT, msg);
      },
    }),
    [],
  );
}
