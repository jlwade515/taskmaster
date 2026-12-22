// Run one task right now (the red YOUR TIME STARTS NOW button), host setup, a task's history,
// and the photo/video viewer. app.js owns the shell; views.js owns Play.
import { esc, paras } from './lib.js';
import { timerFor, fmt, pointsFromTimes, lengthOf, setupOf, statedSecs } from './timer.js';
import { scoreOf, resolveTeams } from './game.js';
import { putFile, getFile, delFile, dropUrl, hydrate, videoLength, rotateBlob, cropBlob, saveOut, askPersist } from './media.js';

let C; // { store, ui, render, findTask, log, openTask, rosterHtml, rosterPlayers, setToast }
export const initRun = (ctx) => { C = ctx; };
const S = () => C.store.state;
const uid = () => Math.random().toString(36).slice(2, 9);
const media = () => S().media || [];
const putMedia = (list) => C.store.put('media', list);
export const ICON_PEN = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L15.5 4.5l4 4L9 19z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13 7l4 4" stroke="currentColor" stroke-width="1.6"/></svg>';
export const ICON_PLAY = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z" fill="currentColor"/></svg>';
// YouTube link: the task's own clip, or its full episode from where the task starts (yours if you set one).
export function watchUrl(t) {
  const v = t.video; if (!v) return '';
  const at = t.edit?.start !== undefined ? t.edit.start : v.at;
  return `https://www.youtube.com/watch?v=${v.v}${v.kind === 'episode' && at ? `&t=${at}s` : ''}`;
}
const toSecs = (s) => { const m = String(s || '').trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})$|^(\d+)$/); if (!m) return null; return m[4] != null ? Number(m[4]) : (Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3])); };
const h0start = (t) => shownHost(t).start;
const CAM = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-2.5h6L17 7h4v12H3z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
export const ICON_CAM = CAM;
let msg = '';

const run = () => S().run;
const saveRun = (r) => C.store.put('run', r);
// Each tab keeps its own open screen, so switching tabs and back lands where you were.
const view = () => (C.ui.views ||= {})[C.ui.tab] || null;
const go = (v) => { (C.ui.views ||= {})[C.ui.tab] = v; C.ui.newScreen = true; C.saveUi(); };
const title = (t) => (t.title || t.first || '').toUpperCase();

// ---------- details for host setup (loaded on first use) ----------
let details = null; let detailsP = null;
function loadDetails() {
  detailsP ||= fetch('data/details.json').then((r) => r.json()).then((d) => { details = d; C.render(); }).catch(() => { details = {}; C.render(); });
}

// ---------- players: the same roster as Play setup ----------
function whoHtml(r) {
  const ps = C.rosterPlayers();
  return `<div class="blk"><div class="sec cap">Who is playing<button class="mini2" data-r="roster">+ ADD</button></div><div class="pl pgrid c${whoCols(ps.length)}">${whoRows(ps).map((row) => `<div class="prw">${row.map((p) => `<button class="pchip${r.off?.[p.id] ? ' off' : ''}" style="background:${p.color}" data-r="who" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`).join('')}</div></div>`;
}
const playing = (r) => (r.players || C.rosterPlayers().filter((p) => !r.off?.[p.id]));
export function rosterSheet() {
  return C.ui.sheetV === 'roster' ? `<div class="dim" data-r="rosterClose"></div><div class="sheet"><div class="grab"></div>${C.rosterHtml()}<div class="two" style="margin-top:14px"><button class="btn-fill" data-r="rosterClose">DONE</button></div></div>` : '';
}

// ---------- the run ----------
function laneTime(l, now) { if (!l) return 0; return l.e != null ? l.e : l.s ? (now - l.s) / 1000 : 0; }
const tenths = (s) => { const d = Math.floor(Math.round(s * 100) / 10); return `${fmt(Math.floor(d / 10))}.${d % 10}`; };

function autoPoints(r) {
  if (r.mode === 'up' && r.goal) {
    const times = {}; for (const p of playing(r)) { const l = r.lanes[p.id]; if (l?.e != null && !l.capped) times[p.id] = l.e; }
    return pointsFromTimes(times, r.goal);
  }
  if (r.mode === 'elim') {
    const ps = playing(r); const n = ps.length; const out = {};
    r.outs.forEach((pid, i) => { out[pid] = Math.max(1, 5 - (n - 1 - i)); });
    const left = ps.filter((p) => !r.outs.includes(p.id));
    if (left.length === 1) out[left[0].id] = 5;
    return out;
  }
  return {};
}
function allDone(r) {
  const ps = playing(r);
  if (!ps.length) return false;
  if (r.mode === 'up') return ps.every((p) => r.lanes[p.id]?.e != null);
  if (r.mode === 'elim') return ps.length - r.outs.filter((id) => ps.some((p) => p.id === id)).length <= 1;
  return r.mode === 'none';
}

function runHtml(r, t) {
  const now = Date.now(); const ap = autoPoints(r);
  let mid = '';
  if (r.mode === 'down') {
    const left = Math.max(0, r.secs - (now - r.t0) / 1000);
    mid = `<div class="clockbig down"><div class="cap">Countdown · can't be paused</div><div class="tbig" id="rclock">${fmt(Math.ceil(left))}</div><div class="bar"><i id="rbar" style="width:${(left / r.secs) * 100}%"></i></div><div class="cap">${esc(r.why)}</div></div>`;
  } else if (r.mode === 'up') {
    const lanes = playing(r).map((p) => {
      const l = r.lanes[p.id] || {}; const done = l.e != null; const on = l.s && !done;
      return `<div class="lane"><span class="nm" style="color:${p.color}">${esc(p.name)}</span><span class="lt" data-lane="${esc(p.id)}">${l.capped ? 'TIME' : l.s || done ? tenths(laneTime(l, now)) : '0:00.0'}</span><button class="lb${on ? ' stop' : done ? ' done' : ''}" data-r="lane" data-id="${esc(p.id)}">${on ? 'STOP' : done ? 'DONE' : 'START'}</button><span class="lp">${done ? (ap[p.id] ?? '–') : ''}</span></div>`;
    }).join('');
    const head = r.goal === 'fastest' ? 'fastest wins' : r.goal === 'longest' ? 'longest wins' : 'until done';
    mid = `<div class="blk"><div class="sec cap">Stopwatch · ${head}${r.cap ? ` · stops at ${fmt(r.cap)}` : ''}</div><div class="lanes">${lanes}</div></div>`;
  } else if (r.mode === 'elim') {
    const ps = playing(r); const left = ps.filter((p) => !r.outs.includes(p.id));
    const lanes = ps.map((p) => {
      const i = r.outs.indexOf(p.id); const win = left.length === 1 && left[0].id === p.id;
      return `<div class="lane"><span class="nm" style="color:${p.color}">${esc(p.name)}</span><span class="lt sm">${i >= 0 ? `OUT ${ord(i + 1)}` : win ? 'WINNER' : ''}</span><button class="lb${i >= 0 ? '' : win ? ' done' : ' stop'}" data-r="out" data-id="${esc(p.id)}">${i >= 0 ? 'UNDO' : win ? 'LAST' : 'OUT'}</button><span class="lp">${ap[p.id] ?? ''}</span></div>`;
    }).join('');
    mid = `<div class="blk"><div class="sec cap">Knock-out · last one standing wins</div><div class="lanes">${lanes}</div></div>`;
  } else {
    mid = `<div class="clockbig"><div class="cap">No timer</div><div class="tbig small">—</div><div class="cap">${esc(r.why)}</div><button class="add2" data-r="addWatch">+ STOPWATCH</button></div>`;
  }
  const ready = allDone(r);
  return `<div class="body">${whoHtml(r)}${mid}</div>
    <div class="act"><div class="msg">${esc(msg)}</div>${ready ? '<button class="btn" data-r="score">SCORE</button>' : '<button class="btn btn-line" data-r="cancel">CANCEL TASK</button>'}</div>`;
}
const ord = (n) => `${n}${n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH'}`;

function pointsRows(rows, res, attrs) {
  return rows.map((p) => `<div class="prow"><div class="nm" style="color:${p.color}">${esc(p.name)}</div><div class="pts">${[1, 2, 3, 4, 5].map((n) => `<button data-r="pts" data-k="${esc(p.id)}" data-n="${n}"${!res.dq?.[p.id] && res.points?.[p.id] === n ? ` style="background:${p.color};color:#fff"` : ''}>${n}</button>`).join('')}<button class="x" data-r="bonus" data-k="${esc(p.id)}"${res.bonus?.[p.id] ? ' style="background:var(--ink);color:var(--bg)"' : ''}>+1</button><button class="x" data-r="dq" data-k="${esc(p.id)}"${res.dq?.[p.id] ? ' style="background:var(--red);color:#fff"' : ''}>DQ</button><button class="x cam" data-r="cam" data-k="${esc(p.id)}" ${attrs} aria-label="Add a photo or video for ${esc(p.name)}">${CAM}</button></div></div>`).join('');
}

export function thumbsHtml(list, cls = '', add = '') {
  return `<div class="thumbs ${cls}">${list.map((m) => `<button class="th" style="border-color:${m.color}" data-r="openMedia" data-id="${m.id}" data-mid="${m.id}" data-kind="${m.type}">${m.type === 'video' ? `<span class="vd">${m.dur != null ? fmt(m.dur) : 'VIDEO'}</span>` : ''}${cls ? '' : `<b style="background:${m.color}">${esc(m.name)}</b>`}</button>`).join('')}${add}</div>`;
}

function scoreHtml(r, t) {
  const ps = r.players;
  const mine = media().filter((m) => m.ctx?.run === r.id);
  const scored = ps.every((p) => r.dq?.[p.id] || r.points?.[p.id] != null);
  return `<div class="body"><div class="champ" style="padding:12px"><div class="cap">${r.mode === 'down' ? "Time's up" : 'Done'}</div><div class="who" style="font-size:17px;letter-spacing:.08em">#${t.no ?? ''} · ${esc(title(t))}</div></div>
    <div class="award" style="padding-top:0"><div class="sec cap" style="margin:0 0 4px">Points · camera adds that player's photo or video</div>${pointsRows(ps, r, `data-run="${r.id}"`)}</div>
    <div class="blk"><div class="sec cap">Photos &amp; videos</div>${thumbsHtml(mine, '', '<button class="th add" data-r="addAny">+ ADD</button>')}</div></div>
    <div class="act"><div class="msg">${esc(msg)}</div><button class="btn${scored ? '' : ' dis'}" data-r="save">SAVE RESULT</button></div>`;
}

// ---------- host setup ----------
// What the host setup says before any edit: the show's records and the estimated checklist.
function originalOf(t) {
  const d = details?.[t.id] || {};
  return { brief: (t._base?.brief || t.brief).flatMap((b) => b.text), secs: statedSecs(t), len: t.est?.length || null, setup: t.est?.setup || null, places: (d.places || []).join(', '), presentation: d.presentation || '', need: t._base?.need || t.need || [], notes: d.notes || [], start: t.video?.at ?? null };
}
const FIELD_NAME = { brief: 'Task text', secs: 'Time limit', len: 'Length', setup: 'Setup', start: 'Video start', places: 'Where on the show', presentation: 'How it was presented', need: 'Get ready', notes: 'Show notes' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Save a new version: keep only what differs from the original.
function saveEdit(t, next, label) {
  const o = originalOf(t); const prev = C.store.currentEdit(t.id) || {};
  const snap = {};
  for (const k of Object.keys(FIELD_NAME)) if (next[k] !== undefined && !same(next[k], o[k])) snap[k] = next[k];
  const changed = Object.keys(FIELD_NAME).filter((k) => !same(snap[k], prev[k]));
  if (!changed.length && !label) return false;
  const v = Object.keys(snap).length ? snap : null;
  C.store.addEdit(t.id, { at: Date.now(), snap: v, changed, label: label || null });
  C.applyEdit(t, v); C.refilter(); C.log('edit', `${t.id}:${changed.join(',')}`);
  return true;
}
const shownHost = (t) => { const o = originalOf(t); const e = t.edit || {}; return { ...o, ...e }; };

function hostHtml(t) {
  if (!details) loadDetails();
  if (C.ui.hostEdit) return hostEditHtml(t);
  const h = shownHost(t);
  const need = h.need;
  const checks = (C.ui.checks ||= {})[t.id] || {};
  const left = need.filter((_, i) => !checks[i]).length;
  const notes = h.notes;
  const open = !!C.ui.notesOpen;
  const p = (x) => (x ? `<p class="ptext">${esc(x)}</p>` : '<p class="ptext muted">Not recorded</p>');
  const wait = '<p class="ptext muted">Loading…</p>';
  return `<div class="body">
    <div class="blk"><div class="sec cap">Task${t.no ? ` #${t.no}` : ''}${t.edit ? ' · edited' : ''}</div><div class="tref">${h.brief.map((x) => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('')}</div></div>
    ${videoHtml(t, h)}
    <div class="blk"><div class="sec cap">Where on the show</div>${details ? p(h.places) : wait}</div>
    <div class="blk"><div class="sec cap">How the brief was presented</div>${details ? p(h.presentation) : wait}</div>
    <div class="blk"><div class="sec cap">Get ready</div>${need.length ? `<div class="cks">${need.map((x, i) => `<button class="ck${checks[i] ? ' on' : ''}" data-r="check" data-i="${i}"><span class="box">${checks[i] ? '✓' : ''}</span>${esc(x)}</button>`).join('')}</div>` : '<p class="ptext muted">Nothing to get ready</p>'}</div>
    ${notes.length ? `<div class="blk"><div class="sec cap">Show notes · may spoil it</div>${open ? `${notes.map((n) => `<p class="ptext">${esc(n)}</p>`).join('')}<button class="more" data-r="notes">HIDE NOTES</button>` : `<button class="pill wide" data-r="notes">SHOW ${notes.length} NOTE${notes.length > 1 ? 'S' : ''}</button>`}</div>` : ''}
    ${historyHtml(t)}
  </div><div class="act"><div class="msg"></div><button class="btn" data-r="back">${need.length ? (left ? `DONE · ${left} TO CHECK` : 'DONE · ALL READY') : 'DONE'}</button></div>`;
}

function videoHtml(t, h) {
  const v = t.video; if (!v) return '';
  const what = v.kind === 'clip' ? 'Task clip' : `Full episode · ${t.where || ''}`;
  const when = v.kind === 'clip' ? 'Starts at the task' : h.start ? `Starts at ${fmt(h.start)} · ${t.edit?.start !== undefined ? 'your time' : 'from the episode chapters'}` : 'Starts at the beginning · tap the pencil to set where the task starts';
  return `<div class="blk"><div class="sec cap">Video</div><div class="vrow"><div><div class="v1">${esc(what)}</div><div class="muted">${esc(when)}</div></div><a class="pill sm" href="${esc(watchUrl(t))}" target="_blank" rel="noopener">${ICON_PLAY} WATCH</a></div></div>`;
}

function historyHtml(t) {
  const list = C.store.editsOf(t.id);
  if (!list.length) return '';
  const day = (ms) => new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const rows = list.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => `<div><div class="top"><span>${esc(day(e.at))}</span>${i === list.length - 1 ? '<span class="muted">NOW</span>' : `<button class="mini2" data-r="revert" data-i="${i}">REVERT</button>`}</div><div class="sc">${esc(e.label || e.changed.map((k) => FIELD_NAME[k]).join(', ') || 'No change')}</div></div>`).join('');
  const orig = `<div><div class="top"><span>Original · from the show</span>${C.store.currentEdit(t.id) ? '<button class="mini2" data-r="revert" data-i="-1">REVERT</button>' : '<span class="muted">IN USE</span>'}</div><div class="sc">Everything as the source has it</div></div>`;
  return `<div class="blk"><div class="sec cap">Edit history</div><div class="hist">${rows}${orig}</div></div>`;
}

function hostEditHtml(t) {
  const d = C.ui.hostEdit;
  const ta = (k, h) => `<textarea class="field ed" style="height:${h}px" data-he="${k}">${esc(d[k])}</textarea>`;
  const items = (k, ph, add) => `<div class="eits">${d[k].map((x, i) => `<div class="eit">${k === 'notes' ? `<textarea class="field ed" data-he="${k}" data-i="${i}" style="height:96px">${esc(x)}</textarea>` : `<input class="field ed" data-he="${k}" data-i="${i}" value="${esc(x)}" placeholder="${ph}" autocomplete="off">`}<button class="x" data-r="heDel" data-k="${k}" data-i="${i}" aria-label="Remove">✕</button></div>`).join('')}<button class="more" data-r="heAdd" data-k="${k}">${add}</button></div>`;
  return `<div class="body">
    <div class="blk"><div class="sec cap">Task${t.no ? ` #${t.no}` : ''} · a blank line starts a new paragraph</div>${ta('brief', 170)}</div>
    ${t.video?.kind === 'episode' ? `<div class="blk"><div class="sec cap">Video starts at · m:ss</div><input class="field ed" style="margin:0 16px;width:120px;height:44px;flex:none;min-height:0" data-he="start" value="${esc(d.start)}" placeholder="0:00" inputmode="numeric" autocomplete="off"><p class="muted" style="margin:6px 16px 0">Scrub on YouTube, then type the time the task begins.</p></div>` : ''}
    <div class="blk"><div class="sec cap">Where on the show</div>${ta('places', 56)}</div>
    <div class="blk"><div class="sec cap">How the brief was presented</div>${ta('presentation', 90)}</div>
    <div class="blk"><div class="sec cap">Get ready</div>${items('need', 'Item', '+ ADD ITEM')}</div>
    <div class="blk"><div class="sec cap">Show notes</div>${items('notes', 'Note', '+ ADD NOTE')}</div>
  </div><div class="act"><div class="msg">${esc(msg)}</div><div class="two"><button class="btn-line" data-r="heCancel">CANCEL</button><button class="btn-fill" data-r="heSave">SAVE</button></div></div>`;
}
function editTextSheet() {
  const d = C.ui.textEdit; const t = d && C.findTask(d.id);
  if (!t) return '';
  const chips = (key, map) => Object.entries(map).map(([k, l]) => `<button class="${d[key] === k ? 'on' : ''}" data-r="etPick" data-f="${key}" data-k="${k}">${l}</button>`).join('');
  return `<div class="dim" data-r="etCancel"></div><div class="sheet"><div class="grab"></div>${d.game ? '<div class="gonly">EDITING FOR THIS GAME ONLY<span>The Library keeps the original</span></div>' : ''}<div class="sec cap">Edit task${t.no ? ` #${t.no}` : ''} · a blank line starts a new paragraph</div>
    <textarea class="field ed" style="height:170px;margin:10px 0 0;width:100%" data-he="text">${esc(d.text)}</textarea>
    <div class="sec cap" style="margin-top:14px">Time limit · m:ss · blank = none</div><div class="trow"><input class="field ed tin" data-he="secs" value="${esc(d.secs)}" placeholder="none" inputmode="numeric" autocomplete="off"><span class="muted">The countdown, or where a stopwatch stops</span></div>
    ${d.game ? '' : `<div class="sec cap" style="margin-top:14px">Length of one go</div><div class="types g0">${chips('len', { u2: 'UNDER 2M', '2-10': '2–10M', '10-30': '10–30M', '30+': '30M+' })}</div>
    <div class="sec cap" style="margin-top:14px">Setup</div><div class="types g0">${chips('setup', { none: 'NOTHING', household: 'HOUSEHOLD', props: 'PROPS', space: 'BIG SPACE' })}</div>`}
    ${msg ? `<div class="msg" style="margin-top:10px">${esc(msg)}</div>` : ''}
    <div class="two" style="margin-top:14px"><button class="btn-line" data-r="etCancel">CANCEL</button><button class="btn-fill" data-r="etSave">SAVE</button></div></div>`;
}
// Typing in an edit box only updates the draft; nothing redraws, so the keyboard stays put.
export function runInput(el) {
  const k = el.dataset.he;
  if (k === 'text' || k === 'secs') { C.ui.textEdit[k] = el.value; return; }
  const d = C.ui.hostEdit; if (!d) return;
  if (el.dataset.i != null) d[k][Number(el.dataset.i)] = el.value; else d[k] = el.value;
}

// ---------- a task's history: quick runs and games, with their photos and videos ----------
export function historyOf(taskId) {
  const out = [];
  for (const r of S().runs || []) if (r.taskId === taskId) out.push({ at: r.at, kind: 'quick run', players: r.players, res: r, key: { run: r.id } });
  for (const g of S().games || []) {
    g.taskIds.forEach((id, i) => { if (id === taskId) out.push({ at: g.started, kind: 'game', players: g.players, res: g.results[i] || {}, key: { game: g.id } }); });
  }
  return out.sort((a, b) => b.at - a.at);
}
const sameCtx = (m, key) => (key.run ? m.ctx?.run === key.run : m.ctx?.game === key.game);
const day = (ms) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const keyAttr = (k) => (k.run ? `run:${k.run}` : `game:${k.game}`);
const keyOf = (s) => { const [kind, id] = String(s).split(':'); return kind === 'run' ? { run: id } : { game: id }; };
const scoresOf = (e) => { const res = resolveTeams(e.res || {}); return e.players.map((p) => ({ ...p, s: scoreOf(res, p.id) })).sort((a, b) => b.s - a.s); };
const findEntry = (taskId, key) => historyOf(taskId).find((e) => (key.run ? e.key.run === key.run : e.key.game === key.game));

// Every run of a task: quick runs and games, newest first. Tap one to see it.
function runsHtml(t) {
  const h = historyOf(t.id); const ms = media().filter((m) => m.taskId === t.id);
  const rows = h.map((e) => {
    const sc = scoresOf(e); const top = sc.filter((p) => p.s === sc[0]?.s && p.s > 0);
    const n = ms.filter((m) => sameCtx(m, e.key)).length;
    return `<button data-r="openRun" data-id="${t.id}" data-key="${esc(keyAttr(e.key))}"><div class="top"><span>${esc(day(e.at))} · ${e.kind}</span>${top.length ? `<span style="color:${top[0].color}">★ ${top.map((p) => esc(p.name)).join(' & ')}</span>` : ''}</div><div class="sc">${sc.map((p) => `${esc(p.name)} ${p.s}`).join(' · ')}</div><div class="top" style="margin-top:4px"><span class="muted">${n ? `${n} PHOTO${n === 1 ? '' : 'S'} &amp; VIDEO${n === 1 ? '' : 'S'}` : ''}</span><span class="muted">OPEN ›</span></div></button>`;
  }).join('');
  return `<div class="body"><div class="blk"><div class="sec cap">#${t.no ?? ''} · ${esc(t.title || '')}</div>
    ${rows ? `<div class="hist">${rows}</div>` : '<p class="ptext muted">Not played yet. Tap YOUR TIME STARTS NOW to run it.</p>'}</div></div>`;
}

// Player cards fill the width: at most 4 across and 5 rows, with rows as even as possible.
const whoCols = (n) => Math.min(4, Math.ceil(n / Math.ceil(Math.max(n, 1) / 4)));
function whoRows(ps) {
  const r = Math.max(1, Math.ceil(ps.length / 4)); const base = Math.floor(ps.length / r); const extra = ps.length % r;
  const out = []; let i = 0;
  for (let k = 0; k < r; k++) { const n = base + (k < extra ? 1 : 0); out.push(ps.slice(i, i + n)); i += n; }
  return out;
}

// One run, read only: the same score screen as when it was scored.
function runViewHtml(t, key) {
  const e = findEntry(t.id, key);
  if (!e) return '<p class="empty">This run is gone.</p>';
  const res = resolveTeams(e.res || {}); const times = e.res.times || {};
  const rows = e.players.map((p) => {
    const tm = times[p.id]; const pts = res.points?.[p.id]; const dq = res.dq?.[p.id];
    const extra = dq ? 'DQ' : res.bonus?.[p.id] ? '+1' : '';
    const tcol = e.res.outs?.length ? (e.res.outs.includes(p.id) ? `OUT ${ord(e.res.outs.indexOf(p.id) + 1)}` : 'LAST') : tm != null ? (e.res.mode === 'up' && tm >= (e.res.cap || Infinity) ? 'TIME' : tenths(tm)) : '';
    return `<div class="prow ro"><div class="nm" style="color:${p.color}">${esc(p.name)}</div>${tcol ? `<div class="rt">${tcol}</div>` : ''}<div class="pts">${[1, 2, 3, 4, 5].map((n) => `<span${!dq && pts === n ? ` style="background:${p.color};color:#fff"` : ''}>${n}</span>`).join('')}<span class="x">${extra}</span></div></div>`;
  }).join('');
  const mine = media().filter((m) => m.taskId === t.id && sameCtx(m, key));
  return `<div class="body"><div class="champ" style="padding:12px"><div class="cap">${esc(day(e.at))} · ${e.kind} · read only</div><div class="who" style="font-size:17px;letter-spacing:.08em">#${t.no ?? ''} · ${esc(title(t))}</div></div>
    <div class="award" style="padding-top:0"><div class="sec cap" style="margin:0 0 4px">${Object.keys(times).length ? 'Times and points' : 'Points'}</div>${rows}</div>
    <div class="blk"><div class="sec cap">Photos &amp; videos from this run</div>${mine.length ? thumbsHtml(mine) : '<p class="ptext muted">None</p>'}</div></div>`;
}

// One finished game: its tasks in order, each opening that run.
function gameViewHtml(g) {
  if (!g) return '<p class="empty">This game is gone.</p>';
  const rows = g.taskIds.map((id, i) => {
    const t = C.findTask(id); if (!t) return '';
    const res = resolveTeams(g.results[i] || {}); const sc = g.players.map((p) => ({ ...p, s: scoreOf(res, p.id) })).sort((a, b) => b.s - a.s);
    const top = sc.filter((p) => p.s === sc[0]?.s && p.s > 0);
    return `<button data-r="openRun" data-id="${t.id}" data-key="game:${esc(g.id)}"><div class="top"><span>${i + 1} · #${t.no ?? ''} · ${esc(t.where || 'MINE')}</span>${top.length ? `<span style="color:${top[0].color}">★ ${top.map((p) => esc(p.name)).join(' & ')}</span>` : ''}</div><div class="sc">${esc(t.first.length > 70 ? `${t.first.slice(0, 70)}…` : t.first)}</div><div class="sc" style="margin-top:2px">${sc.map((p) => `${esc(p.name)} ${p.s}`).join(' · ')}</div></button>`;
  }).join('');
  const w = g.players.find((p) => p.id === g.winner);
  return `<div class="body"><div class="champ" style="padding:12px"><div class="cap">Winner</div><div class="who" style="font-size:22px">${w ? esc(w.name) : '—'}</div></div>
    <div class="blk"><div class="sec cap">Final scores</div><div class="rank">${[...g.players].sort((a, b) => (g.totals[b.id] ?? 0) - (g.totals[a.id] ?? 0)).map((p, i) => `<div><span class="pos">${i + 1}</span><span class="nm" style="color:${p.color}">${esc(p.name)}</span><span class="sc">${g.totals[p.id] ?? 0}</span></div>`).join('')}</div></div>
    <div class="blk"><div class="sec cap">Tasks · tap one to see it</div><div class="hist">${rows}</div></div></div>`;
}

// Media: only photos and videos, grouped by the run they came from.
function mediaHtml(t) {
  const h = historyOf(t.id); const ms = media().filter((m) => m.taskId === t.id);
  const groups = h.map((e) => ({ e, list: ms.filter((m) => sameCtx(m, e.key)) })).filter((g) => g.list.length);
  const loose = ms.filter((m) => !h.some((e) => sameCtx(m, e.key)));
  const blocks = groups.map(({ e, list }) => `<div class="blk"><button class="mrun" data-r="openRun" data-id="${t.id}" data-key="${esc(keyAttr(e.key))}">${e.kind === 'game' ? 'Game' : 'Quick run'} · ${esc(day(e.at))}<span>OPEN RUN ›</span></button>${thumbsHtml(list)}</div>`).join('');
  return `<div class="body"><div class="blk"><div class="sec cap">#${t.no ?? ''} · ${ms.length} photo${ms.length === 1 ? '' : 's'} &amp; video${ms.length === 1 ? '' : 's'}</div>${ms.length ? '' : '<p class="ptext muted">No photos or videos yet. Add them on the score screen with the camera.</p>'}</div>
    ${blocks}${loose.length ? `<div class="blk"><div class="mrun">From a game in progress</div>${thumbsHtml(loose)}</div>` : ''}</div>`;
}

// ---------- viewer ----------
function viewerHtml(v) {
  const m = media().find((x) => x.id === v.list[v.i]);
  if (!m) return '<p class="empty">Deleted.</p>';
  const t = C.findTask(m.taskId);
  const crop = C.ui.crop;
  const btns = crop
    ? '<div class="vact v3"><button data-r="cropCancel">CANCEL</button><button data-r="cropReset">ORIGINAL</button><button data-r="cropApply">APPLY</button></div>'
    : m.type === 'photo'
      ? '<div class="vact"><button data-r="rotate">ROTATE</button><button data-r="crop">CROP</button><button data-r="player">PLAYER</button><button data-r="saveOut">SAVE</button><button class="red" data-r="del">DELETE</button></div>'
      : '<div class="vact v3"><button data-r="player">PLAYER</button><button data-r="saveOut">SAVE</button><button class="red" data-r="del">DELETE</button></div>';
  return `<div class="viewer"><div class="vimg" id="vimg" data-mid="${m.id}" data-kind="${m.type}">${crop ? `<div class="cropbox" id="cropbox"><i class="tl" data-h="tl"></i><i class="tr" data-h="tr"></i><i class="bl" data-h="bl"></i><i class="br" data-h="br"></i></div>` : ''}</div>
    <div class="vmeta"><span class="pchip" style="background:${m.color}">${esc(m.name)}</span>${t ? `<span class="chip num">#${t.no ?? ''}</span><span class="chip show">${esc(t.where || 'MINE')}</span>` : ''}<span class="vt">${esc(new Date(m.at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }))}</span></div>${btns}</div>`;
}

function playerSheet(m) {
  const ps = m.ctx?.run ? (S().runs.find((r) => r.id === m.ctx.run)?.players || run()?.players) : (S().games.find((g) => g.id === m.ctx?.game) || S().current)?.players;
  return `<div class="dim" data-r="closeSheet"></div><div class="sheet"><div class="grab"></div><div class="sec cap">Whose ${m.type} is this?</div><div class="plist">${(ps || []).map((p) => `<button class="pchip${p.id === m.pid ? '' : ' off'}" style="background:${p.color}" data-r="setPlayer" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div></div>`;
}
function addAnySheet(r) {
  return `<div class="dim" data-r="closeSheet"></div><div class="sheet"><div class="grab"></div><div class="sec cap">Whose photo or video?</div><div class="plist">${r.players.map((p) => `<button class="pchip" style="background:${p.color}" data-r="cam" data-k="${esc(p.id)}" data-run="${r.id}">${esc(p.name)}</button>`).join('')}</div></div>`;
}

// ---------- shell hooks ----------
export function viewOn() { const v = view(); if (v) return v; return C.ui.tab === 'library' && run() ? { kind: 'run' } : null; }
export function viewTitle(v) {
  const t = v.id != null ? C.findTask(v.id) : null;
  if (v.kind === 'host') return C.ui.hostEdit ? 'Edit host setup' : 'Host setup';
  if (v.kind === 'hist') return 'Media';
  if (v.kind === 'runs') return `Played ${C.store.timesPlayed(v.id)}×`;
  if (v.kind === 'game') { const g = S().games.find((x) => x.id === v.gid); return g ? `Game · ${day(g.started)}` : 'Game'; }
  if (v.kind === 'runview') { const e = t && findEntry(t.id, v.key); return e ? day(e.at) : 'Run'; }
  if (v.kind === 'run') { const r = run(); const tt = r && C.findTask(r.taskId); return `#${tt?.no ?? ''} · ${r?.phase === 'score' ? 'Results' : 'Running'}`; }
  if (v.kind === 'viewer') { const m = media().find((x) => x.id === v.list[v.i]); return `${m?.type === 'video' ? 'Video' : 'Photo'} ${v.i + 1} of ${v.list.length}`; }
  return '';
}
export const viewBack = (v) => (v.kind === 'run' ? null : 'back');
export function viewHtml(v) {
  if (v.kind === 'run') { const r = run(); const t = r && C.findTask(r.taskId); if (!r || !t) { go(null); return ''; } return r.phase === 'score' ? scoreHtml(r, t) : runHtml(r, t); }
  const t = v.id != null ? C.findTask(v.id) : null;
  if (v.kind === 'host') return hostHtml(t);
  if (v.kind === 'hist') return mediaHtml(t);
  if (v.kind === 'runs') return runsHtml(t);
  if (v.kind === 'game') return gameViewHtml(S().games.find((x) => x.id === v.gid));
  if (v.kind === 'runview') return runViewHtml(t, v.key);
  if (v.kind === 'viewer') return viewerHtml(v);
  return '';
}
export function viewSheets() {
  const v = viewOn();
  if (C.ui.sheetV === 'player' && v?.kind === 'viewer') { const m = media().find((x) => x.id === v.list[v.i]); if (m) return playerSheet(m); }
  if (C.ui.sheetV === 'addAny' && run()) return addAnySheet(run());
  if (C.ui.sheetV === 'editText') return editTextSheet();
  return rosterSheet();
}
export function afterRender() {
  hydrate(document);
  if (C.ui.crop) placeCrop();
  const r = run(); const v = viewOn();
  clearInterval(ticker);
  if (r && r.phase === 'run' && v?.kind === 'run' && (r.mode === 'down' || Object.values(r.lanes).some((l) => l.s && l.e == null))) ticker = setInterval(tick, 200);
}

// ---------- the clock ----------
let ticker;
function tick() {
  const r = run(); if (!r || r.phase !== 'run') return clearInterval(ticker);
  const now = Date.now();
  if (r.mode === 'down') {
    const left = Math.max(0, r.secs - (now - r.t0) / 1000);
    const c = document.getElementById('rclock'); if (c) c.textContent = fmt(Math.ceil(left));
    const b = document.getElementById('rbar'); if (b) b.style.width = `${(left / r.secs) * 100}%`;
    if (!left) { navigator.vibrate?.(500); toScore(r); C.render(); }
    return;
  }
  let changed = false;
  for (const [pid, l] of Object.entries(r.lanes)) {
    if (!l.s || l.e != null) continue;
    const s = (now - l.s) / 1000;
    if (r.cap && s >= r.cap) { l.e = r.cap; l.capped = true; changed = true; continue; }
    const el = document.querySelector(`[data-lane="${CSS.escape(pid)}"]`); if (el) el.textContent = tenths(s);
  }
  if (changed) { navigator.vibrate?.(300); saveRun(r); C.render(); }
}

function toScore(r) {
  r.players = playing(r); r.phase = 'score'; r.end = Date.now();
  r.points = { ...autoPoints(r), ...(r.points || {}) };
  saveRun(r); C.log('run-score', r.taskId);
}

export function startRun(t) {
  const tm = timerFor(t);
  const r = { id: uid(), taskId: t.id, t0: Date.now(), mode: tm.mode, goal: tm.goal || null, cap: tm.cap || null, secs: tm.secs || null, why: tm.why, off: {}, lanes: {}, outs: [], phase: 'run' };
  saveRun(r); go({ kind: 'run' }); C.log('run', `${t.id}:${tm.mode}`);
}

// ---------- adding photos and videos ----------
let picker; let pending = null;
function filePicker() {
  if (picker) return picker;
  picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'image/*,video/*'; picker.multiple = true; picker.hidden = true;
  picker.addEventListener('change', async () => {
    const files = [...picker.files]; picker.value = '';
    if (!files.length || !pending) return;
    askPersist();
    const added = [];
    for (const f of files) {
      const id = `m${Date.now().toString(36)}${uid()}`; const type = f.type.startsWith('video') ? 'video' : 'photo';
      try { await putFile(id, { blob: f, orig: f }); } catch (err) { C.log('media-failed', String(err)); C.setToast('Could not save that file'); C.render(); continue; }
      added.push({ id, type, taskId: pending.taskId, pid: pending.p.id, name: pending.p.name, color: pending.p.color, at: Date.now(), ctx: pending.ctx, dur: type === 'video' ? await videoLength(f) : null });
    }
    putMedia([...media(), ...added]); C.log('media-add', added.length); C.render();
  });
  document.body.append(picker);
  return picker;
}
// Called straight from a tap, so the phone lets the file chooser open.
export function pickFor(taskId, p, ctx) { pending = { taskId, p, ctx }; filePicker().click(); }

// ---------- crop box ----------
function imgRect() { const i = document.querySelector('#vimg img'); const host = document.getElementById('vimg'); if (!i || !host) return null; const a = i.getBoundingClientRect(); const b = host.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; }
function placeCrop() {
  const box = document.getElementById('cropbox'); const R = imgRect(); const c = C.ui.crop;
  if (!box) return;
  if (!R || !R.w) { setTimeout(placeCrop, 60); return; }
  Object.assign(box.style, { left: `${R.x + c.x * R.w}px`, top: `${R.y + c.y * R.h}px`, width: `${c.w * R.w}px`, height: `${c.h * R.h}px` });
}
let drag = null;
document.addEventListener('pointerdown', (e) => {
  const box = e.target.closest?.('#cropbox'); const R = box && imgRect();
  if (box && R) { drag = { h: e.target.dataset.h || 'move', x0: e.clientX, y0: e.clientY, c0: { ...C.ui.crop }, R }; e.preventDefault(); return; }
  if (e.target.closest?.('#vimg') && !C.ui.crop) drag = { swipe: true, x0: e.clientX };
});
document.addEventListener('pointermove', (e) => {
  if (!drag || drag.swipe) return;
  const dx = (e.clientX - drag.x0) / drag.R.w; const dy = (e.clientY - drag.y0) / drag.R.h; const c0 = drag.c0; const M = 0.08;
  let { x, y, w, h } = c0;
  if (drag.h === 'move') { x = Math.min(1 - w, Math.max(0, c0.x + dx)); y = Math.min(1 - h, Math.max(0, c0.y + dy)); }
  if (drag.h.includes('l')) { x = Math.min(c0.x + c0.w - M, Math.max(0, c0.x + dx)); w = c0.x + c0.w - x; }
  if (drag.h.includes('r')) w = Math.min(1 - c0.x, Math.max(M, c0.w + dx));
  if (drag.h.includes('t')) { y = Math.min(c0.y + c0.h - M, Math.max(0, c0.y + dy)); h = c0.y + c0.h - y; }
  if (drag.h.includes('b')) h = Math.min(1 - c0.y, Math.max(M, c0.h + dy));
  C.ui.crop = { x, y, w, h }; placeCrop();
});
document.addEventListener('pointerup', (e) => {
  if (drag?.swipe) {
    const dx = e.clientX - drag.x0; const v = viewOn();
    if (v?.kind === 'viewer' && Math.abs(dx) > 50) { const i = v.i + (dx < 0 ? 1 : -1); if (i >= 0 && i < v.list.length) { v.i = i; C.saveUi(); C.render(); } }
  }
  drag = null;
});

// ---------- taps ----------
export async function handleRun(el) {
  const a = el.dataset.r; const r = run(); const v = viewOn();
  msg = '';
  if (v && !view()) go(v);
  switch (a) {
    case 'roster': C.ui.sheetV = 'roster'; break;
    case 'rosterClose': case 'closeSheet': C.ui.sheetV = null; break;
    case 'who': { if (!r || r.phase !== 'run') break; const id = el.dataset.id; r.off ||= {}; if (r.off[id]) delete r.off[id]; else r.off[id] = true; saveRun(r); break; }
    case 'lane': {
      const id = el.dataset.id; const l = (r.lanes[id] ||= {});
      if (l.e != null) break;
      if (!l.s) l.s = Date.now(); else { l.e = (Date.now() - l.s) / 1000; }
      saveRun(r); break;
    }
    case 'out': { const id = el.dataset.id; if (r.outs.includes(id)) r.outs = r.outs.filter((x) => x !== id); else if (!allDone(r)) r.outs.push(id); saveRun(r); break; }
    case 'addWatch': r.mode = 'up'; r.goal = null; r.why = 'Stopwatch added'; saveRun(r); break;
    case 'score': if (!playing(r).length) { msg = 'Pick who is playing'; break; } toScore(r); break;
    case 'cancel': C.ui.confirm = { title: 'Cancel this task?', text: 'Nothing from this run is saved.', button: 'CANCEL TASK', act: 'cancelYes', r: true }; break;
    case 'cancelYes': {
      for (const m of media().filter((x) => x.ctx?.run === r?.id)) { dropUrl(m.id); delFile(m.id).catch(() => {}); }
      putMedia(media().filter((x) => x.ctx?.run !== r?.id));
      const id = r?.taskId; C.store.put('run', null); C.ui.confirm = null; go(null); C.log('run-cancel', id); if (id != null) C.openTask(id); break;
    }
    case 'pts': { const k = el.dataset.k; const n = Number(el.dataset.n); r.points ||= {}; r.points[k] = r.points[k] === n && !r.dq?.[k] ? undefined : n; if (r.dq) delete r.dq[k]; saveRun(r); break; }
    case 'bonus': r.bonus ||= {}; r.bonus[el.dataset.k] = r.bonus[el.dataset.k] ? 0 : 1; saveRun(r); break;
    case 'dq': r.dq ||= {}; r.dq[el.dataset.k] = !r.dq[el.dataset.k]; saveRun(r); break;
    case 'cam': {
      if (el.dataset.run) { const p = r.players.find((x) => x.id === el.dataset.k); C.ui.sheetV = null; pickFor(r.taskId, p, { run: r.id }); return; }
      const g = S().current; const p = g?.players.find((x) => x.id === el.dataset.k);
      if (p) pickFor(Number(el.dataset.t) || el.dataset.t, p, { game: g.id });
      return;
    }
    case 'addAny': C.ui.sheetV = 'addAny'; break;
    case 'save': {
      if (!r.players.every((p) => r.dq?.[p.id] || r.points?.[p.id] != null)) { msg = 'Score everyone first'; break; }
      const rec = { id: r.id, taskId: r.taskId, at: r.t0, end: r.end, mode: r.mode, players: r.players, points: r.points, bonus: r.bonus || {}, dq: r.dq || {}, times: Object.fromEntries(Object.entries(r.lanes).map(([k, l]) => [k, l.e])), outs: r.outs };
      C.store.addRun(rec); C.store.markPlayed(r.taskId, r.id);
      const secs = r.mode === 'up' ? Object.values(r.lanes).filter((l) => l.e != null && !l.capped).map((l) => l.e) : r.mode === 'elim' ? [(r.end - r.t0) / 1000] : [];
      C.store.addTimes(r.taskId, secs);
      C.store.put('run', null); go(null); C.log('run-save', r.taskId); C.openTask(r.taskId); C.setToast('Saved. Tap Played to see it again.');
      break;
    }
    case 'host': go({ kind: 'host', id: C.parseId(el.dataset.id) }); C.closeSheet(); break;
    case 'hist': go({ kind: 'hist', id: C.parseId(el.dataset.id), fromSheet: !v && C.ui.tab === 'library' }); C.closeSheet(); break;
    case 'runs': go({ kind: 'runs', id: C.parseId(el.dataset.id), fromSheet: !v && C.ui.tab === 'library' }); C.closeSheet(); break;
    case 'openGame': go({ kind: 'game', gid: el.dataset.id }); break;
    case 'openRun': go({ kind: 'runview', id: C.parseId(el.dataset.id), key: keyOf(el.dataset.key), back: v || null, fromSheet: !v && C.ui.tab === 'library' }); C.closeSheet(); break;
    case 'check': { const t = v.id; const c = ((C.ui.checks ||= {})[t] ||= {}); const i = el.dataset.i; c[i] = !c[i]; C.saveUi(); break; }
    case 'notes': C.ui.notesOpen = !C.ui.notesOpen; C.saveUi(); break;
    case 'hostEdit': { const t = C.findTask(v.id); if (!details) break; const h = shownHost(t); C.ui.newScreen = true; C.ui.hostEdit = { start: h.start ? fmt(h.start) : '', brief: h.brief.join('\n\n'), places: h.places, presentation: h.presentation, need: [...h.need], notes: [...h.notes] }; break; }
    case 'heAdd': C.ui.hostEdit[el.dataset.k].push(''); break;
    case 'heDel': C.ui.hostEdit[el.dataset.k].splice(Number(el.dataset.i), 1); break;
    case 'heCancel': C.ui.hostEdit = null; C.ui.newScreen = true; break;
    case 'heSave': {
      const t = C.findTask(v.id); const d = C.ui.hostEdit;
      const brief = paras(d.brief); if (!brief.length) { msg = 'The task needs some text'; break; }
      let start = h0start(t);
      if (t.video?.kind === 'episode') { if (d.start.trim() === '') start = null; else { start = toSecs(d.start); if (start == null) { msg = 'Start time looks like 6:09'; break; } } }
      saveEdit(t, { ...shownHost(t), brief, start, places: d.places.trim(), presentation: d.presentation.trim(), need: d.need.map((x) => x.trim()).filter(Boolean), notes: d.notes.map((x) => x.trim()).filter(Boolean) });
      C.ui.hostEdit = null; C.ui.newScreen = true; (C.ui.checks ||= {})[t.id] = {}; break;
    }
    case 'revert': {
      const i = Number(el.dataset.i); const t = C.findTask(v.id);
      C.ui.confirm = { title: 'Go back to this version?', text: `Task${t.no ? ` #${t.no}` : ''} and its host setup will read like ${i < 0 ? 'the original' : 'that version'} again. Your edits stay in the history, so you can switch back.`, button: 'REVERT', act: 'revertYes', r: true };
      C.ui.revertTo = i; break;
    }
    case 'revertYes': {
      const t = C.findTask(v.id); const i = C.ui.revertTo; const list = C.store.editsOf(t.id);
      const snap = i < 0 ? null : list[i]?.snap || null;
      const label = i < 0 ? 'Back to the original' : `Back to ${new Date(list[i].at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`;
      const prev = C.store.currentEdit(t.id) || {};
      C.store.addEdit(t.id, { at: Date.now(), snap, changed: Object.keys(FIELD_NAME).filter((k) => !same((snap || {})[k], prev[k])), label });
      C.applyEdit(t, snap); C.refilter(); C.ui.confirm = null; C.ui.revertTo = null; (C.ui.checks ||= {})[t.id] = {}; C.log('edit-revert', `${t.id}:${i}`); break;
    }
    case 'editText': {
      const g = el.dataset.game ? C.store.state.current : null; const base = C.findTask(C.parseId(el.dataset.id));
      const t = g ? C.withGameEdit(base, g.edits?.[base.id]) : base; const tm = timerFor(t);
      C.ui.textEdit = { game: !!g, id: t.id, text: t.brief.flatMap((b) => b.text).join('\n\n'), secs: tm.secs && tm.mode !== 'none' ? fmt(tm.secs) : '', len: lengthOf(t, C.store.avgTime(t.id)).bucket, setup: setupOf(t).level, lenSet: !!t.edit?.len };
      C.ui.sheetV = 'editText'; C.closeSheet(); break;
    }
    case 'etPick': { const d = C.ui.textEdit; const f = el.dataset.f; d[f] = d[f] === el.dataset.k ? null : el.dataset.k; if (f === 'len') d.lenSet = true; break; }
    case 'etCancel': { const id = C.ui.textEdit?.id, gm = C.ui.textEdit?.game; C.ui.textEdit = null; C.ui.sheetV = null; if (id != null) C.openTask(id, gm); break; }
    case 'etSave': {
      const d = C.ui.textEdit; const t = C.findTask(d.id); const brief = paras(d.text);
      if (!brief.length) { msg = 'The task needs some text'; break; }
      const secs = d.secs.trim() === '' ? null : toSecs(d.secs);
      if (secs === undefined || (d.secs.trim() !== '' && !secs)) { msg = 'Time limit looks like 1:00'; break; }
      if (d.game) {
        const g = C.store.state.current; (g.edits ||= {})[t.id] = { brief, secs }; C.store.save(); C.log('edit-game', t.id);
        C.ui.textEdit = null; C.ui.sheetV = null; C.openTask(t.id, true); break;
      }
      if (!details) { try { details = await (await fetch('data/details.json')).json(); } catch { details = {}; } }
      const cur = shownHost(t);
      saveEdit(t, { ...cur, brief, secs, setup: d.setup, len: d.lenSet ? d.len : cur.len });
      C.ui.textEdit = null; C.ui.sheetV = null; C.openTask(t.id); break;
    }
    case 'back': {
      if (v?.kind === 'viewer') { C.ui.crop = null; go(v.back || null); break; }
      if ((v?.kind === 'runview' || v?.kind === 'runs') && v.back) { go(v.back); break; }
      if (v?.kind === 'host' && C.ui.hostEdit) { C.ui.hostEdit = null; break; }
      const id = v?.id; const reopen = v?.kind === 'host' || v?.fromSheet; go(null);
      if (reopen && id != null) C.openTask(id);
      break;
    }
    case 'openMedia': {
      const m = media().find((x) => x.id === el.dataset.id); if (!m) break;
      const list = media().filter((x) => x.taskId === m.taskId).map((x) => x.id);
      go({ kind: 'viewer', list, i: list.indexOf(m.id), back: v }); break;
    }
    case 'rotate': case 'cropApply': case 'cropReset': {
      const id = v.list[v.i]; const rec = await getFile(id); if (!rec) break;
      let blob = rec.blob;
      if (a === 'rotate') blob = await rotateBlob(rec.blob);
      if (a === 'cropApply') blob = await cropBlob(rec.blob, C.ui.crop);
      if (a === 'cropReset') blob = rec.orig || rec.blob;
      await putFile(id, { ...rec, blob }); dropUrl(id);
      putMedia(media().map((m) => (m.id === id ? { ...m, edited: Date.now() } : m)));
      C.ui.crop = null; C.log(`media-${a}`, id); break;
    }
    case 'crop': C.ui.crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }; break;
    case 'cropCancel': C.ui.crop = null; break;
    case 'player': C.ui.sheetV = 'player'; break;
    case 'setPlayer': {
      const id = v.list[v.i]; const m = media().find((x) => x.id === id);
      const ps = m.ctx?.run ? S().runs.find((x) => x.id === m.ctx.run)?.players || run()?.players : (S().games.find((g) => g.id === m.ctx?.game) || S().current)?.players;
      const p = ps?.find((x) => x.id === el.dataset.id);
      if (p) putMedia(media().map((x) => (x.id === id ? { ...x, pid: p.id, name: p.name, color: p.color } : x)));
      C.ui.sheetV = null; break;
    }
    case 'saveOut': { const id = v.list[v.i]; const m = media().find((x) => x.id === id); const t = C.findTask(m.taskId); await saveOut(id, `${t?.no ?? 'task'}-${m.name}-${new Date(m.at).toISOString().slice(0, 10)}`.replace(/[^\w-]+/g, '-')); return; }
    case 'del': C.ui.confirm = { title: `Delete this ${media().find((x) => x.id === v.list[v.i])?.type || 'file'}?`, text: 'It is removed from this phone for good.', button: 'DELETE', act: 'delYes', r: true }; break;
    case 'delYes': {
      const id = v.list[v.i]; dropUrl(id); await delFile(id).catch(() => {});
      putMedia(media().filter((x) => x.id !== id)); C.ui.confirm = null; C.log('media-del', id);
      v.list = v.list.filter((x) => x !== id);
      if (!v.list.length) go(v.back || null); else { v.i = Math.min(v.i, v.list.length - 1); C.saveUi(); }
      break;
    }
    default: return false;
  }
  C.render();
  return true;
}
export const runRunning = () => !!(run() && run().phase === 'run');
