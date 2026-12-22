import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tagIndex, findTags, prepare, filterTasks, chipsFor, fmtDate, esc } from '../www/js/lib.js';
import { createStore } from '../www/js/store.js';

const data = JSON.parse(readFileSync(new URL('../www/data/tasks.json', import.meta.url)));
const { tasks } = prepare(data);
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const fresh = async () => { const s = createStore({ local: mem(), prefs: null }); await s.load(); return s; };
const find = (re) => tasks.find((t) => re.test(t.first));

test('row text joins the whole brief so setup lines read in context', () => {
  assert.match(find(/^In the lab there is a watermelon/).first, /Eat as much watermelon as possible/);
});

test('real data: known tasks import with the right show, episode and format', () => {
  const t = find(/^Bring in the best drinking vessel/);
  assert.equal(t.where, 'UK · S11 E2'); assert.equal(t.format, 'prize'); assert.equal(t.aired, '2021-03-25');
  const n = find(/^Act out the nursery rhymes/);
  assert.equal(n.where, 'UK · S11 E3'); assert.equal(n.format, 'live'); assert.ok(n.flags.includes('team'));
});

test('library hides grouping-only rows and keeps every other task', () => {
  assert.equal(tasks.length, data.tasks.filter((t) => !t.parent).length);
  assert.ok(tasks.length > 4400);
});

test('search matches brief text, tags and show code; all words must match', async () => {
  const s = await fresh();
  const r = filterTasks(tasks, { query: 'drinking vessel' }, s);
  assert.match(r[0].first, /best drinking vessel/i, 'exact phrase ranks first');
  assert.ok(filterTasks(tasks, { query: 'zzqqxx' }, s).length === 0);
});

test('a task number finds that task, with or without #, whatever the filters', async () => {
  const s = await fresh();
  const one = tasks.find((x) => x.no);
  for (const q of [String(one.no), `#${one.no}`, ` ${one.no} `]) {
    const r = filterTasks(tasks, { query: q, fmt: ['zz'], scope: 'fav' }, s);
    assert.deepEqual(r.map((x) => x.id), [one.id]);
  }
});

test('hidden tasks leave every list except Hidden; favorites filter works', async () => {
  const s = await fresh();
  const t = find(/^Bring in the best drinking vessel/);
  s.toggleFav(t.id);
  assert.deepEqual(filterTasks(tasks, { scope: 'fav' }, s).map((x) => x.id), [t.id]);
  s.toggleHidden(t.id);
  assert.equal(filterTasks(tasks, { scope: 'all' }, s).some((x) => x.id === t.id), false);
  assert.equal(filterTasks(tasks, { fmt: ['prize'] }, s).some((x) => x.id === t.id), false);
  assert.deepEqual(filterTasks(tasks, { scope: 'hidden' }, s).map((x) => x.id), [t.id]);
  assert.equal(filterTasks(tasks, { scope: 'fav' }, s).length, 0);
});

test('format, flag and home-friendly filters', async () => {
  const s = await fresh();
  assert.ok(filterTasks(tasks, { fmt: ['live'] }, s).every((t) => t.format === 'live'));
  assert.ok(filterTasks(tasks, { types: ['team'] }, s).every((t) => t.flags.includes('team')));
  assert.equal(filterTasks(tasks, { types: ['home'] }, s).length, tasks.filter((t) => t.home).length);
  const both = filterTasks(tasks, { fmt: ['prize', 'live'], types: ['home'] }, s);
  assert.ok(both.length > 0 && both.every((t) => ['prize', 'live'].includes(t.format) && t.home));
  assert.ok(filterTasks(tasks, { show: 1 }, s).every((t) => t.show === 1));
});

test('chips and dates read as designed', () => {
  assert.deepEqual(chipsFor(find(/^Bring in the best drinking vessel/)), ['PRIZE', 'CREATIVE']);
  assert.equal(fmtDate('2021-03-25'), '25 Mar 2021');
  assert.equal(esc('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});

test('tags: thousands indexed, most used first, searchable, each pick narrows', async () => {
  const idx = tagIndex(tasks);
  assert.ok(idx.length > 6000);
  assert.ok(idx[0][1] >= idx[1][1]);
  const b = findTags(idx, 'ballo');
  assert.equal(b[0][0], 'balloons');
  const s = await fresh();
  const one = filterTasks(tasks, { tags: ['balloons'] }, s);
  const two = filterTasks(tasks, { tags: ['balloons', 'water'] }, s);
  assert.ok(one.length > 100 && two.length > 0 && two.length < one.length, 'each tag narrows the list');
  assert.ok(two.every((x) => x.tags.includes('balloons') && x.tags.includes('water')));
});

test('with nothing typed, tag suggestions are things, not filler words', () => {
  const top = findTags(tagIndex(tasks), '', 10).map(([g]) => g);
  assert.ok(!top.includes('most') && !top.includes('fastest'));
  assert.ok(top.includes('food') || top.includes('balls'));
});

test('setup and length filters', () => {
  const store = { isHidden: () => false, isFav: () => false, avgTime: () => null };
  const ts = [
    { id: 1, flags: [], tags: [], hay: 'a', brief: [{ text: ['x'] }], est: { setup: 'none', length: 'u2' } },
    { id: 2, flags: [], tags: [], hay: 'a', brief: [{ text: ['You have 20 minutes.'] }], est: { setup: 'props', length: 'u2' } },
  ];
  assert.deepEqual(filterTasks(ts, { setup: ['props'] }, store).map((t) => t.id), [2]);
  assert.deepEqual(filterTasks(ts, { len: ['u2'] }, store).map((t) => t.id), [1]);
  assert.deepEqual(filterTasks(ts, { len: ['10-30'] }, store).map((t) => t.id), [2]);
});

test('filters can leave things out', () => {
  const store = { isHidden: () => false, isFav: () => false, avgTime: () => null };
  const ts = [
    { id: 1, show: 10, format: 'prize', flags: ['team'], tags: ['eggs'], hay: 'a', brief: [], est: { setup: 'none', length: 'u2' } },
    { id: 2, show: 1, format: 'filmed', flags: [], tags: ['water'], hay: 'a', brief: [], est: { setup: 'props', length: '2-10' } },
  ];
  const ids = (o) => filterTasks(ts, o, store).map((t) => t.id);
  assert.deepEqual(ids({ x: { show: ['10'] } }), [2]);
  assert.deepEqual(ids({ x: { fmt: ['prize'] } }), [2]);
  assert.deepEqual(ids({ x: { types: ['team'] } }), [2]);
  assert.deepEqual(ids({ x: { tags: ['water'] } }), [1]);
  assert.deepEqual(ids({ x: { setup: ['props'] } }), [1]);
  assert.deepEqual(ids({ show: ['1', '10'], x: { len: ['u2'] } }), [2]);
});

test('your edits lay over the original and can be undone', async () => {
  const { applyEdit, paras } = await import('../www/js/lib.js');
  const t = { brief: [{ note: 'Part 1', text: ['In the lab there is a melon.', 'Your time starts now.'] }], first: 'In the lab there is a melon.', hay: 'lab melon', need: ['melon'] };
  applyEdit(t, { brief: paras('In the kitchen there is a melon.\n\nGo.'), need: ['melon', 'tarp'] });
  assert.deepEqual(t.brief, [{ text: ['In the kitchen there is a melon.', 'Go.'] }]);
  assert.equal(t.first, 'In the kitchen there is a melon. Go.');
  assert.ok(t.hay.includes('kitchen') && t.hay.includes('lab'));
  assert.deepEqual(t.need, ['melon', 'tarp']);
  applyEdit(t, null);
  assert.equal(t.brief[0].note, 'Part 1'); assert.deepEqual(t.need, ['melon']); assert.equal(t.edit, null);
});
