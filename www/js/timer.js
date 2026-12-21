// Reads a task's brief to set up the right timer. No DOM, unit tested.
// mode: 'down' (counts down a fixed time, can't be paused, only cancelled),
//       'up'   (stopwatch; each player is stopped on their own),
//       'elim' (last one standing: tap players out in order, no clock),
//       'none' (no timer: prize, homework, or tasks that run over days).
// goal: 'fastest' | 'longest' | null. cap: seconds after which an 'up' timer ends by itself.
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60, ninety: 90, 'half an': 0.5, 'half a': 0.5 };
const UNIT = { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800 };
const LIMIT = /you (?:will )?have (?:exactly |only |just |a total of |up to )?(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty-five|forty|fifty|sixty|ninety|half an?)\s*(second|minute|hour|day|week)s?/i;
const FASTEST = /\b(fastest|quickest)\b/i;
const LONGEST = /\b(slowest|longest time|last the longest|longest wins|last one standing|last person standing|stays? (?:up|on|in) the longest)\b/i;
const STARTS = /your time starts now/i;

export const briefText = (t) => (t.brief || []).flatMap((b) => b.text).join(' ');

export function timerFor(t) {
  if (t.format === 'prize' || t.format === 'homework') return { mode: 'none', why: t.format === 'prize' ? 'Prize task: no timer' : 'Homework: done before the game' };
  if (t.lastStanding) return { mode: 'elim', why: 'Last one standing' };
  const txt = briefText(t);
  const m = txt.match(LIMIT);
  let secs = m ? Math.round((/^\d/.test(m[1]) ? Number(m[1]) : WORDS[m[1].toLowerCase()]) * UNIT[m[2].toLowerCase()]) : null;
  // A time limit you set with the pencil wins over the brief (null means no limit).
  if (t.edit && 'secs' in t.edit) secs = t.edit.secs || null;
  if (secs && secs >= 86400) return { mode: 'none', why: `Runs over ${secs >= 604800 ? 'weeks' : 'days'}`, secs };
  const goal = FASTEST.test(txt) ? 'fastest' : LONGEST.test(txt) ? 'longest' : null;
  if (goal) return { mode: 'up', goal, cap: secs || null, why: goal === 'fastest' ? 'Fastest wins' : 'Longest wins' };
  if (secs) return { mode: 'down', secs, why: `You have ${fmt(secs)}` };
  if (STARTS.test(txt)) return { mode: 'up', goal: null, cap: null, why: 'Runs until done' };
  return { mode: 'none', why: 'No time given' };
}

export function fmt(s) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

// The brief as shown in the app: the closing "Your time starts now." becomes the start button.
export function shownBrief(t) {
  return (t.brief || []).map((b) => ({ ...b, text: b.text.map((p) => p.replace(/\s*your time starts now\.?\s*$/i, '').trim()).filter(Boolean) }));
}

// Taskmaster scoring from times: best gets the top points, then down by one. Ties share.
export function pointsFromTimes(times, goal, top = 5) {
  const ids = Object.keys(times).filter((k) => times[k] != null);
  const sorted = [...ids].sort((a, b) => (goal === 'longest' ? times[b] - times[a] : times[a] - times[b]));
  const out = {}; let rank = 0; let prev = null;
  sorted.forEach((id, i) => { if (times[id] !== prev) { rank = i; prev = times[id]; } out[id] = Math.max(1, top - rank); });
  return out;
}

// How long one attempt takes, best source first: your own timings, then the brief's stated limit,
// then the estimate. A length you set with the pencil comes first. bucket: 'u2' | '2-10' | '10-30' | '30+' | null.
export const LEN_LABEL = { u2: 'Under 2 min', '2-10': '2–10 min', '10-30': '10–30 min', '30+': '30+ min' };
export const SETUP_LABEL = { none: 'Nothing', household: 'Household items', props: 'Special props', space: 'Big space' };
export const bucketOf = (secs) => (secs < 120 ? 'u2' : secs < 600 ? '2-10' : secs < 1800 ? '10-30' : '30+');
export function lengthOf(t, avg = null) {
  if (t.edit?.len) return { bucket: t.edit.len, text: LEN_LABEL[t.edit.len], est: false, set: true };
  if (avg) return { bucket: bucketOf(avg), text: `~${fmt(avg)}`, est: false, mine: true };
  const tm = timerFor(t);
  if (tm.mode === 'down') return { bucket: bucketOf(tm.secs), text: fmt(tm.secs), est: false };
  const b = t.est?.length;
  return b ? { bucket: b, text: LEN_LABEL[b], est: true } : { bucket: null, text: '—', est: false };
}
export function setupOf(t) {
  const lv = t.edit?.setup || t.est?.setup;
  return lv ? { level: lv, text: SETUP_LABEL[lv], est: !t.edit?.setup } : { level: null, text: '—', est: false };
}
// The time limit the brief itself gives, before any edit.
export const statedSecs = (t) => timerFor({ ...t, edit: null, brief: t._base?.brief || t.brief }).secs ?? null;
