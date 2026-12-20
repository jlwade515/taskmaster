// Task data helpers: filtering, labels, search. No DOM here so it can be unit tested.
export const FORMATS = ['prize', 'filmed', 'live', 'homework'];
export const FLAGS = ['team', 'solo', 'creative', 'mental', 'physical', 'social', 'split', 'special', 'tiebreak'];
export const LABEL = { tiebreak: 'TIE-BREAKER', home: 'HOME-FRIENDLY' };
export const label = (k) => LABEL[k] || k.toUpperCase();

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function prepare(data) {
  const shows = new Map(data.shows.map((s) => [s.id, s]));
  const tasks = data.tasks.filter((t) => !t.parent).map((t) => {
    const first = t.brief.flatMap((b) => b.text).join(' ').replace(/\s*\n\s*/g, ' ') || t.title || '';
    const show = shows.get(t.show);
    const where = [show?.code, [t.season, t.episode != null ? `E${t.episode}` : null].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    const hay = [t.title, ...t.brief.flatMap((b) => b.text), ...t.tags, show?.name, show?.code, where].join(' ').toLowerCase();
    return { ...t, first, where, showName: show?.name || '', hay };
  });
  return { tasks, shows: data.shows, source: data.source };
}

// filter: 'all' | 'fav' | 'hidden' | a format | a flag | 'home' | 'show:<id>'
export function filterTasks(tasks, { filter = 'all', query = '' }, store) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return tasks.filter((t) => {
    const hidden = store.isHidden(t.id);
    if (filter === 'hidden') { if (!hidden) return false; }
    else if (hidden) return false;
    if (filter === 'fav' && !store.isFav(t.id)) return false;
    if (filter === 'mine' && !t.custom) return false;
    if (FORMATS.includes(filter) && t.format !== filter) return false;
    if (FLAGS.includes(filter) && !t.flags.includes(filter)) return false;
    if (filter === 'home' && !t.home) return false;
    if (filter.startsWith('show:') && String(t.show) !== filter.slice(5)) return false;
    return words.every((w) => t.hay.includes(w));
  }).map((t, i) => [t, rank(t, query.toLowerCase().trim(), i)]).sort((a, b) => a[1] - b[1]).map(([t]) => t);
}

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
