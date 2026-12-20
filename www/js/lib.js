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

// scope: 'all' | 'fav' | 'mine' | 'hidden'. Within Format or Type, any picked one matches;
// Format and Type and Show must all match. 'home' counts as a type.
export function filterTasks(tasks, { scope = 'all', show = null, fmt = [], types = [], query = '' }, store) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return tasks.filter((t) => {
    const hidden = store.isHidden(t.id);
    if (scope === 'hidden') { if (!hidden) return false; }
    else if (hidden) return false;
    if (scope === 'fav' && !store.isFav(t.id)) return false;
    if (scope === 'mine' && !t.custom) return false;
    if (show != null && String(t.show) !== String(show)) return false;
    if (fmt.length && !fmt.includes(t.format)) return false;
    if (types.length && !types.some((k) => (k === 'home' ? t.home : t.flags.includes(k)))) return false;
    return words.every((w) => t.hay.includes(w));
  }).map((t, i) => [t, rank(t, query.toLowerCase().trim(), i)]).sort((a, b) => a[1] - b[1]).map(([t]) => t);
}

// Plain-English meanings, shown behind the ⓘ buttons. From the source's own field definitions.
export const INFO_FORMAT = [
  ['prize', 'Everyone brings in an item. The Taskmaster ranks them; the winner takes them all.'],
  ['filmed', 'Done ahead of time at the Taskmaster house or on location, shown on video.'],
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
