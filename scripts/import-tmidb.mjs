// Builds www/data/tasks.json from the TaskMaster.Info database dump (data/source/tmidb.sql.zip).
// Source: TaskMaster.Info by Karl Craven (data now on taskmaster.wiki, CC BY-NC-SA 4.0).
// Private, non-commercial use with credit. Never edit task data by hand: change this script.
//   node scripts/import-tmidb.mjs <folder with the unzipped .sql files>
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTable } from './sqldump.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import { hostify } from './hostify.mjs';
const dir = process.argv[2] || path.join(root, 'build', 'tmidb');
const table = async (name) => readTable(await readFile(path.join(dir, `tmidb_table_${name}.sql`), 'utf8')).rows;

const [tasks, briefs, shows, seasons, episodes, locations, spaces] = await Promise.all(
  ['tasks', 'task_briefs', 'shows', 'seasons', 'episodes', 'locations', 'location_spaces'].map(table));
const locName = new Map(locations.map((l) => [l.id, l.name]));
const spaceName = new Map(spaces.map((x) => [x.id, x.name]));
const ids = (v) => (v || '').split('|').filter(Boolean).map(Number);

const CODES = {
  'United Kingdom': 'UK', UK: 'UK', England: 'UK', 'Great Britain': 'UK', Australia: 'AU', 'New Zealand': 'NZ',
  'United States': 'US', USA: 'US', Canada: 'CA', Sweden: 'SE', Norway: 'NO', Denmark: 'DK', Finland: 'FI',
  Belgium: 'BE', Netherlands: 'NL', Spain: 'ES', France: 'FR', Croatia: 'HR', Portugal: 'PT', Germany: 'DE',
  Poland: 'PL', India: 'IN', 'South Africa': 'ZA', Italy: 'IT', Chile: 'CL', Mexico: 'MX', Ireland: 'IE',
  Estonia: 'EE', Iceland: 'IS',
};
// Shows that share a country get their own code.
const BY_NAME = { 'The Taskmaster': 'FRINGE', 'Junior Taskmaster': 'UK JR', 'Juniori Suurmestari': 'FI JR' };
const showOut = shows.map((s) => ({
  id: s.id, code: BY_NAME[s.name] || CODES[s.country] || (s.country || s.name).slice(0, 2).toUpperCase(),
  name: s.name, en: s.english_name || null, country: s.country, years: [s.start_year, s.end_year],
}));
const seen = {};
for (const s of showOut) {
  if (seen[s.code]) console.warn(`Two shows share code ${s.code}: ${seen[s.code]} / ${s.name}`);
  seen[s.code] = s.name;
}

const seasonById = new Map(seasons.map((s) => [s.id, s]));
const episodeById = new Map(episodes.map((e) => [e.id, e]));
const briefsByTask = new Map();
for (const b of briefs.sort((a, c) => (a.sort_order ?? 0) - (c.sort_order ?? 0))) {
  if (!briefsByTask.has(b.task_id)) briefsByTask.set(b.task_id, []);
  briefsByTask.get(b.task_id).push(b);
}
const pipes = (v) => (v || '').split('|').map((x) => x.trim()).filter(Boolean);
const seasonLabel = (s) => {
  if (!s) return null;
  const num = (s.title || '').match(/^(Series|Season|Sæson|Säsong|Sesong|Temporada|Saison|Staffel|Kausi|Seizoen)\s+(\d+)$/i);
  return num ? `S${num[2]}` : s.title;
};

let noBrief = 0;
// Per-task estimates (setup level, attempt length, items to get ready), rated once by reading every brief.
// They are estimates and the app marks them EST; your own timings replace the length as you play.
let EST = {};
try { EST = JSON.parse(await readFile(path.join(root, 'data', 'estimates.json'), 'utf8')); } catch {}
// What kind of word each tag is: n = thing, v = action, d = describing word.
const tagKinds = {};
// YouTube: a task's own clip first, else its full episode, starting where the task begins if known.
const embeds = await table('media_embeds');
const clipOf = new Map(); const epVideo = new Map();
for (const r of embeds) {
  if (r.source !== 'YouTube' || r.type !== 'video') continue;
  if (r.page_type === 'task' && r.category === 'task' && !clipOf.has(r.page_id)) clipOf.set(r.page_id, r.slug);
  if (r.page_type === 'episode' && r.category === 'full episode' && !epVideo.has(r.page_id)) epVideo.set(r.page_id, r.slug);
}
// Episodes whose listed video is a different episode (checked on YouTube).
let WRONG = [];
try { WRONG = JSON.parse(await readFile(path.join(root, 'data', 'videos', 'wrong-episode-video.json'), 'utf8')); } catch {}
let STARTS = {};
try { STARTS = JSON.parse(await readFile(path.join(root, 'data', 'videos', 'starts.json'), 'utf8')); } catch {}
const videoFor = (t) => {
  if (clipOf.has(t.id)) return { v: clipOf.get(t.id), kind: 'clip', at: null };
  const ev = WRONG.includes(t.episode_id) ? null : epVideo.get(t.episode_id);
  if (!ev) return null;
  const s = STARTS[t.id];
  return { v: ev, kind: 'episode', at: s && s[0] === ev ? s[1] : null };
};
const out = [];
for (const t of tasks) {
  const bs = briefsByTask.get(t.id) || [];
  const brief = bs.map((b) => ({
    note: b.brief_note || null,
    text: (b.brief_text || '').split('||').map((p) => hostify(p.split('|').join('\n').trim())).filter(Boolean),
  })).filter((b) => b.text.length);
  if (!brief.length) noBrief++;
  for (const [col, kind] of [['noun_tags', 'n'], ['verb_tags', 'v'], ['descriptor_tags', 'd']]) for (const g of pipes(t[col])) tagKinds[g] ||= kind;
  const se = seasonById.get(t.season_id);
  const ep = episodeById.get(t.episode_id);
  const flags = [
    t.solo_task && 'solo', t.team_task && 'team', t.split_task && 'split', t.special_task && 'special',
    t.tie_breaker && 'tiebreak', t.creative_task && 'creative', t.mental_task && 'mental',
    t.physical_task && 'physical', t.social_task && 'social',
  ].filter(Boolean);
  out.push({
    id: t.id,
    title: hostify(t.title),
    brief,
    briefUnknown: !!t.task_brief_unknown,
    show: t.show_id,
    season: seasonLabel(se),
    seasonTitle: se?.title || null,
    special: !!se?.special,
    episode: ep?.sort_order ?? null,
    episodeTitle: ep?.title || null,
    aired: ep?.ep_date || null,
    format: t.task_format,
    flags,
    judged: t.judgment_type,
    origin: t.originality,
    home: t.hometasking === 1,
    unaired: !!t.unaired,
    nonCompetition: !!t.non_competition,
    parent: !!t.parent_task,
    scored: !!t.scored,
    bonus: !!t.bonus_points_available,
    deduction: !!t.deduction_points_available,
    tags: [...pipes(t.noun_tags), ...pipes(t.verb_tags), ...pipes(t.descriptor_tags)],
    props: pipes(t.noun_tags),
    order: t.sort_order ?? null,
    presentation: hostify(t.task_brief_presentation) || null,
    notes: pipes(t.notes).map(hostify),
    places: [...ids(t.spaces).map((i) => spaceName.get(i)), ...(t.spaces ? [] : ids(t.locations).map((i) => locName.get(i)))].filter(Boolean),
    lastStanding: !!t.last_one_standing_wins,
    winnerTakesAll: !!t.winner_takes_all,
    est: EST[t.id] ? { setup: EST[t.id].s, length: EST[t.id].l } : null,
    need: (EST[t.id]?.n || []).map(hostify),
    video: videoFor(t),
  });
}

// Number every task in the order it aired: air date, then episode, then its place in the episode.
// Tasks with no air date (unaired) come last, in source order.
const byAir = [...out].sort((a, b) => (a.aired ? 0 : 1) - (b.aired ? 0 : 1) || (a.aired || '').localeCompare(b.aired || '')
  || (a.show - b.show) || ((a.episode ?? 99) - (b.episode ?? 99)) || ((a.order ?? 99) - (b.order ?? 99)) || (a.id - b.id));
byAir.forEach((t, i) => { t.no = i + 1; });

const data = {
  source: {
    name: 'TaskMaster.Info database (Karl Craven), now on taskmaster.wiki',
    url: 'https://taskmaster.wiki',
    license: 'CC BY-NC-SA 4.0 — private, non-commercial use',
    snapshot: process.env.SNAPSHOT || null,
    imported: new Date().toISOString().slice(0, 10),
  },
  counts: { tasks: out.length, withBrief: out.length - noBrief, home: out.filter((t) => t.home).length },
  shows: showOut,
  tagKinds,
  tasks: out,
};
await mkdir(path.join(root, 'www', 'data'), { recursive: true });
// Host setup details are big and only needed when you open one, so they live in their own file.
const details = {};
for (const t of out) {
  if (t.presentation || t.notes.length || t.places.length) details[t.id] = { presentation: t.presentation, notes: t.notes, places: t.places };
  delete t.presentation; delete t.notes; delete t.places;
}
await writeFile(path.join(root, 'www', 'data', 'tasks.json'), JSON.stringify(data));
await writeFile(path.join(root, 'www', 'data', 'details.json'), JSON.stringify(details));
console.log('Shows:', showOut.map((s) => `${s.code}=${s.name} (${s.country})`).join(' | '));
console.log('Counts:', JSON.stringify(data.counts));
const fmt = {}; for (const t of out) fmt[t.format] = (fmt[t.format] || 0) + 1;
console.log('Formats:', JSON.stringify(fmt));
console.log('Sample:', JSON.stringify(out.find((t) => t.title === 'Best drinking vessel' || /drinking vessel/i.test(t.title))));
