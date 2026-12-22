import { lengthOf, setupOf } from './timer.js';
// Task data helpers: filtering, labels, search. No DOM here so it can be unit tested.
export const FORMATS = ['prize', 'filmed', 'live', 'homework'];
export const FLAGS = ['team', 'solo', 'creative', 'mental', 'physical', 'social', 'split', 'special', 'tiebreak'];
export const LABEL = { tiebreak: 'TIE-BREAKER', home: 'HOME-FRIENDLY' };
export const label = (k) => LABEL[k] || k.toUpperCase();

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Your own wording for a task (and its host setup) laid over the original. snap holds only what
// differs from the original: brief (paragraphs), need (Get ready items), places, presentation, notes.
export function applyEdit(t, snap) {
  t._base ||= { brief: t.brief, first: t.first, hay: t.hay, need: t.need };
  Object.assign(t, t._base);
  t.edit = snap || null;
  if (snap?.brief) {
    t.brief = [{ text: snap.brief }];
    t.first = snap.brief.join(' ').replace(/\s*\n\s*/g, ' ').replace(/\s*your time starts now\.?\s*$/i, '');
    t.hay = `${t._base.hay} ${snap.brief.join(' ').toLowerCase()}`;
  }
  if (snap?.need) t.need = snap.need;
  return t;
}
// A game's own wording for a task: a copy with the game's edit laid over it; the Library keeps the original.
export function withGameEdit(t, e) {
  if (!t || !e) return t;
  const c = Object.assign(Object.create(Object.getPrototypeOf(t)), t);
  c.brief = [{ text: e.brief }];
  c.first = e.brief.join(' ').replace(/\s*\n\s*/g, ' ').replace(/\s*your time starts now\.?\s*$/i, '');
  c.edit = { ...(t.edit || {}), secs: e.secs };
  c.gameEdit = true;
  return c;
}
export const paras = (text) => text.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);

export function prepare(data) {
  tagKinds = data.tagKinds || {};
  const shows = new Map(data.shows.map((s) => [s.id, s]));
  const tasks = data.tasks.filter((t) => !t.parent).map((t) => {
    const first = t.brief.flatMap((b) => b.text).join(' ').replace(/\s*\n\s*/g, ' ').replace(/\s*your time starts now\.?\s*$/i, '') || t.title || '';
    const show = shows.get(t.show);
    const where = [show?.code, [t.season, t.episode != null ? `E${t.episode}` : null].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    const hay = [t.title, ...t.brief.flatMap((b) => b.text), ...t.tags, show?.name, show?.code, where].join(' ').toLowerCase();
    return { ...t, first, where, showName: show?.name || '', hay };
  });
  // Numbered in air-date order, so the Library starts at #1.
  tasks.sort((a, b) => (a.no ?? 1e9) - (b.no ?? 1e9));
  return { tasks, shows: data.shows, source: data.source };
}

// scope: 'all' | 'fav' | 'mine' | 'hidden'. Within Format or Type, any picked one matches;
// Format and Type and Show must all match. 'home' counts as a type.
// Each filter can include (any picked one matches; tags: all must match) or leave out (x: none may match).
export function filterTasks(tasks, { scope = 'all', show = null, fmt = [], types = [], tags = [], setup = [], len = [], query = '', x = {} }, store) {
  const shows = show == null ? [] : [].concat(show).map(String);
  const xs = { fmt: [], types: [], tags: [], setup: [], len: [], show: [], ...x };
  const isType = (t, k) => (k === 'home' ? t.home : t.flags.includes(k));
  // A task number (3391 or #3391) finds that task, whatever the filters.
  const num = query.trim().match(/^#?(\d+)$/);
  if (num) return tasks.filter((t) => t.no === Number(num[1]));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return tasks.filter((t) => {
    const hidden = store.isHidden(t.id);
    if (scope === 'hidden') { if (!hidden) return false; }
    else if (hidden) return false;
    if (scope === 'fav' && !store.isFav(t.id)) return false;
    if (scope === 'mine' && !t.custom) return false;
    if (shows.length && !shows.includes(String(t.show))) return false;
    if (xs.show.map(String).includes(String(t.show))) return false;
    if (xs.fmt.includes(t.format)) return false;
    if (xs.types.some((k) => isType(t, k))) return false;
    if (xs.tags.some((g) => t.tags.includes(g))) return false;
    if (fmt.length && !fmt.includes(t.format)) return false;
    if (types.length && !types.some((k) => (k === 'home' ? t.home : t.flags.includes(k)))) return false;
    if (tags.length && !tags.every((g) => t.tags.includes(g))) return false;
    if ((setup.length || xs.setup.length)) { const lv = setupOf(t).level; if (setup.length && !setup.includes(lv)) return false; if (xs.setup.includes(lv)) return false; }
    if ((len.length || xs.len.length)) { const b = lengthOf(t, store.avgTime?.(t.id)).bucket; if (len.length && !len.includes(b)) return false; if (xs.len.includes(b)) return false; }
    return words.every((w) => t.hay.includes(w));
  }).map((t, i) => [t, rank(t, query.toLowerCase().trim(), i)]).sort((a, b) => a[1] - b[1]).map(([t]) => t);
}

// Plain-English meanings, shown behind the ⓘ buttons. From the source's own field definitions.
export const INFO_FORMAT = [
  ['prize', 'Everyone brings in an item. The Host ranks them; the winner takes them all.'],
  ['filmed', 'Done ahead of time at the house or on location, shown on video.'],
  ['live', 'Done in the studio in front of the audience, usually last in an episode.'],
  ['homework', 'Done at home or elsewhere before the show, then shown in the studio.'],
];
export const INFO_TYPE = [
  ['team', 'Players work in teams.'],
  ['solo', 'Everyone does it on their own.'],
  ['creative', 'Making, writing or performing something.'],
  ['mental', 'Thinking, guessing, puzzles or timing.'],
  ['physical', 'Moving, throwing, building, speed.'],
  ['social', 'Dealing with other people.'],
  ['split', 'Players are split between two completely different tasks.'],
  ['special', 'Only one player is asked to do it.'],
  ['tiebreak', 'Used on the show to settle a tie.'],
  ['home', 'The source marks it as possible at home.'],
];
export const TYPE_SHORT = { tiebreak: 'TIE-BREAK', home: 'HOME' };

// Search order: exact phrase in the task text, then in the title, then anything else; show order within each.
function rank(t, q, i) {
  if (!q) return i;
  const f = t.first.toLowerCase();
  const band = f.includes(q) ? 0 : (t.title || '').toLowerCase().includes(q) ? 1 : 2;
  return band * 1e6 + i;
}

export function chipsFor(t) {
  const flags = t.flags.filter((f) => f !== 'solo').slice(0, 2);
  return [t.format, ...flags].filter(Boolean).map(label);
}

export function fmtDate(iso) {
  if (!iso) return 'Unknown';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`;
}

// Your own tasks, shaped like show tasks so the Library and games treat them the same.
export function prepareCustom(list) {
  return list.map((t) => {
    const first = t.brief.flatMap((b) => b.text).join(' ');
    return { ...t, first, where: 'MINE', showName: 'My tasks', aired: null, briefUnknown: false, hay: [first, 'mine', t.format, ...t.flags].join(' ').toLowerCase() };
  });
}

let tagKinds = {};
export const tagKind = (g) => tagKinds[g] || 'n';
// Every tag with how many tasks carry it, most used first.
export function tagIndex(tasks) {
  const c = new Map();
  for (const t of tasks) for (const g of new Set(t.tags)) c.set(g, (c.get(g) || 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
// Tags keep the source's names (so searches still match); the judge reads as the Host on screen.
export const tagLabel = (g) => g.replace(/-/g, ' ').replace(/\btaskmaster(s)?\b(?= assistant)/gi, "Host's").replace(/\btaskmaster(ly|s)?\b/gi, (m, s) => `Host${s || ''}`);

// Tags matching what you type: words that start with it first, then ones containing it.
export function findTags(index, q, limit = 40) {
  q = q.trim().toLowerCase().replace(/\s+/g, '-');
  // With nothing typed, suggest things (props, places, people) first: they narrow a game down best.
  if (!q) return index.filter(([g]) => tagKind(g) === 'n').slice(0, limit);
  const starts = []; const has = [];
  for (const e of index) { const g = e[0].toLowerCase(); if (g.startsWith(q) || g.includes(`-${q}`)) starts.push(e); else if (g.includes(q)) has.push(e); }
  return [...starts, ...has].slice(0, limit);
}
