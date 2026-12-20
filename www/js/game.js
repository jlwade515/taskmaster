import { lengthOf, setupOf } from './timer.js';
// Game rules: picking tasks, judges, scoring, ties. No DOM, unit tested.
export const COLORS = ['#2F6FDE', '#C2387A', '#2E8B57', '#D9822B', '#7A4FC4', '#1F8A9A', '#8A6A1C', '#5A5A5A'];
export const TYPE_KEYS = ['prize', 'live', 'team', 'mental', 'filmed', 'creative', 'physical', 'homework', 'social', 'solo', 'split', 'special'];

export const DEFAULT_SETTINGS = { count: 5, types: {}, tags: {}, home: false, skipPlayed: true, rotate: false, secret: false, custom: false };

// types: { prize: 'in', live: 'out', ... }. An older plain list means all included.
export function typeRule(types) {
  const t = Array.isArray(types) ? Object.fromEntries(types.map((k) => [k, 'in'])) : (types || {});
  return { inc: Object.keys(t).filter((k) => t[k] === 'in'), exc: Object.keys(t).filter((k) => t[k] === 'out') };
}

const matchesType = (t, k) => t.format === k || t.flags.includes(k);

// Tasks a game may draw from: playable text, not hidden, not tie-breakers, and the chosen options.
export function pool(tasks, settings, store, customTasks = []) {
  const all = settings.custom ? [...tasks, ...customTasks] : tasks;
  const { inc, exc } = typeRule(settings.types);
  const tg = typeRule(settings.tags);
  return all.filter((t) => t.brief.length && !t.briefUnknown && !t.flags.includes('tiebreak')
    && !store.isHidden(t.id)
    && (!settings.home || t.home)
    && (!settings.skipPlayed || !store.timesPlayed(t.id))
    && (!inc.length || inc.some((k) => matchesType(t, k)))
    && !exc.some((k) => matchesType(t, k))
    && (!tg.inc.length || tg.inc.some((g) => t.tags.includes(g)))
    && !tg.exc.some((g) => t.tags.includes(g))
    && (!settings.setup?.length || settings.setup.includes(setupOf(t).level))
    && (!settings.len?.length || settings.len.includes(lengthOf(t, store.avgTime?.(t.id)).bucket)));
}

export function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function pickTasks(candidates, count, rand = Math.random) {
  return shuffle(candidates, rand).slice(0, count).map((t) => t.id);
}

// Swap one picked task for another candidate not already in the game.
export function swapTask(ids, index, candidates, rand = Math.random) {
  const rest = candidates.filter((t) => !ids.includes(t.id));
  if (!rest.length) return ids;
  const next = [...ids];
  next[index] = rest[Math.floor(rand() * rest.length)].id;
  return next;
}

// Rotating Taskmaster: task 1 is judged by player 1, task 2 by player 2, and so on.
export const judgeFor = (game, i) => (game.settings.rotate ? game.players[i % game.players.length].id : null);

export function scoreOf(result, pid) {
  if (!result || result.dq?.[pid]) return 0;
  const base = result.points?.[pid] || 0;
  return base + (result.bonus?.[pid] ? 1 : 0);
}

// For a team task, each member scores the team's points.
export function resolveTeams(result) {
  if (!result.teams) return result;
  const points = {}; const bonus = {}; const dq = {};
  for (const [team, members] of Object.entries(result.teams)) {
    for (const pid of members) {
      if (result.points?.[team] != null) points[pid] = result.points[team];
      if (result.bonus?.[team]) bonus[pid] = 1;
      if (result.dq?.[team]) dq[pid] = true;
    }
  }
  return { ...result, points, bonus, dq };
}

export function totals(game) {
  const t = Object.fromEntries(game.players.map((p) => [p.id, 0]));
  for (const r of game.results) {
    const rr = resolveTeams(r);
    for (const p of game.players) t[p.id] += scoreOf(rr, p.id);
  }
  return t;
}

// Who must be scored on this task before moving on (the judge never scores).
export function scorers(game, i, result) {
  if (result?.teams) return Object.keys(result.teams);
  const judge = judgeFor(game, i);
  return game.players.map((p) => p.id).filter((id) => id !== judge);
}

export const isScored = (game, i, result) => scorers(game, i, result)
  .every((k) => result?.dq?.[k] || result?.points?.[k] != null);

export function ranking(game) {
  const t = totals(game);
  return [...game.players].sort((a, b) => t[b.id] - t[a.id]).map((p) => ({ ...p, total: t[p.id] }));
}

export function leaders(game) {
  const r = ranking(game);
  return r.length ? r.filter((p) => p.total === r[0].total) : [];
}

export const tiebreakPool = (tasks, store) => tasks.filter((t) => t.flags.includes('tiebreak') && t.brief.length && !store.isHidden(t.id));

// Players for a game from typed names: blank names become "Player N", repeats get a number.
// The id comes from the name so records add up across games.
export function playersFromNames(entries) {
  const seen = {};
  return entries.map((e, i) => {
    const name = (e.name || '').trim() || `Player ${i + 1}`;
    let id = `n:${name.toLowerCase()}`;
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] > 1) id += `#${seen[id]}`;
    return { id, name, color: e.color };
  });
}

// Two teams, players split alternately.
export function defaultTeams(players) {
  const teams = { A: [], B: [] };
  players.forEach((p, i) => teams[i % 2 ? 'B' : 'A'].push(p.id));
  return teams;
}
