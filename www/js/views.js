// Play, Data and custom-task screens. app.js owns the shell and the Library.
import { esc, label, chipsFor } from './lib.js';
import { ICON_CAM } from './run.js';
import { COLORS, DEFAULT_SETTINGS, playersFromNames, shuffle, pool, pickTasks, swapTask, judgeFor, totals, scorers, isScored, ranking, leaders, tiebreakPool, defaultTeams } from './game.js';

let C; // context from app.js: { store, db, ui, saveUi, log, render, customTasks, findTask }
export const initViews = (ctx) => { C = ctx; };

const S = () => C.store.state;
const uid = () => Math.random().toString(36).slice(2, 9);
const nameOf = (pid) => S().current?.players.find((p) => p.id === pid)?.name || 'Player';
const colorOf = (pid, game) => (game || S().current)?.players.find((p) => p.id === pid)?.color || 'var(--ink2)';
const ICON_SEAL = '<svg class="seal" viewBox="0 0 62 62" aria-hidden="true"><path d="M31 2l6 4 7-1 4 6 7 3-1 7 4 6-4 6 1 7-7 3-4 6-7-1-6 4-6-4-7 1-4-6-7-3 1-7-4-6 4-6-1-7 7-3 4-6 7 1z" fill="#A61E16"/><circle cx="31" cy="31" r="21" fill="none" stroke="#7E140E" stroke-width="1.5"/><g transform="translate(16.6 14.8) scale(1.2)"><circle cx="12" cy="13.5" r="8.2" fill="none" stroke="#7E140E" stroke-width="1.6"/><g transform="rotate(0 12 13.5)"><rect x="11.2" y="2.9" width="1.6" height="1.8" fill="#7E140E"/><rect x="9.8" y="1.3" width="4.4" height="1.6" fill="#7E140E"/></g><g transform="rotate(-45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2" fill="#7E140E"/><rect x="10.3" y="2.2" width="3.4" height="1.3" fill="#7E140E"/></g><g transform="rotate(45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2" fill="#7E140E"/><rect x="10.3" y="2.2" width="3.4" height="1.3" fill="#7E140E"/></g><path transform="rotate(45 12 13.5)" fill="#7E140E" d="M12 7.0L13.274 13.240A1.3 1.3 0 1 1 10.726 13.240Z"/></g></svg>';
const sw = (key, text, on) => `<button class="sw" data-v="toggle" data-k="${key}">${esc(text)}<span class="tog${on ? ' on' : ''}"></span></button>`;
const INFO = {
  home: 'Only tasks the source marks as possible at home.',
  skipPlayed: 'Leave out tasks you have already played in an earlier game.',
  rotate: 'Each task has a Taskmaster who judges and does not score. It passes to the next player every task.',
  secret: 'Pass the phone: each player reads the task alone before anyone starts.',
  custom: 'Include tasks you wrote yourself.',
};
const INFO_LABEL = { home: 'Home-friendly', skipPlayed: 'Skip played', rotate: 'Rotate Taskmaster', secret: 'Secret reading', custom: 'My custom tasks' };
let msg = '';
let showInfo = null;
let timer = { len: 120, left: 120, run: false, id: null };

// ---------- setup ----------
// Setup: a box per player to type a name, each with a random color you can change.
function setup() {
  let st = S().setup;
  if (!st || !Array.isArray(st.names)) {
    const cols = shuffle(COLORS);
    st = C.store.put('setup', { names: [0, 1, 2, 3].map((i) => ({ name: '', color: cols[i] })), settings: { ...DEFAULT_SETTINGS, ...(st?.settings || {}) } });
  }
  if (Array.isArray(st.settings.types)) st.settings.types = Object.fromEntries(st.settings.types.map((k) => [k, 'in']));
  return st;
}
// The one list of players, used by Play and by a quick run of one task.
export function rosterHtml() {
  const st = setup();
  return `<div class="blk"><div class="sec cap">Players<span class="mini"><button data-v="pcount" data-d="-1" aria-label="Fewer players">−</button><b>${st.names.length}</b><button data-v="pcount" data-d="1" aria-label="More players">+</button></span></div>
      <div class="names">${st.names.map((p, i) => `<div class="nbox"><button class="swatch" style="background:${p.color}" data-v="pickColor" data-i="${i}" aria-label="Color"></button><input data-name="${i}" value="${esc(p.name)}" placeholder="Player ${i + 1}" maxlength="14" autocomplete="off" enterkeyhint="next"></div>`).join('')}</div></div>`;
}
export const rosterPlayers = () => playersFromNames(setup().names);
const candidates = () => pool(C.db.tasks, setup().settings, C.store, C.customTasks());

function setupHtml() {
  const st = setup();
  const s = st.settings;
  const n = candidates().length;
  const resume = S().current ? '<button class="resume" data-v="resume">GAME IN PROGRESS<span>RESUME ›</span></button>' : '';
  const tstate = (k) => s.types[k] || '';
  return `<div class="body">${resume}
    ${rosterHtml()}
    <div class="blk"><div class="sec cap">Tasks<span class="mini"><button data-v="count" data-d="-1" aria-label="Fewer tasks">−</button><b>${s.count}</b><button data-v="count" data-d="1" aria-label="More tasks">+</button></span></div></div>
    <div class="blk"><div class="sec cap">Types · tap to include, again to leave out</div><div class="types">${['prize', 'live', 'team', 'mental', 'filmed', 'creative', 'physical', 'homework'].map((k) => `<button class="${tstate(k) === 'in' ? 'on' : tstate(k) === 'out' ? 'out' : ''}" data-v="type" data-k="${k}">${tstate(k) === 'out' ? 'NO ' : ''}${label(k)}</button>`).join('')}</div></div>
    <div class="blk"><div class="sec cap">Setup · estimated</div><div class="types">${Object.entries({ none: 'NOTHING', household: 'HOUSEHOLD', props: 'PROPS', space: 'BIG SPACE' }).map(([k, l]) => `<button class="${(s.setup || []).includes(k) ? 'on' : ''}" data-v="psetup" data-k="${k}">${l}</button>`).join('')}</div></div>
    <div class="blk"><div class="sec cap">Length of one go · estimated</div><div class="types">${Object.entries({ u2: 'UNDER 2M', '2-10': '2–10M', '10-30': '10–30M', '30+': '30M+' }).map(([k, l]) => `<button class="${(s.len || []).includes(k) ? 'on' : ''}" data-v="plen" data-k="${k}">${l}</button>`).join('')}</div></div>
    <div class="blk"><div class="sec cap">Tags · tap to include, again to leave out</div><div class="ptags">${Object.entries(s.tags || {}).map(([g, v]) => `<button class="tchip ${v}" data-tagset="${esc(g)}" data-mode="play">${v === 'out' ? 'NO ' : ''}${esc(g.replace(/-/g, ' '))}</button>`).join('')}<button class="tchip add" data-v="tagsOpen">+ TAGS</button></div></div>
    <div class="blk"><div class="sec cap">Options<button class="ii" data-v="info" aria-label="What these mean">i</button></div><div class="sws">${sw('home', 'Home-friendly', s.home)}${sw('skipPlayed', 'Skip played', s.skipPlayed)}${sw('rotate', 'Rotate Taskmaster', s.rotate)}${sw('secret', 'Secret reading', s.secret)}${sw('custom', 'My custom tasks', s.custom)}</div></div>
  </div>
  <div class="act"><div class="msg">${esc(msg || (n < s.count ? `Only ${n} task${n === 1 ? '' : 's'} match these options` : ''))}</div><button class="btn${n < 1 ? ' dis' : ''}" data-v="pick">PICK ${Math.min(s.count, n)} TASK${Math.min(s.count, n) === 1 ? '' : 'S'}</button></div>`;
}

function previewHtml() {
  const ids = C.ui.preview || [];
  return `<div class="body"><div class="blk"><div class="sec cap" style="justify-content:flex-start">Your ${ids.length} tasks · tap one to swap<button class="sw2" data-v="shuffle" style="margin-left:auto;background:none;border:0;font:500 11px Archivo;letter-spacing:.12em;color:var(--accent)">⟳ SHUFFLE</button></div>
    <div class="picks">${ids.map((id, i) => { const t = C.findTask(id); return `<button data-v="swap" data-i="${i}"><span class="k">${i + 1}</span><span class="x">${esc(t?.first || '')}</span><span class="sw2">${esc(t?.where || 'MINE')}</span></button>`; }).join('')}</div></div></div>
    <div class="act"><div class="msg">${esc(msg)}</div><button class="btn" data-v="lock">LOCK &amp; START</button></div>`;
}

// ---------- game ----------
const game = () => S().current;
const saveGame = (g) => C.store.put('current', g);
const curTask = (g = game()) => C.findTask(g.phase.startsWith('tb') ? g.tiebreak.taskId : g.taskIds[g.cur]);
const result = (g = game()) => (g.results[g.cur] ||= {});

function othersHtml(g) {
  const t = totals(g);
  const judge = g.phase.startsWith('tb') ? null : judgeFor(g, g.cur);
  return `<div class="others">${g.players.map((p) => `<div style="border-color:${p.color}"><div class="nm" style="color:${p.color}">${esc(p.name)}${p.id === judge ? '<span class="crown">TM</span>' : ''}</div><div class="sc">${t[p.id]}</div></div>`).join('')}</div>`;
}

function briefHtml(t) {
  return t.brief.map((b) => `${b.note ? `<div class="cap" style="margin-top:6px">${esc(b.note)}</div>` : ''}${b.text.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}`).join('');
}

function envelopeHtml(g, t, btn) {
  const chips = [t.where || 'MINE', ...chipsFor(t)].join(' · ');
  return `${othersHtml(g)}<div class="env-wrap"><button class="env${C.ui.envOpen ? ' open' : ''}" id="env" data-v="openEnv" aria-label="Open the envelope"><div class="back"></div><div class="letter"><div class="cap">${esc(chips)}</div>${briefHtml(t)}</div><div class="front"></div><div class="flap"></div>${ICON_SEAL}</button><div class="hint cap">${C.ui.envOpen ? '' : 'TAP THE SEAL'}</div></div>
    <div class="act"><div class="msg">${esc(msg)}</div><button class="btn${C.ui.envOpen ? '' : ' dis'}" data-v="${btn[0]}">${btn[1]}</button></div>`;
}

function pointsHtml(g) {
  const r = result(g);
  const judge = judgeFor(g, g.cur);
  const rows = r.teams
    ? Object.keys(r.teams).map((k) => ({ key: k, name: `TEAM ${k}`, color: 'var(--ink)' }))
    : g.players.map((p) => ({ key: p.id, name: p.name, color: p.color, judge: p.id === judge }));
  return `<div class="award"><div class="sec cap" style="margin:0 0 4px">Points</div>${rows.map((row) => `<div class="prow${row.judge ? ' judge' : ''}"><div class="nm" style="color:${row.color}">${esc(row.name)}</div><div class="pts">${[1, 2, 3, 4, 5].map((n) => `<button data-v="pts" data-k="${row.key}" data-n="${n}"${row.judge ? ' disabled' : ''}${!r.dq?.[row.key] && r.points?.[row.key] === n ? ` style="background:${row.color};color:#fff"` : ''}>${n}</button>`).join('')}<button class="x" data-v="bonus" data-k="${row.key}"${row.judge ? ' disabled' : ''}${r.bonus?.[row.key] ? ' style="background:var(--ink);color:var(--bg)"' : ''}>+1</button><button class="x" data-v="dq" data-k="${row.key}"${row.judge ? ' disabled' : ''}${r.dq?.[row.key] ? ' style="background:var(--red);color:#fff"' : ''}>DQ</button>${r.teams ? '' : `<button class="x cam" data-r="cam" data-k="${row.key}" data-t="${g.taskIds[g.cur]}" aria-label="Add a photo or video">${ICON_CAM}</button>`}</div></div>`).join('')}</div>`;
}

const fmtClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function taskHtml(g) {
  const t = curTask(g);
  const judge = judgeFor(g, g.cur);
  const r = result(g);
  const secretHidden = g.settings.secret && !C.ui.reveal;
  const last = g.cur === g.taskIds.length - 1;
  return `${othersHtml(g)}<div class="card"><div class="m" style="display:flex;gap:5px;flex-wrap:wrap"><span class="chip show">${esc(t.where || 'MINE')}</span>${chipsFor(t).map((c) => `<span class="chip">${esc(c)}</span>`).join('')}${r.teams ? '<span class="chip used">TEAMS</span>' : ''}</div>
    <div class="txt">${secretHidden ? '<p>Secret task</p><p>Everyone has read it. <button data-v="reveal" style="background:none;border:0;color:var(--accent);font:500 15px Archivo;text-decoration:underline">Show it</button></p>' : briefHtml(t)}</div>
    <div class="timer">${judge ? `<div class="cap" style="flex:1">${esc(nameOf(judge))} judges</div>` : ''}<button class="clock${timer.run ? ' run' : ''}" id="clock" data-v="clock">${fmtClock(timer.left)}</button><div class="tp">${[1, 2, 5, 10].map((m) => `<button class="${timer.len === m * 60 ? 'on' : ''}" data-v="preset" data-n="${m}">${m}M</button>`).join('')}</div></div></div>
    ${pointsHtml(g)}
    <div class="act"><div class="msg">${esc(msg)}</div><button class="btn${isScored(g, g.cur, r) ? '' : ' dis'}" data-v="next">${last ? 'FINISH' : 'NEXT TASK'}</button></div>`;
}

function secretHtml(g) {
  const order = scorers(g, g.cur, {});
  const pid = order[C.ui.secretIdx || 0];
  if (!C.ui.secretShow) {
    return `${othersHtml(g)}<div class="curtain"><div class="sub">PASS THE PHONE TO</div><div class="who" style="color:${colorOf(pid, g)}">${esc(nameOf(pid))}</div><div class="sub">ONLY ${esc(nameOf(pid).toUpperCase())} LOOKS</div></div>
      <div class="act"><div class="msg"></div><button class="btn" data-v="secretShow">TAP TO SHOW MY TASK</button></div>`;
  }
  const lastOne = (C.ui.secretIdx || 0) >= order.length - 1;
  return envelopeHtml(g, curTask(g), ['secretNext', lastOne ? 'EVERYONE HAS READ IT' : 'HIDE & PASS ON']);
}

function teamsHtml(g) {
  const r = result(g);
  const teams = r.teams || defaultTeams(g.players.filter((p) => p.id !== judgeFor(g, g.cur)));
  return `${othersHtml(g)}<div class="body"><div class="blk" style="flex:1"><div class="sec cap">Team task · tap a player to switch</div>
    <div class="teams">${Object.entries(teams).map(([k, ids]) => `<div><div class="cap">TEAM ${k}</div>${ids.map((id) => `<button class="pchip" style="background:${colorOf(id, g)}" data-v="team" data-id="${id}">${esc(nameOf(id))}</button>`).join('')}</div>`).join('')}</div></div>
    <div class="picks"><button data-v="teamShuffle"><span class="k">⟳</span><span class="x">Shuffle teams</span></button><div><span class="k">=</span><span class="x">Everyone on a team gets the team's points</span></div></div></div>
    <div class="act"><div class="msg">${esc(msg)}</div><button class="btn" data-v="teamsDone">OPEN TASK</button></div>`;
}

function resultsHtml(g) {
  const r = ranking(g);
  const lead = leaders(g);
  const tied = lead.length > 1;
  let pos = 0; let prev = null;
  const rows = r.map((p, i) => { if (p.total !== prev) { pos = i + 1; prev = p.total; } return `<div><span class="pos">${pos}</span><span class="nm" style="color:${p.color}">${esc(p.name)}</span>${tied && lead.some((x) => x.id === p.id) ? '<span class="chip" style="border-color:var(--accent);color:var(--accent)">TIE</span>' : ''}<span class="sc">${p.total}</span></div>`; }).join('');
  const tbN = tiebreakPool(C.db.tasks, C.store).length;
  return `<div class="body"><div class="blk"><div class="sec cap">Final scores</div><div class="rank">${rows}</div></div>
    ${tied ? `<div class="blk"><div class="sec cap">Tie-breaker</div><div class="picks"><div><span class="k">★</span><span class="x">One of the show's ${tbN} real tie-breaker tasks. Only the tied players take part.</span></div></div></div>` : ''}</div>
    <div class="act"><div class="msg"></div><button class="btn" data-v="${tied ? 'tbOpen' : 'champ'}">${tied ? 'OPEN TIE-BREAKER' : 'SEE THE CHAMPION'}</button></div>`;
}

function tbPickHtml(g) {
  const t = curTask(g);
  return `${othersHtml(g)}<div class="card"><div class="m" style="display:flex;gap:5px;flex-wrap:wrap"><span class="chip show">${esc(t.where)}</span><span class="chip">TIE-BREAKER</span></div><div class="txt">${briefHtml(t)}</div></div>
    <div class="body" style="flex:none"><div class="blk"><div class="sec cap">Who won the tie-breaker?</div><div class="rank">${g.tiebreak.players.map((pid) => `<button data-v="tbWin" data-id="${pid}"><span class="nm" style="color:${colorOf(pid, g)}">${esc(nameOf(pid))}</span>${g.tiebreak.winner === pid ? '<span class="chip used">WINNER</span>' : ''}</button>`).join('')}</div></div></div>
    <div class="act"><div class="msg">${esc(msg)}</div><button class="btn${g.tiebreak.winner ? '' : ' dis'}" data-v="champ">SEE THE CHAMPION</button></div>`;
}

function champHtml(g) {
  const r = ranking(g);
  const win = g.tiebreak?.winner || leaders(g)[0]?.id;
  const w = g.players.find((p) => p.id === win);
  return `<div class="body"><div class="champ"><div class="cap">EPISODE CHAMPION</div><div class="who">${esc(w?.name || '')}</div><div class="why">${r.find((p) => p.id === win)?.total ?? 0} POINTS${g.tiebreak?.winner ? ' · WON THE TIE-BREAKER' : ''}</div></div>
    <div class="blk"><div class="sec cap">Final scores</div><div class="rank">${r.map((p, i) => `<div><span class="pos">${i + 1}</span><span class="nm" style="color:${p.color}">${esc(p.name)}</span><span class="sc">${p.total}</span></div>`).join('')}</div></div></div>
    <div class="act"><div class="msg"></div><button class="btn" data-v="done">DONE</button></div>`;
}

export function playHtml() {
  const g = game();
  if (!g || C.ui.playView === 'setup') return C.ui.playView === 'preview' ? previewHtml() : setupHtml();
  switch (g.phase) {
    case 'teams': return teamsHtml(g);
    case 'secret': return secretHtml(g);
    case 'envelope': return envelopeHtml(g, curTask(g), ['start', 'START TASK']);
    case 'task': return taskHtml(g);
    case 'results': return resultsHtml(g);
    case 'tbEnvelope': return envelopeHtml(g, curTask(g), ['tbStart', 'START TIE-BREAKER']);
    case 'tbPick': return tbPickHtml(g);
    case 'champion': return champHtml(g);
    default: return setupHtml();
  }
}

export function playTitle() {
  const g = game();
  if (!g || C.ui.playView === 'setup') return C.ui.playView === 'preview' ? 'Your tasks' : 'New game';
  if (g.phase === 'results' || g.phase === 'champion') return 'Results';
  if (g.phase.startsWith('tb')) return 'Tie-breaker';
  return `Task ${g.cur + 1} / ${g.taskIds.length}`;
}

// Phase that opens task i: teams first for team tasks, then secret reading or the envelope.
function enterTask(g) {
  const t = curTask(g);
  C.ui.envOpen = false; C.ui.reveal = false; C.ui.secretIdx = 0; C.ui.secretShow = false;
  resetTimer();
  if (t.flags.includes('team') && !result(g).teams) g.phase = 'teams';
  else g.phase = g.settings.secret ? 'secret' : 'envelope';
}

function resetTimer(len) { clearInterval(timer.id); timer = { len: len || timer.len, left: len || timer.len, run: false, id: null }; }
function tick() {
  timer.left = Math.max(0, timer.left - 1);
  const el = document.getElementById('clock');
  if (el) el.textContent = fmtClock(timer.left);
  if (!timer.left) { clearInterval(timer.id); timer.run = false; msg = "Time's up"; navigator.vibrate?.(400); C.render(); }
}

// ---------- color picker ----------
export function playersSheet() {
  const st = setup(); const i = C.ui.colorFor;
  if (i == null || !st.names[i]) return '';
  const used = st.names.filter((_, k) => k !== i).map((p) => p.color);
  return `<div class="dim" data-v="closeSheet"></div><div class="sheet"><div class="grab"></div><div class="sec cap">Color for ${esc(st.names[i].name || `Player ${i + 1}`)}</div>
    <div class="colors">${COLORS.map((c) => `<button style="background:${c}" class="${st.names[i].color === c ? 'on' : ''}${used.includes(c) ? ' used' : ''}" data-v="setColor" data-c="${c}" aria-label="Color"></button>`).join('')}</div></div>`;
}

export function tagsSheet() {
  return C.ui.sheetV === 'tags' ? `<div class="dim" data-v="closeSheet"></div><div class="sheet tall"><div class="grab"></div><div class="sec cap">Tags for this game</div>${C.tagPicker(setup().settings.tags ||= {})}<div class="two" style="margin-top:12px"><button class="btn-fill" data-v="closeSheet">DONE · ${candidates().length.toLocaleString()} TASKS</button></div></div>` : '';
}

export function infoSheet() {
  return showInfo ? `<div class="dim" data-v="closeInfo"></div><div class="sheet"><div class="grab"></div><div class="sec cap">Options</div><div class="itab">${Object.entries(INFO).map(([k, v]) => `<div><b>${esc(INFO_LABEL[k])}</b><span>${esc(v)}</span></div>`).join('')}</div></div>` : '';
}

export function confirmHtml() {
  const c = C.ui.confirm;
  if (!c) return '';
  return `<div class="dim" data-v="cancelConfirm"></div><div class="confirm"><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p><div class="two"><button class="btn-line" data-v="cancelConfirm">CANCEL</button><button class="btn-red" ${c.r ? 'data-r' : 'data-v'}="${c.act}">${esc(c.button)}</button></div></div>`;
}

// ---------- custom task editor ----------
export function editorHtml() {
  const e = C.ui.editor;
  return `<div class="body"><div class="blk"><div class="sec cap">Task</div><textarea class="field" id="ctext" placeholder="Type the task, exactly as it should read in the envelope…">${esc(e.text)}</textarea></div>
    <div class="blk"><div class="sec cap">Types</div><div class="types">${['prize', 'filmed', 'live', 'homework', 'solo', 'team', 'creative', 'physical'].map((k) => `<button class="${e.types.includes(k) ? 'on' : ''}" data-v="ctype" data-k="${k}">${label(k)}</button>`).join('')}</div></div>
    <div class="sws"><button class="sw" data-v="chome">Home-friendly<span class="tog${e.home ? ' on' : ''}"></span></button></div></div>
    <div class="act"><div class="msg">${esc(msg)}</div><button class="btn" data-v="csave">SAVE TASK</button></div>`;
}

// ---------- data ----------
export function dataHtml() {
  const games = S().games.filter((g) => g.ended);
  const played = tasksPlayedHtml();
  if (!games.length) return played ? `<div class="body">${played}</div>` : '<p class="empty">No games yet.<br>Finished games, quick runs, scores, photos and videos show up here, and are kept forever.</p>';
  const people = new Map();
  for (const g of games) for (const p of g.players) people.set(p.id, { ...p, ...(people.get(p.id) || {}), name: p.name, color: p.color });
  const wins = {}; for (const g of games) wins[g.winner] = (wins[g.winner] || 0) + 1;
  const list = [...people.values()].map((p) => ({ ...p, wins: wins[p.id] || 0 })).sort((a, b) => b.wins - a.wins);
  const top = list.filter((p) => p.wins === list[0].wins && p.wins > 0);
  const tasksPlayed = games.reduce((n, g) => n + g.taskIds.length, 0);
  const avgMin = games.reduce((n, g) => n + (g.ended - g.started), 0) / games.length / 60000;
  const avg = avgMin < 1 ? '<1' : Math.round(avgMin);
  const max = Math.max(1, ...list.map((p) => p.wins));
  const sel = C.ui.trendPid && people.has(C.ui.trendPid) ? C.ui.trendPid : list[0].id;
  const series = games.filter((g) => g.players.some((p) => p.id === sel)).map((g) => g.totals[sel] ?? 0);
  const W = 330; const H = 100; const hi = Math.max(1, ...series);
  const pts = series.map((v, i) => `${series.length === 1 ? W / 2 : 8 + (i * (W - 16)) / (series.length - 1)},${H - 8 - (v / hi) * (H - 20)}`).join(' ');
  const selP = people.get(sel);
  return `<div class="body">
    <div class="champ" style="padding:14px"><div class="cap">ALL-TIME CHAMPION</div><div class="who" style="font-size:24px">${top.length ? top.map((p) => esc(p.name)).join(' & ') : '—'}</div></div>
    <div class="kpis"><div><div class="cap">Games</div><div class="v">${games.length}</div></div><div><div class="cap">Tasks</div><div class="v">${tasksPlayed}</div></div><div><div class="cap">Avg length</div><div class="v">${avg}m</div></div></div>
    <div class="blk"><div class="sec cap">Wins · tap a name for their trend</div><div class="bars">${list.map((p) => `<button class="${p.id === sel ? 'sel' : ''}" data-v="trend" data-id="${p.id}"><span class="n" style="color:${p.color}">${esc(p.name)}</span><span class="bar"><i style="width:${(p.wins / max) * 100}%;background:${p.color}"></i></span><span class="v">${p.wins}</span></button>`).join('')}</div></div>
    <div class="blk"><div class="sec cap">${esc(selP?.name || '')}'s score by game</div><div class="trend"><svg width="100%" height="110" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${selP?.color}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>${series.length === 1 ? `<circle cx="${W / 2}" cy="${H - 8 - (series[0] / hi) * (H - 20)}" r="4" fill="${selP?.color}"/>` : ''}</svg></div></div>
    ${played}
    <div class="blk"><div class="sec cap">Every game · newest first</div><div class="hist">${[...games].reverse().map((g) => `<div><div class="top"><span>${esc(new Date(g.started).toLocaleDateString())} · ${g.taskIds.length} tasks</span><span style="color:${g.players.find((p) => p.id === g.winner)?.color}">★ ${esc(g.players.find((p) => p.id === g.winner)?.name || '')}</span></div><div class="sc">${g.players.map((p) => `${esc(p.name)} ${g.totals[p.id] ?? 0}`).join(' · ')}</div></div>`).join('')}</div></div>
  </div>`;
}

// Every task you have played, newest first. Tap one for its scores, photos and videos.
function tasksPlayedHtml() {
  const last = new Map();
  for (const r of S().runs || []) last.set(r.taskId, Math.max(last.get(r.taskId) || 0, r.at));
  for (const g of S().games || []) if (g.ended) for (const id of g.taskIds) last.set(id, Math.max(last.get(id) || 0, g.started));
  if (!last.size) return '';
  const media = S().media || [];
  const rows = [...last.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => C.findTask(id)).filter(Boolean).map((t) => {
    const n = media.filter((m) => m.taskId === t.id).length;
    return `<button data-r="hist" data-id="${t.id}"><div class="top"><span>${t.no ? `#${t.no} · ` : ''}${esc(t.where || 'MINE')}</span><span>${C.store.timesPlayed(t.id)}×${n ? ` · ${n} MEDIA` : ''}</span></div><div class="sc">${esc(t.first.length > 70 ? `${t.first.slice(0, 70)}…` : t.first)}</div></button>`;
  }).join('');
  return `<div class="blk"><div class="sec cap">Tasks played · tap for scores, photos, videos</div><div class="hist">${rows}</div></div>`;
}

// ---------- events ----------
export function handle(el, e) {
  const v = el.dataset.v;
  const g = game();
  const st = S().setup ? setup() : null;
  if (v !== 'clock' && v !== 'preset') msg = '';
  switch (v) {
    // setup
    case 'pcount': {
      const st = setup(); const d = Number(el.dataset.d);
      if (d > 0 && st.names.length < 8) { const used = st.names.map((p) => p.color); st.names.push({ name: '', color: shuffle(COLORS.filter((c) => !used.includes(c)))[0] }); }
      if (d < 0 && st.names.length > 2) st.names.pop();
      C.store.put('setup', st); break;
    }
    case 'pickColor': C.ui.colorFor = Number(el.dataset.i); C.ui.sheetV = 'players'; break;
    case 'setColor': { const st = setup(); const i = C.ui.colorFor; const c = el.dataset.c; const other = st.names.findIndex((p, k) => k !== i && p.color === c); if (other >= 0) st.names[other].color = st.names[i].color; st.names[i].color = c; C.store.put('setup', st); C.ui.sheetV = null; break; }
    case 'closeSheet': C.ui.sheetV = null; break;
    case 'tagsOpen': C.ui.sheetV = 'tags'; break;
    case 'count': { const s = setup(); s.settings.count = Math.min(20, Math.max(1, s.settings.count + Number(el.dataset.d))); C.store.put('setup', s); break; }
    case 'type': { const s = setup(); const k = el.dataset.k; const cur = s.settings.types[k]; if (!cur) s.settings.types[k] = 'in'; else if (cur === 'in') s.settings.types[k] = 'out'; else delete s.settings.types[k]; C.store.put('setup', s); break; }
    case 'psetup': case 'plen': { const s = setup(); const f = v === 'psetup' ? 'setup' : 'len'; const a = s.settings[f] || []; const k = el.dataset.k; s.settings[f] = a.includes(k) ? a.filter((x) => x !== k) : [...a, k]; C.store.put('setup', s); break; }
    case 'info': showInfo = 'options'; break;
    case 'closeInfo': showInfo = null; break;
    case 'toggle': { const s = setup(); s.settings[el.dataset.k] = !s.settings[el.dataset.k]; C.store.put('setup', s); break; }
    case 'pick': {
      const c = candidates(); const s = setup();
      if (!c.length) { msg = 'No tasks match. Loosen the options'; break; }
      C.ui.preview = pickTasks(c, s.settings.count); C.ui.playView = 'preview'; C.log('pick', C.ui.preview.join(','));
      break;
    }
    case 'shuffle': C.ui.preview = pickTasks(candidates(), C.ui.preview.length); break;
    case 'swap': { const before = C.ui.preview; C.ui.preview = swapTask(before, Number(el.dataset.i), candidates()); if (before === C.ui.preview) msg = 'No other tasks match'; break; }
    case 'lock': {
      const s = setup();
      const players = playersFromNames(s.names);
      const ng = { id: uid(), started: Date.now(), players, settings: { ...s.settings }, taskIds: [...C.ui.preview], cur: 0, results: [], phase: 'envelope' };
      enterTask(ng); C.ui.playView = null; C.ui.preview = null; saveGame(ng); C.log('lock', ng.id);
      break;
    }
    case 'resume': C.ui.playView = null; break;
    // game
    case 'openEnv': if (!C.ui.envOpen) { C.ui.envOpen = true; C.log('envelope', g.cur); el.classList.add('open'); const h = document.querySelector('.hint'); if (h) h.textContent = ''; msg = ''; const m = document.querySelector('.act .msg'); if (m) m.textContent = ''; setTimeout(() => { const b = document.querySelector('.act .btn'); b?.classList.remove('dis'); }, 1400); return true; } return true;
    case 'start': if (!C.ui.envOpen) { msg = 'Tap the seal first'; break; } g.phase = 'task'; saveGame(g); break;
    case 'secretShow': C.ui.secretShow = true; C.ui.envOpen = false; break;
    case 'secretNext': {
      if (!C.ui.envOpen) { msg = 'Tap the seal first'; break; }
      const order = scorers(g, g.cur, {});
      if ((C.ui.secretIdx || 0) >= order.length - 1) { g.phase = 'task'; saveGame(g); }
      else { C.ui.secretIdx = (C.ui.secretIdx || 0) + 1; C.ui.secretShow = false; C.ui.envOpen = false; }
      break;
    }
    case 'reveal': C.ui.reveal = true; break;
    case 'team': {
      const r = result(g); const id = el.dataset.id;
      r.teams ||= defaultTeams(g.players.filter((p) => p.id !== judgeFor(g, g.cur)));
      const from = r.teams.A.includes(id) ? 'A' : 'B'; const to = from === 'A' ? 'B' : 'A';
      r.teams[from] = r.teams[from].filter((x) => x !== id); r.teams[to].push(id); saveGame(g); break;
    }
    case 'teamShuffle': { const r = result(g); const ps = g.players.filter((p) => p.id !== judgeFor(g, g.cur)); const sh = ps.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); r.teams = defaultTeams(sh); saveGame(g); break; }
    case 'teamsDone': {
      const r = result(g);
      r.teams ||= defaultTeams(g.players.filter((p) => p.id !== judgeFor(g, g.cur)));
      if (!r.teams.A.length || !r.teams.B.length) { msg = 'Each team needs at least one player'; break; }
      g.phase = g.settings.secret ? 'secret' : 'envelope'; saveGame(g); break;
    }
    case 'pts': { const r = result(g); const k = el.dataset.k; const n = Number(el.dataset.n); r.points ||= {}; r.points[k] = r.points[k] === n && !r.dq?.[k] ? undefined : n; if (r.dq) delete r.dq[k]; saveGame(g); break; }
    case 'bonus': { const r = result(g); r.bonus ||= {}; r.bonus[el.dataset.k] = r.bonus[el.dataset.k] ? 0 : 1; saveGame(g); break; }
    case 'dq': { const r = result(g); r.dq ||= {}; r.dq[el.dataset.k] = !r.dq[el.dataset.k]; saveGame(g); break; }
    case 'clock': {
      if (timer.run) { clearInterval(timer.id); timer.run = false; } else { if (!timer.left) timer.left = timer.len; timer.run = true; timer.id = setInterval(tick, 1000); }
      el.classList.toggle('run', timer.run); return true;
    }
    case 'preset': resetTimer(Number(el.dataset.n) * 60); break;
    case 'next': {
      if (!isScored(g, g.cur, result(g))) { msg = 'Score everyone first'; break; }
      C.store.markPlayed(g.taskIds[g.cur], g.id); C.log('scored', `${g.cur}:${JSON.stringify(result(g))}`);
      resetTimer();
      if (g.cur >= g.taskIds.length - 1) g.phase = 'results';
      else { g.cur += 1; enterTask(g); }
      saveGame(g); break;
    }
    case 'tbOpen': {
      const tb = tiebreakPool(C.db.tasks, C.store).filter((t) => !C.store.timesPlayed(t.id));
      const from = tb.length ? tb : tiebreakPool(C.db.tasks, C.store);
      const t = from[Math.floor(Math.random() * from.length)];
      g.tiebreak = { taskId: t.id, players: leaders(g).map((p) => p.id), winner: null };
      C.ui.envOpen = false; g.phase = 'tbEnvelope'; saveGame(g); break;
    }
    case 'tbStart': if (!C.ui.envOpen) { msg = 'Tap the seal first'; break; } g.phase = 'tbPick'; saveGame(g); break;
    case 'tbWin': g.tiebreak.winner = el.dataset.id; saveGame(g); break;
    case 'champ': if (g.phase === 'tbPick' && !g.tiebreak.winner) { msg = 'Tap who won'; break; } if (g.tiebreak) C.store.markPlayed(g.tiebreak.taskId, g.id); g.phase = 'champion'; saveGame(g); break;
    case 'done': {
      const winner = g.tiebreak?.winner || leaders(g)[0]?.id;
      C.store.addGame({ ...g, ended: Date.now(), winner, totals: totals(g) });
      C.store.put('current', null); C.log('done', g.id); break;
    }
    case 'endGame': C.ui.confirm = { title: 'End this game?', text: 'It will not be saved to your records.', button: 'END GAME', act: 'endGameYes' }; C.closeSheet(); break;
    case 'endGameYes': C.store.put('current', null); C.ui.confirm = null; resetTimer(); C.log('end', g?.id); break;
    case 'cancelConfirm': C.ui.confirm = null; break;
    // custom tasks
    case 'ctype': { const k = el.dataset.k; const ed = C.ui.editor; const fmts = ['prize', 'filmed', 'live', 'homework']; if (fmts.includes(k)) ed.types = ed.types.filter((x) => !fmts.includes(x) || x === k); ed.types = ed.types.includes(k) ? ed.types.filter((x) => x !== k) : [...ed.types, k]; break; }
    case 'chome': C.ui.editor.home = !C.ui.editor.home; break;
    case 'csave': {
      const ed = C.ui.editor; const text = (document.getElementById('ctext')?.value || '').trim();
      if (!text) { msg = 'Type the task first'; ed.text = ''; break; }
      const fmt = ed.types.find((k) => ['prize', 'filmed', 'live', 'homework'].includes(k)) || null;
      const task = { id: `c${uid()}`, custom: true, title: text.split('\n')[0].slice(0, 80), brief: [{ note: null, text: text.split(/\n+/).map((x) => x.trim()).filter(Boolean) }], format: fmt, flags: ed.types.filter((k) => k !== fmt), home: ed.home, tags: [], created: Date.now() };
      C.store.put('custom', [...S().custom, task]); C.ui.editor = null; C.afterCustomChange(); C.log('custom-add', task.id); break;
    }
    case 'deleteCustom': C.ui.confirm = { title: 'Delete this task?', text: 'Your own task is removed for good.', button: 'DELETE', act: 'deleteCustomYes', id: el.dataset.id }; break;
    case 'deleteCustomYes': C.store.put('custom', S().custom.filter((t) => t.id !== C.ui.confirm.id)); C.ui.confirm = null; C.closeSheet(); C.afterCustomChange(); break;
    case 'trend': C.ui.trendPid = el.dataset.id; break;
    default: return false;
  }
  return false;
}

export function handleSubmit() { return false; }

// Typing a player's name saves as you go, without redrawing the screen.
export function handleNameInput(el) {
  const st = setup(); const i = Number(el.dataset.name);
  if (!st.names[i]) return;
  st.names[i].name = el.value; C.store.put('setup', st);
}

export const timerRunning = () => timer.run;
