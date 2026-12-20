// Saved data: favorites, hidden, played, games, custom tasks. Kept forever.
// Saved twice: localStorage (instant) and Capacitor Preferences on iOS (survives WebView cleanup).
const KEY = 'taskmaster.v1';
const blank = () => ({ v: 1, savedAt: 0, fav: {}, hidden: {}, played: {}, games: [], custom: [], players: [], current: null, setup: null, runs: [], times: {}, edits: {} });

export function createStore({ local = globalThis.localStorage, prefs = globalThis.Capacitor?.Plugins?.Preferences, now = () => Date.now() } = {}) {
  let s = blank();
  const parse = (txt) => { try { const o = JSON.parse(txt); return o && o.v === 1 ? { ...blank(), ...o } : null; } catch { return null; } };

  async function load() {
    const a = local ? parse(local.getItem(KEY)) : null;
    let b = null;
    if (prefs) { try { b = parse((await prefs.get({ key: KEY })).value); } catch {} }
    s = [a, b].filter(Boolean).sort((x, y) => y.savedAt - x.savedAt)[0] || blank();
    return s;
  }
  function save() {
    s.savedAt = now();
    const txt = JSON.stringify(s);
    try { local?.setItem(KEY, txt); } catch {}
    try { prefs?.set({ key: KEY, value: txt }); } catch {}
  }
  const toggle = (map, id) => { if (s[map][id]) delete s[map][id]; else s[map][id] = now(); save(); return !!s[map][id]; };

  return {
    load, save,
    get state() { return s; },
    isFav: (id) => !!s.fav[id],
    isHidden: (id) => !!s.hidden[id],
    timesPlayed: (id) => (s.played[id] || []).length,
    toggleFav: (id) => toggle('fav', id),
    // Hiding a task also takes it out of favorites, so it never comes up again.
    toggleHidden: (id) => { const on = toggle('hidden', id); if (on && s.fav[id]) { delete s.fav[id]; save(); } return on; },
    markPlayed: (id, gameId) => { (s.played[id] ||= []).push(gameId); save(); },
    addGame: (g) => { s.games.push(g); save(); },
    // A quick run of one task, saved next to full games.
    addRun: (r) => { s.runs.push(r); save(); },
    // Every saved version of your edits to a task, oldest first. The last one is in use.
    addEdit: (id, e) => { ((s.edits ||= {})[id] ||= []).push(e); save(); },
    editsOf: (id) => s.edits?.[id] || [],
    currentEdit: (id) => { const a = s.edits?.[id]; return a?.length ? a[a.length - 1].snap : null; },
    updateRun: (id, patch) => { const r = s.runs.find((x) => x.id === id); if (r) { Object.assign(r, patch); save(); } return r; },
    // Real attempt times (seconds) per task. They replace the estimate once you have played it.
    addTimes: (id, secs) => { const a = secs.filter((x) => x > 0); if (!a.length) return; (s.times[id] ||= []).push(...a.map(Math.round)); save(); },
    avgTime: (id) => { const a = s.times[id]; return a?.length ? a.reduce((x, y) => x + y, 0) / a.length : null; },
    // Replace one top-level field (current game, setup, players, custom tasks) and save.
    put: (key, value) => { s[key] = value; save(); return value; },
    updateGame: (id, patch) => { const g = s.games.find((x) => x.id === id); if (g) { Object.assign(g, patch); save(); } return g; },
  };
}
