import { mareMe, mareSnapshot } from '@/test/mare-fixtures';
import { loadSettings, useMareStore } from './store';

const store = () => useMareStore.getState();
beforeEach(() => {
  localStorage.clear();
  store().reset();
});

describe('useMareStore', () => {
  it('starts from the snapshot and merges changes of the player', () => {
    store().joined(mareSnapshot());
    expect(store()).toMatchObject({ connection: 'online', pid: 1, dead: null });
    store().patchMe({ bench: 2 });
    expect(store().me).toMatchObject({ bench: 2, held: 0 });
    store().applyPlayers([{ pid: 2, name: 'Beto', online: false, team: 0 }]);
    expect(store().players.get(2)?.online).toBe(false);
  });

  it('opens the backpack with a container and closes it when the container goes', () => {
    store().patchMe({ bench: 1 });
    expect(store().me).toBeNull();
    store().joined(mareSnapshot());
    store().patchMe({ box: { kind: 'chest', id: 4, title: 'Baú', slots: [] } });
    expect(store().panel).toBe('bag');
    store().patchMe({ box: null });
    expect(store().panel).toBeNull();
  });

  it('closes panels on death and clears the screen on return', () => {
    store().joined(mareSnapshot({ me: mareMe({ dead: true }) }));
    expect(store().dead).not.toBeNull();
    store().open('map');
    store().patchMe({ dead: true });
    expect(store().panel).toBeNull();
    store().patchMe({ dead: false });
    expect(store().dead).toBeNull();
  });

  it('adds up gains of the same item and lets them fade', () => {
    vi.useFakeTimers();
    store().gain('wood', 10);
    store().gain('stone', 5);
    store().gain('wood', 15);
    expect(store().gains.map((g) => [g.item, g.n])).toEqual([['stone', 5], ['wood', 25]]);
    vi.advanceTimersByTime(3000);
    expect(store().gains).toEqual([]);
    vi.useRealTimers();
  });

  it('keeps the last 60 messages', () => {
    for (let i = 0; i < 70; i++) store().say({ from: 'Ana', to: 'all', text: `${i}` });
    expect(store().chat).toHaveLength(60);
    expect(store().chat[59].text).toBe('69');
  });

  it('remembers settings and survives broken ones', () => {
    store().setSettings({ volume: 0.2, quality: 'low' });
    expect(loadSettings()).toMatchObject({ volume: 0.2, quality: 'low', sensitivity: 1 });
    localStorage.setItem('mare:settings', JSON.stringify({ sensitivity: 99, volume: 'x', quality: 'ultra' }));
    expect(loadSettings()).toEqual({ sensitivity: 3, volume: 0.7, quality: 'auto', invertY: false });
    localStorage.setItem('mare:settings', '{');
    expect(loadSettings().volume).toBe(0.7);
  });
});
