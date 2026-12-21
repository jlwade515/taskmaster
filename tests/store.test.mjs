import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../www/js/store.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('favorite and hide persist across reloads', async () => {
  const local = mem(); let t = 1;
  const a = createStore({ local, prefs: null, now: () => t++ }); await a.load();
  a.toggleFav('t1'); a.toggleHidden('t2');
  const b = createStore({ local, prefs: null }); await b.load();
  assert.equal(b.isFav('t1'), true); assert.equal(b.isHidden('t2'), true); assert.equal(b.isFav('t2'), false);
});

test('hiding a favorite removes it from favorites; showing again keeps it unfavorited', async () => {
  const s = createStore({ local: mem(), prefs: null }); await s.load();
  s.toggleFav('x'); assert.equal(s.toggleHidden('x'), true); assert.equal(s.isFav('x'), false);
  assert.equal(s.toggleHidden('x'), false); assert.equal(s.isHidden('x'), false); assert.equal(s.isFav('x'), false);
});

test('newest copy wins between localStorage and Preferences', async () => {
  const local = mem(); const store = new Map();
  const prefs = { get: async ({ key }) => ({ value: store.get(key) ?? null }), set: async ({ key, value }) => store.set(key, value) };
  local.setItem('taskmaster.v1', JSON.stringify({ v: 1, savedAt: 5, fav: { old: 1 } }));
  store.set('taskmaster.v1', JSON.stringify({ v: 1, savedAt: 9, fav: { new: 1 } }));
  const s = createStore({ local, prefs }); await s.load();
  assert.equal(s.isFav('new'), true); assert.equal(s.isFav('old'), false);
});

test('played count tracks every game', async () => {
  const s = createStore({ local: mem(), prefs: null }); await s.load();
  s.markPlayed('t', 'g1'); s.markPlayed('t', 'g2');
  assert.equal(s.timesPlayed('t'), 2); assert.equal(s.timesPlayed('u'), 0);
});

test('corrupt saved data starts clean instead of crashing', async () => {
  const local = mem(); local.setItem('taskmaster.v1', '{not json');
  const s = createStore({ local, prefs: null }); await s.load();
  assert.deepEqual(s.state.fav, {});
});

test('current game and players survive a reload', async () => {
  const local = mem();
  const a = createStore({ local, prefs: null }); await a.load();
  a.put('players', [{ id: 'p1', name: 'Justin', color: '#2F6FDE' }]);
  a.put('current', { id: 'g1', cur: 2 });
  const b = createStore({ local, prefs: null }); await b.load();
  assert.equal(b.state.players[0].name, 'Justin'); assert.equal(b.state.current.cur, 2);
});

test('quick runs and real timings are kept', async () => {
  const local = mem(); const s = createStore({ local, prefs: null });
  await s.load();
  s.addRun({ id: 'r1', taskId: 2 }); s.addTimes(2, [60, 0, 90]);
  assert.equal(s.avgTime(2), 75); assert.equal(s.avgTime(3), null);
  const s2 = createStore({ local, prefs: null }); await s2.load();
  assert.equal(s2.state.runs.length, 1); assert.deepEqual(s2.state.times[2], [60, 90]);
});

test('saved setup gets plain colors in order, once', async () => {
  const { orderSetupColors, COLORS } = await import('../www/js/game.js');
  const st = { setup: { names: [{ name: 'A', color: '#8A5A2B' }, { name: 'B', color: '#8C8C8C' }] }, games: [{ players: [{ color: '#8A5A2B' }] }] };
  assert.equal(orderSetupColors(st), true);
  assert.deepEqual(st.setup.names.map((p) => p.color), [COLORS[0], COLORS[1]]);
  assert.equal(st.games[0].players[0].color, '#8A5A2B');
  st.setup.names[0].color = COLORS[5];
  assert.equal(orderSetupColors(st), false);
  assert.equal(st.setup.names[0].color, COLORS[5]);
});
