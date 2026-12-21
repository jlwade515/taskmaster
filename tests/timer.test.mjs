import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { timerFor, shownBrief, pointsFromTimes, fmt } from '../www/js/timer.js';

const data = JSON.parse(readFileSync(new URL('../www/data/tasks.json', import.meta.url)));
const find = (re) => data.tasks.find((t) => t.brief.some((b) => b.text.some((x) => re.test(x))));

test('stated time becomes a countdown', () => {
  const t = timerFor(find(/watermelon as possible/));
  assert.equal(t.mode, 'down'); assert.equal(t.secs, 60);
});

test('fastest wins becomes a stopwatch per player', () => {
  const t = timerFor(find(/emerge from the tent wearing the onesie/));
  assert.equal(t.mode, 'up'); assert.equal(t.goal, 'fastest');
});

test('prize tasks and multi-day tasks have no timer', () => {
  assert.equal(timerFor(find(/best drinking vessel/)).mode, 'none');
  assert.equal(timerFor({ format: 'filmed', brief: [{ text: ['Grow the tallest plant. You have two weeks.'] }] }).mode, 'none');
});

test('every task gets a timer decision', () => {
  const counts = {};
  for (const t of data.tasks.filter((x) => x.brief.length)) { const m = timerFor(t).mode; counts[m] = (counts[m] || 0) + 1; }
  assert.ok(counts.down > 1500 && counts.up > 900 && counts.none > 600, JSON.stringify(counts));
});

test('the closing line is taken out of the shown brief', () => {
  const b = shownBrief({ brief: [{ text: ['Count the beans in the baked bean tin. Your time starts now.'] }] });
  assert.deepEqual(b[0].text, ['Count the beans in the baked bean tin.']);
  assert.deepEqual(shownBrief({ brief: [{ text: ['Do it.', 'Your time starts now.'] }] })[0].text, ['Do it.']);
});

test('points from times: fastest first, ties share, never below 1', () => {
  assert.deepEqual(pointsFromTimes({ a: 30, b: 12, c: 30, d: 50 }, 'fastest'), { b: 5, a: 4, c: 4, d: 2 });
  assert.deepEqual(pointsFromTimes({ a: 30, b: 12 }, 'longest'), { a: 5, b: 4 });
  assert.equal(fmt(3725), '1:02:05'); assert.equal(fmt(65), '1:05');
});

test('last one standing tasks are knock-outs, not clocks', () => {
  const t = data.tasks.find((x) => x.id === 110);
  assert.equal(timerFor(t).mode, 'elim');
});

import { lengthOf, setupOf, bucketOf } from '../www/js/timer.js';
test('length: your own timing first, then the stated limit, then the estimate', () => {
  const t = { format: 'filmed', flags: [], brief: [{ text: ['Build a tower. Fastest wins.'] }], est: { setup: 'props', length: '2-10' } };
  assert.deepEqual(lengthOf(t), { bucket: '2-10', text: '2–10 min', est: true });
  assert.equal(lengthOf(t, 75).text, '~1:15'); assert.equal(lengthOf(t, 75).est, false); assert.equal(lengthOf(t, 75).bucket, 'u2');
  const d = { format: 'filmed', flags: [], brief: [{ text: ['You have 20 minutes.'] }], est: { setup: 'none', length: 'u2' } };
  assert.equal(lengthOf(d).text, '20:00'); assert.equal(lengthOf(d).bucket, '10-30'); assert.equal(lengthOf(d).est, false);
  assert.deepEqual(setupOf(t), { level: 'props', text: 'Special props', est: true });
  assert.equal(setupOf({}).text, '—');
  assert.equal(bucketOf(1800), '30+');
});
test('every task with a brief has a setup estimate', () => {
  const sure = data.tasks.filter((t) => t.brief.length);
  assert.equal(sure.filter((t) => !t.est?.setup).length, 0);
});

test('a time limit, length and setup set with the pencil win', async () => {
  const { timerFor, lengthOf, setupOf, statedSecs } = await import('../www/js/timer.js');
  const t = { format: 'filmed', brief: [{ text: ['Eat a melon. You have one minute.'] }], est: { setup: 'props', length: 'u2' } };
  assert.equal(timerFor(t).secs, 60);
  const e = { ...t, _base: { brief: t.brief }, edit: { secs: 300, len: '10-30', setup: 'none' } };
  assert.equal(timerFor(e).mode, 'down');
  assert.equal(timerFor(e).secs, 300);
  assert.equal(lengthOf(e).bucket, '10-30');
  assert.equal(setupOf(e).level, 'none');
  assert.equal(statedSecs(e), 60);
  const off = { ...t, edit: { secs: null } };
  assert.equal(timerFor(off).mode, 'none');
});
