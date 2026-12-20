import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare } from '../www/js/lib.js';
import { createStore } from '../www/js/store.js';
import { playersFromNames, pool, pickTasks, swapTask, judgeFor, totals, scorers, isScored, leaders, tiebreakPool, defaultTeams, DEFAULT_SETTINGS, resolveTeams } from '../www/js/game.js';

const { tasks } = prepare(JSON.parse(readFileSync(new URL('../www/data/tasks.json', import.meta.url))));
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const fresh = async () => { const s = createStore({ local: mem(), prefs: null }); await s.load(); return s; };
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };
const P = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

test('pool respects types, home-friendly, hidden, played; never includes tie-breakers or unknown briefs', async () => {
  const s = await fresh();
  const p = pool(tasks, { ...DEFAULT_SETTINGS, types: { prize: 'in' }, home: true }, s);
  assert.ok(p.length > 0);
  assert.ok(p.every((t) => t.format === 'prize' && t.home && !t.flags.includes('tiebreak') && t.brief.length));
  s.toggleHidden(p[0].id); s.markPlayed(p[1].id, 'g');
  const p2 = pool(tasks, { ...DEFAULT_SETTINGS, types: { prize: 'in' }, home: true }, s);
  assert.equal(p2.some((t) => t.id === p[0].id), false);
  assert.equal(p2.some((t) => t.id === p[1].id), false);
  assert.ok(pool(tasks, { ...DEFAULT_SETTINGS, skipPlayed: false, types: ['prize'], home: true }, s).some((t) => t.id === p[1].id));
});

test('custom tasks join the pool only when switched on', async () => {
  const s = await fresh();
  const mine = [{ id: 'c1', brief: [{ text: ['Mine'] }], flags: [], format: 'prize', home: true }];
  assert.equal(pool(tasks, { ...DEFAULT_SETTINGS }, s, mine).some((t) => t.id === 'c1'), false);
  assert.equal(pool(tasks, { ...DEFAULT_SETTINGS, custom: true }, s, mine).some((t) => t.id === 'c1'), true);
});

test('picks the asked number with no repeats; swap replaces one with an unused task', () => {
  const cands = tasks.slice(0, 50);
  const ids = pickTasks(cands, 5, seq([0.1, 0.7, 0.3, 0.9, 0.5]));
  assert.equal(ids.length, 5); assert.equal(new Set(ids).size, 5);
  const sw = swapTask(ids, 2, cands, () => 0);
  assert.equal(sw.length, 5); assert.equal(new Set(sw).size, 5); assert.notEqual(sw[2], ids[2]);
});

test('rotating judge cycles through players and does not score', () => {
  const g = { players: P, settings: { rotate: true }, results: [] };
  assert.deepEqual([0, 1, 2, 3].map((i) => judgeFor(g, i)), ['a', 'b', 'c', 'a']);
  assert.deepEqual(scorers(g, 1, {}), ['a', 'c']);
  assert.equal(judgeFor({ ...g, settings: { rotate: false } }, 0), null);
});

test('totals add points and bonus; DQ scores zero', () => {
  const g = { players: P, settings: {}, results: [
    { points: { a: 5, b: 3, c: 1 }, bonus: { c: 1 } },
    { points: { a: 2, b: 4, c: 5 }, dq: { c: true } },
  ] };
  assert.deepEqual(totals(g), { a: 7, b: 7, c: 2 });
  assert.deepEqual(leaders(g).map((p) => p.id), ['a', 'b']);
});

test('team tasks give each member the team score', () => {
  const g = { players: P, settings: {}, results: [{ teams: { A: ['a', 'c'], B: ['b'] }, points: { A: 4, B: 2 }, bonus: { B: 1 } }] };
  assert.deepEqual(totals(g), { a: 4, b: 3, c: 4 });
  assert.deepEqual(resolveTeams(g.results[0]).points, { a: 4, c: 4, b: 2 });
  assert.equal(isScored(g, 0, { teams: { A: ['a'], B: ['b'] }, points: { A: 1 } }), false);
  assert.equal(isScored(g, 0, { teams: { A: ['a'], B: ['b'] }, points: { A: 1 }, dq: { B: true } }), true);
  assert.deepEqual(defaultTeams(P), { A: ['a', 'c'], B: ['b'] });
});

test('tie-breaker pool is real tie-breaker tasks only', async () => {
  const s = await fresh();
  const tb = tiebreakPool(tasks, s);
  assert.ok(tb.length > 20);
  assert.ok(tb.every((t) => t.flags.includes('tiebreak')));
});

test('types can be left out; old list format still works', async () => {
  const s = await fresh();
  const noLive = pool(tasks, { ...DEFAULT_SETTINGS, skipPlayed: false, types: { live: 'out', team: 'out' } }, s);
  assert.ok(noLive.length > 1000);
  assert.ok(noLive.every((t) => t.format !== 'live' && !t.flags.includes('team')));
  const mixed = pool(tasks, { ...DEFAULT_SETTINGS, skipPlayed: false, types: { live: 'in', physical: 'out' } }, s);
  assert.ok(mixed.length > 0 && mixed.every((t) => t.format === 'live' && !t.flags.includes('physical')));
  assert.ok(pool(tasks, { ...DEFAULT_SETTINGS, skipPlayed: false, types: ['prize'] }, s).every((t) => t.format === 'prize'));
});

test('player names: blanks filled, repeats kept apart, ids stable across games', () => {
  const p = playersFromNames([{ name: 'Justin', color: '#1' }, { name: '', color: '#2' }, { name: 'justin ', color: '#3' }]);
  assert.deepEqual(p.map((x) => x.name), ['Justin', 'Player 2', 'justin']);
  assert.deepEqual(p.map((x) => x.id), ['n:justin', 'n:player 2', 'n:justin#2']);
});

test('game tags: include any, leave out any', async () => {
  const s = await fresh();
  const p = pool(tasks, { ...DEFAULT_SETTINGS, skipPlayed: false, tags: { balloons: 'in', water: 'out' } }, s);
  assert.ok(p.length > 50 && p.every((t) => t.tags.includes('balloons') && !t.tags.includes('water')));
});
