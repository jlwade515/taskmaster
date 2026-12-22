import { createStore } from './store.js';
import { prepare, prepareCustom, filterTasks, chipsFor, fmtDate, esc, label, INFO_FORMAT, INFO_TYPE, TYPE_SHORT, tagIndex, findTags, tagLabel, applyEdit, withGameEdit } from './lib.js';
import { initViews, playHtml, playTitle, playersSheet, tagsSheet, infoSheet, confirmHtml, editorHtml, dataHtml, dataListHtml, dataSheet, handle, handleSubmit, handleNameInput, rosterHtml, rosterPlayers } from './views.js';
import { fitLetter } from './seal.js';
import { initRun, viewOn, viewTitle, viewBack, viewHtml, viewSheets, afterRender, handleRun, startRun, runInput, watchUrl, ICON_CAM, ICON_PEN, ICON_PLAY } from './run.js';
import { lengthOf, setupOf, shownBrief, LEN_LABEL, SETUP_LABEL } from './timer.js';
import { recolor, orderSetupColors } from './game.js';

const store = createStore();
const $app = document.getElementById('app');
const UIKEY = 'taskmaster.ui';
const PAGE = 60;

// ---------- debug trace (Copy debug info) ----------
const trace = [];
const log = (a, d) => { trace.push([new Date().toISOString().slice(11, 19), a, d ?? '']); if (trace.length > 200) trace.shift(); };

// ---------- ui state (survives reload) ----------
let ui = { tab: 'library', scope: 'all', show: null, fmt: [], types: [], tags: [], setup: [], len: [], query: '', theme: 'auto', scroll: {}, limit: 60, views: {} };
try { ui = { ...ui, ...JSON.parse(localStorage.getItem(UIKEY) || '{}') }; } catch {}
// Dialogs and sheets never reopen by themselves after a reload.
for (const k of ['confirm', 'sheetV', 'filter', 'crop', 'tagsOpen', 'view', 'hostEdit', 'textEdit', 'revertTo']) delete ui[k];
ui.scroll ||= {}; ui.views ||= {};
// Filters: each field maps a value to 'in' (show only these) or 'out' (leave these out).
const FIELDS = ['fmt', 'types', 'setup', 'len', 'show', 'tags'];
if (!ui.f) {
  ui.f = {};
  for (const k of FIELDS) ui.f[k] = Object.fromEntries((k === 'show' ? (ui.show != null ? [ui.show] : []) : ui[k] || []).map((v) => [String(v), 'in']));
}
for (const k of FIELDS) ui.f[k] ||= {};
for (const k of ['fmt', 'types', 'setup', 'len', 'show', 'tags']) delete ui[k];
const fin = (k) => Object.keys(ui.f[k]).filter((v) => ui.f[k][v] === 'in');
const fout = (k) => Object.keys(ui.f[k]).filter((v) => ui.f[k][v] === 'out');
const fOn = () => FIELDS.reduce((n, k) => n + Object.keys(ui.f[k]).length, 0);
const fArgs = () => ({ scope: ui.scope, query: ui.query, fmt: fin('fmt'), types: fin('types'), setup: fin('setup'), len: fin('len'), tags: fin('tags'), show: fin('show').length ? fin('show') : null, x: Object.fromEntries(FIELDS.map((k) => [k, fout(k)])) });
// Tap once to show only these, again to leave them out, again to clear.
const cycle = (k, v) => { const m = ui.f[k]; v = String(v); if (!m[v]) m[v] = 'in'; else if (m[v] === 'in') m[v] = 'out'; else delete m[v]; };
const saveUi = () => { try { localStorage.setItem(UIKEY, JSON.stringify(ui)); } catch {} };

let db = { tasks: [], shows: [], source: null };
let custom = [];
const libTasks = () => [...custom, ...db.tasks];
let shown = [];
let limit = Math.max(PAGE, ui.limit || PAGE);
let sheet = null; // { kind:'task', id } | { kind:'more' } | { kind:'menu' }
let toast = null; // { text, undo }

const ICON = {
  mark: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="8.2" fill="none" stroke="currentColor" stroke-width="1.6"/><g transform="rotate(0 12 13.5)"><rect x="11.2" y="2.9" width="1.6" height="1.8" fill="currentColor"/><rect x="9.8" y="1.3" width="4.4" height="1.6" fill="currentColor"/></g><g transform="rotate(-45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2" fill="currentColor"/><rect x="10.3" y="2.2" width="3.4" height="1.3" fill="currentColor"/></g><g transform="rotate(45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2" fill="var(--orange)"/><rect x="10.3" y="2.2" width="3.4" height="1.3" fill="var(--orange)"/></g><rect transform="rotate(45 12 13.5)" x="11.4" y="7" width="1.2" height="7.1" fill="var(--orange)"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L6 10l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/></svg>',
  menu: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="4" width="16" height="2.2" fill="currentColor"/><rect x="2" y="9" width="16" height="2.2" fill="currentColor"/><rect x="2" y="14" width="16" height="2.2" fill="currentColor"/></svg>',
  eye: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  eyeOff: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 20L20 4" stroke="currentColor" stroke-width="1.8"/></svg>',
  filter: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M6 10h8M9 15h2" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="11.5" y="11" width="2.4" height="6" transform="rotate(-45 12.7 14)" fill="currentColor"/></svg>',
  library: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="3" width="16" height="3" fill="currentColor"/><rect x="3" y="9.5" width="16" height="3" fill="currentColor"/><rect x="3" y="16" width="16" height="3" fill="currentColor"/></svg>',
  play: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M6 3l13 8-13 8z" fill="currentColor"/></svg>',
  data: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="12" width="4" height="7" fill="currentColor"/><rect x="9" y="7" width="4" height="12" fill="currentColor"/><rect x="15" y="3" width="4" height="16" fill="currentColor"/></svg>',
};

const SETUP_SHORT = { none: 'NOTHING', household: 'HOUSEHOLD', props: 'PROPS', space: 'BIG SPACE' };
const LEN_SHORT = { u2: 'UNDER 2M', '2-10': '2–10M', '10-30': '10–30M', '30+': '30M+' };
const SCOPES = [['all', 'ALL'], ['fav', '★'], ['mine', 'MINE'], ['hidden', 'HIDDEN']];
const FMTS = ['prize', 'filmed', 'live', 'homework'];
const TYPES = INFO_TYPE.map(([k]) => k);
const filtersOn = () => fOn() || ui.scope !== 'all';
let tagIdx = null;
const tags = () => (tagIdx ||= tagIndex(libTasks()));
const ii = (k) => `<button class="ii" data-act="info" data-k="${k}" aria-label="What these mean">i</button>`;

function refilter() { shown = filterTasks(libTasks(), fArgs(), store); limit = PAGE; ui.scroll['library|.list'] = 0; }
const findTask = (id) => (typeof id === 'string' ? custom.find((t) => t.id === id) : db.tasks.find((t) => t.id === id));

function rowHtml(t) {
  const played = store.timesPlayed(t.id);
  const hiddenView = ui.scope === 'hidden';
  const chips = [
    t.where ? `<span class="chip show">${esc(t.where)}</span>` : '',
    ...chipsFor(t).map((c) => `<span class="chip">${esc(c)}</span>`),
    played ? `<span class="chip show pcnt">${played}×</span>` : '',
  ].join('');
  const right = hiddenView ? `<button class="restore" data-act="unhide" data-id="${t.id}">SHOW</button>` : '';
  return `<div class="row${played ? ' played' : ''}" data-open="${t.id}"><div class="b"><div class="q">${t.no ? `<span class="no">#${t.no}</span> ` : ''}${esc(t.first)}</div><div class="m">${chips}</div></div>${right}</div>`;
}

function libraryHtml() {
  const n = shown.length;
  const noun = `${ui.scope === 'hidden' ? 'hidden ' : ''}task${n === 1 ? '' : 's'}`;
  const hiddenN = Object.keys(store.state.hidden).length;
  const nOn = fOn() + (ui.scope !== 'all' ? 1 : 0);
  const ph = `${(filtersOn() ? n : libTasks().length).toLocaleString()} ${ui.scope === 'hidden' ? 'hidden ' : ''}task${(filtersOn() ? n : 2) === 1 ? '' : 's'}`;
  return `
    <div class="sbar"><div class="search">${ICON.search}<input id="q" type="search" inputmode="search" autocomplete="off" placeholder="Search ${ph}" value="${esc(ui.query)}">${ui.query ? '<button class="clr" data-act="clear" aria-label="Clear">×</button>' : ''}<button class="fbtn" data-act="filters" aria-label="Filters${nOn ? `, ${nOn} on` : ''}">${ICON.filter}${nOn ? `<span class="bdg">${nOn}</span>` : ''}</button></div></div>
    <div class="lwrap"><div class="sidx" id="sidx" aria-label="Jump to task number"></div><div class="list" id="list">${keepList ? '' : `${rowsHtml(0, limit)}${n > limit ? '<div class="more-row" id="sentinel">Loading more…</div>' : n === 0 ? `<div class="more-row">${ui.scope === 'hidden' ? 'Nothing hidden.' : ui.scope === 'fav' ? 'No favorites yet. Open a task and tap ☆.' : ui.scope === 'mine' ? 'No tasks of your own yet. Tap + to write one.' : 'No tasks match.'}</div>` : ''}`}</div></div>`;
}

function taskSheet(t) {
  const played = store.timesPlayed(t.id);
  const fav = store.isFav(t.id); const hid = store.isHidden(t.id);
  const types = [t.format, ...t.flags].filter(Boolean).map(label);
  if (t.home) types.push('HOME-FRIENDLY');
  const brief = t.brief.length
    ? shownBrief(t).map((b) => `${b.note ? `<div class="cap note">${esc(b.note)}</div>` : ''}<div class="brief">${b.text.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>`).join('')
    : `<div class="brief">${esc(t.title)}</div><div class="cap note">Exact wording not revealed on the show</div>`;
  const len = lengthOf(t, store.avgTime(t.id)); const su = setupOf(t);
  const nMedia = (store.state.media || []).filter((m) => m.taskId === t.id).length;
  const open = ui.tagsOpen === t.id;
  return `<div class="dim" data-act="close"></div><div class="sheet" role="dialog" aria-label="Task"><div class="grab"></div>
    <div class="shead"><div class="m">${t.no ? `<span class="chip num">#${t.no}</span>` : ''}<span class="chip show">${esc(t.where || t.showName || 'MINE')}</span>${types.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}${t.gameEdit || t.edit ? '<span class="chip used">EDITED</span>' : ''}</div>
      <div class="sicons"><button class="sic" data-r="editText" data-id="${t.id}"${sheet?.inGame ? ' data-game="1"' : ''} aria-label="Edit task text">${ICON_PEN}</button>${hid ? '' : `<button class="sic${fav ? ' on' : ''}" data-act="fav" data-id="${t.id}" aria-label="${fav ? 'Unfavorite' : 'Favorite'}">${fav ? '★' : '☆'}</button>`}<button class="sic${hid ? ' on' : ''}" data-act="${hid ? 'unhide' : 'hide'}" data-id="${t.id}" aria-label="${hid ? 'Show again' : 'Hide'}">${hid ? ICON.eyeOff : ICON.eye}</button></div></div>
    ${brief}
    <div class="facts"><div><div class="cap">Length</div><div class="v">${esc(len.text)}</div></div><div><div class="cap">Setup</div><div class="v">${esc(su.text)}</div></div><div><div class="cap">Played</div>${played ? `<button class="v plink" data-r="runs" data-id="${t.id}">${played}× ›</button>` : '<div class="v">Never</div>'}</div></div>
    <div class="row2${t.video ? ' r4' : ''}"><button class="pill" data-r="host" data-id="${t.id}">HOST SETUP</button><button class="pill${open ? ' on' : ''}" data-act="tagsToggle" data-id="${t.id}">${open ? '− TAGS' : '+ TAGS'}</button><button class="pill" data-r="hist" data-id="${t.id}">${ICON_CAM} MEDIA${nMedia ? ` ${nMedia}` : ''}</button>${t.video ? `<a class="pill" href="${esc(watchUrl(t))}" target="_blank" rel="noopener" data-watch="${t.id}">${ICON_PLAY} WATCH</a>` : ''}</div>
    ${open ? `<div class="stags">${t.tags.length ? t.tags.map((g) => `<button data-tagjump="${esc(g)}">${esc(tagLabel(g))}</button>`).join('') : '<span class="muted">No tags</span>'}</div>` : ''}
    ${sheet?.slot >= 0 ? `<div class="keep2"><button class="go" data-act="close">KEEP</button><button class="go alt" data-v="swap" data-i="${sheet.slot}">SWAP</button></div>` : sheet?.inGame ? `<button class="go" data-act="close">YOUR TIME <b>STARTS</b> NOW</button>` : t.brief.length && !t.briefUnknown ? `<button class="go" data-act="go" data-id="${t.id}">YOUR TIME <b>STARTS</b> NOW</button>` : ''}
    ${t.custom ? `<div class="two" style="margin-top:8px"><button class="btn-red" data-v="deleteCustom" data-id="${t.id}">DELETE MY TASK</button></div>` : ''}</div>`;
}

function tagPicker(mode, sel) {
  // sel: { tag: 'in' | 'out' }. Library tags are include-only.
  const chips = Object.entries(sel).map(([g, st]) => `<button class="tchip ${st}" data-tagset="${esc(g)}" data-mode="${mode}">${st === 'out' ? 'NO ' : ''}${esc(tagLabel(g))} ✕</button>`).join('');
  return `<div class="tagp">${chips ? `<div class="tsel">${chips}</div>` : ''}<div class="tq">${ICON.search}<input id="tagq" data-mode="${mode}" placeholder="Find tags: balloons, eggs, water…" autocomplete="off" value="${esc(tagQuery)}"></div><div class="tres" id="tres">${tagResults(mode, sel)}</div></div>`;
}
let tagQuery = '';
// Library tags narrow down: each pick keeps only tasks with every picked tag. Tags that still
// share tasks with the current list stay lit (with how many), the rest go dim.
function tagResults(mode, sel) {
  if (mode !== 'lib' || !filtersOn()) {
    return findTags(tags(), tagQuery, 36).filter(([g]) => !sel[g]).map(([g, c]) => `<button data-tagadd="${esc(g)}" data-mode="${mode}">${esc(tagLabel(g))}<i>${c}</i></button>`).join('') || '<span class="none">No tags match</span>';
  }
  const inList = new Map();
  for (const t of shown) for (const g of new Set(t.tags)) inList.set(g, (inList.get(g) || 0) + 1);
  const lit = findTags([...inList.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), tagQuery, 60).filter(([g]) => !sel[g]);
  const dim = findTags(tags(), tagQuery, 60).filter(([g]) => !sel[g] && !inList.has(g)).slice(0, Math.max(0, 48 - lit.length));
  return [...lit.map(([g, c]) => `<button data-tagadd="${esc(g)}" data-mode="lib">${esc(tagLabel(g))}<i>${c}</i></button>`),
    ...dim.map(([g]) => `<button class="dimtag" data-tagadd="${esc(g)}" data-mode="lib">${esc(tagLabel(g))}<i>0</i></button>`)].join('') || '<span class="none">No tags match</span>';
}
const libSel = () => ui.f.tags;

function filtersDrop() {
  const opt = (attr, k, l, on) => `<button class="${on ? 'on' : ''}" data-${attr}="${k}">${esc(l)}</button>`;
  const tri = (f, k, l) => { const st = ui.f[f][String(k)]; return `<button class="${st === 'in' ? 'on' : st === 'out' ? 'out' : ''}" data-ff="${f}" data-k="${k}">${st === 'out' ? 'NO ' : ''}${esc(l)}</button>`; };
  return `<div class="dim" data-act="close"></div><div class="drop" id="drop"><div class="dscroll">
    <div class="sec cap">Show me</div><div class="opts o4">${SCOPES.map(([k, l]) => opt('scope', k, l, ui.scope === k)).join('')}</div>
    <div class="sec cap">Tap to include, again to leave out</div>
    <div class="sec cap">Format${ii('format')}</div><div class="opts o4">${FMTS.map((k) => tri('fmt', k, label(k))).join('')}</div>
    <div class="sec cap">Type${ii('type')}</div><div class="opts o5">${TYPES.map((k) => tri('types', k, TYPE_SHORT[k] || label(k))).join('')}</div>
    <div class="sec cap">Setup</div><div class="opts o4">${Object.entries(SETUP_SHORT).map(([k, l]) => tri('setup', k, l)).join('')}</div>
    <div class="sec cap">Length of one go</div><div class="opts o4">${Object.entries(LEN_SHORT).map(([k, l]) => tri('len', k, l)).join('')}</div>
    <div class="sec cap">Tags · ${filtersOn() ? `${shown.length.toLocaleString()} / ${libTasks().length.toLocaleString()} tasks` : `${tags().length.toLocaleString()} tags`}</div>${tagPicker('lib', libSel())}
    <div class="sec cap">Show</div><div class="opts o6">${db.shows.map((x) => tri('show', x.id, x.code)).join('')}</div>
    </div><div class="two dfoot"><button class="btn-line" data-act="clearFilters">CLEAR</button><button class="btn-fill" data-act="close">DONE · ${filtersOn() ? `${shown.length.toLocaleString()} / ${libTasks().length.toLocaleString()}` : libTasks().length.toLocaleString()}</button></div></div>`;
}

function showsSheet() {
  return `<div class="dim" data-act="close"></div><div class="sheet"><div class="grab"></div>
    <div class="sec cap">Show</div><div class="opts"><button class="${Object.keys(ui.f.show).length ? '' : 'on'}" data-show="">ALL SHOWS</button>${db.shows.map((x) => `<button class="${ui.f.show[x.id] === 'in' ? 'on' : ui.f.show[x.id] === 'out' ? 'out' : ''}" data-show="${x.id}">${esc(x.code)}</button>`).join('')}</div>
    <div class="credit" style="text-align:left;line-height:1.6">${db.shows.map((x) => `<b>${esc(x.code)}</b> ${esc(x.name)}`).join(' · ')}</div></div>`;
}

function infoTable(rows) {
  return `<div class="itab">${rows.map(([k, v]) => `<div><b>${esc(TYPE_SHORT[k] || label(k))}</b><span>${esc(v)}</span></div>`).join('')}</div>`;
}
function libInfoSheet(k) {
  return `<div class="dim" data-act="close"></div><div class="sheet"><div class="grab"></div><div class="sec cap">${k === 'format' ? 'Format' : 'Type'}</div>${infoTable(k === 'format' ? INFO_FORMAT : INFO_TYPE)}</div>`;
}

function menuSheet() {
  return `<div class="dim" data-act="close"></div><div class="sheet"><div class="grab"></div>
    <div class="mrow">Theme<span class="tri">${['auto', 'light', 'dark'].map((k) => `<span class="${ui.theme === k ? 'on' : ''}" data-theme-set="${k}">${k.toUpperCase()}</span>`).join('')}</span></div>
    <button class="mrow" data-act="debug">Copy debug info</button>
    ${store.state.current ? '<button class="mrow" data-v="endGame" style="color:var(--red)">End game</button>' : ''}</div>`;
}


// Theme: Auto follows the iPhone's light/dark setting.
const sysDark = matchMedia('(prefers-color-scheme: dark)');
let lastTheme;
const applyTheme = () => {
  const t = ui.theme === 'auto' ? (sysDark.matches ? 'dark' : 'light') : ui.theme;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#1D1F22' : '#E9EBEE');
  if (t === lastTheme) return;
  lastTheme = t;
  // iOS status bar text: light on dark theme, dark on light theme.
  try { globalThis.Capacitor?.Plugins?.StatusBar?.setStyle({ style: t === 'dark' ? 'DARK' : 'LIGHT' }); } catch {}
};
sysDark.addEventListener?.('change', applyTheme);

// Nothing jumps: every scrolling area keeps its place through redraws and tab switches,
// and the field you were typing in keeps focus.
const SCROLLERS = ['.list', '.body', '.dscroll', '.sheet'];
let renderedTab = null;
// The Library list can hold thousands of rows; a redraw that keeps the same list (opening a task, a toast)
// reuses the rows already on screen instead of rebuilding them.
let keepList = null, listFor = null;
// The opening screen's grid and clouds in a few spots. Each spot keeps its own clouds across redraws,
// so a score tap does not restart them.
const txP = {};
function texture() {
  if (!window.TX) return;
  const put = (el, key, grid) => { if (!el || el.querySelector(':scope > .tx')) return; txP[key] ||= TX.params(); TX.mount(el, { grid, params: txP[key] }); };
  put(document.querySelector('.card .timer'), 'timer', 24);
  document.querySelectorAll('.others > div').forEach((el, i) => put(el, `score${i}`, 24));
  put(document.querySelector('.champ'), 'champ', 48);
  if (document.querySelector('.main p.empty')) put(document.querySelector('.main'), 'empty', 72);
  const list = document.getElementById('list');
  if (list && !list.querySelector('.row') && list.querySelector('.more-row')) put(list, 'empty', 72);
}

// Swap in everything new except the Library rows, which stay where they are (no detach, no relayout).
function patchKeepingList(html) {
  const tpl = document.createElement('template'); tpl.innerHTML = html;
  const nm = tpl.content.querySelector('main.main'), om = $app.querySelector('main.main'), olw = om.querySelector('.lwrap');
  for (const c of [...om.children]) if (c !== olw) c.remove();
  let after = false;
  for (const c of [...nm.children]) {
    if (c.classList.contains('lwrap')) { olw.querySelector('#sidx')?.replaceWith(c.querySelector('#sidx')); after = true; continue; }
    if (after) om.append(c); else olw.before(c);
  }
  for (const c of [...$app.children]) if (c !== om) c.remove();
  after = false;
  for (const c of [...tpl.content.children]) {
    if (c.matches('main.main')) { after = true; continue; }
    if (after) $app.append(c); else om.before(c);
  }
}
function render() {
  if (renderedTab) for (const sel of SCROLLERS) { const n = $app.querySelector(sel); if (n) ui.scroll[`${renderedTab}|${sel}`] = n.scrollTop; }
  // A new screen (not the same one redrawn) starts at the top.
  if (ui.newScreen) { ui.scroll[`${ui.tab}|.body`] = 0; ui.newScreen = false; }
  const act = document.activeElement;
  const focus = act && $app.contains(act) && act.id ? { id: act.id, start: act.selectionStart, end: act.selectionEnd } : act?.dataset?.name != null ? { name: act.dataset.name } : null;
  saveUi();
  applyTheme();
  const vw = !ui.editor && viewOn();
  const old = document.getElementById('list');
  keepList = !vw && !ui.editor && ui.tab === 'library' && renderedTab === 'library' && old && listFor === shown ? old : null;
  if (!keepList && ui.tab === 'library') listFor = shown;
  const main = vw ? viewHtml(vw) : ui.editor ? editorHtml() : ui.tab === 'library' ? libraryHtml() : ui.tab === 'play' ? playHtml() : dataHtml();
  const inGame = ui.tab === 'play' && store.state.current && !ui.playView;
  const back = vw ? (viewBack(vw) && 'viewBack') : ui.editor ? 'cancelEditor' : inGame ? 'toSetup' : ui.tab === 'play' && ui.playView === 'preview' ? 'toSetupPick' : null;
  const title = vw ? viewTitle(vw) : ui.editor ? 'New task' : ui.tab === 'library' ? 'Your Time Starts Now' : ui.tab === 'play' ? playTitle() : 'Data';
  const t = sheet?.kind === 'task' ? (sheet.inGame ? withGameEdit(findTask(sheet.id), store.state.current?.edits?.[sheet.id]) : findTask(sheet.id)) : null;
  const html = `
    <header class="hd">${back ? `<button class="ic" style="margin:0 0 0 -12px" data-act="${back}" aria-label="Back">${ICON.back}</button>` : `<span class="mk">${ICON.mark}</span>`}<span class="t">${esc(title)}</span>${vw?.kind === 'host' && !ui.hostEdit ? `<button class="ic" data-r="hostEdit" aria-label="Edit host setup">${ICON_PEN}</button>` : ''}${ui.tab === 'library' && !ui.editor && !vw ? '<button class="ic plus" data-act="newTask" aria-label="New task">+</button>' : ''}<button class="ic" data-act="menu" aria-label="Menu">${ICON.menu}</button></header>
    <main class="main">${main}</main>
    <nav class="tabs">${[['library', 'LIBRARY'], ['play', 'PLAY'], ['data', 'DATA']].map(([k, l]) => `<button class="tab${k === ui.tab ? ' on' : ''}" data-tab="${k}">${ICON[k]}${l}</button>`).join('')}</nav>
    ${t ? taskSheet(t) : sheet?.kind === 'filters' ? filtersDrop() : sheet?.kind === 'shows' ? showsSheet() : sheet?.kind === 'info' ? libInfoSheet(sheet.k) : sheet?.kind === 'menu' ? menuSheet() : ''}
    ${viewSheets()}${dataSheet()}${ui.sheetV === 'players' ? playersSheet() : ''}${tagsSheet()}${infoSheet()}${confirmHtml()}
    ${toast ? `<div class="toast"><span>${esc(toast.text)}</span>${toast.undo ? '<button data-act="undo">UNDO</button>' : ''}</div>` : ''}`;
  if (keepList && $app.contains(keepList)) patchKeepingList(html); else $app.innerHTML = html;
  keepList = null;
  renderedTab = ui.tab;
  placeDrop();
  for (const sel of SCROLLERS) { const n = $app.querySelector(sel); const v = ui.scroll[`${ui.tab}|${sel}`]; if (n && v) n.scrollTop = v; }
  if (focus) { const f = focus.id ? document.getElementById(focus.id) : document.querySelector(`[data-name="${focus.name}"]`); if (f) { f.focus({ preventScroll: true }); try { if (focus.start != null) f.setSelectionRange(focus.start, focus.end); } catch {} } }
  watchSentinel();
  wireIndex();
  afterRender();
  fitLetter();
  texture();
  // A note with nothing to undo fades by itself.
  clearTimeout(toastT);
  if (toast && !toast.undo) { const mine = toast; toastT = setTimeout(() => { if (toast === mine) { toast = null; document.querySelector('.toast')?.remove(); } }, 2600); }
}
let toastT;

// The filter panel hangs from the search bar down to the tab bar, so nothing is cut off.
function placeDrop() {
  const d = document.getElementById('drop'); const bar = $app.querySelector('.sbar'); const tabs = $app.querySelector('.tabs');
  if (!d || !bar || !tabs) return;
  const top = bar.getBoundingClientRect().bottom; const bottom = tabs.getBoundingClientRect().top;
  d.style.top = `${top}px`; d.style.height = `${bottom - top}px`;
  const dim = d.previousElementSibling; if (dim) dim.style.bottom = `${innerHeight - bottom}px`;
}
addEventListener('resize', placeDrop);

// Section index, like iPhone Contacts: task numbers in blocks (1, 200, 400 …) down the right edge,
// always there when the list is in number order. Tap or slide along it: the list jumps to that block
// with no animation and a light tap of haptic feedback for each new block. Blocks have sticky headers.
let secs = null, secsFor = null;
function sections() {
  if (secsFor === shown) return secs;
  secsFor = shown; secs = null;
  const nums = shown.filter((t) => t.no).map((t) => t.no);
  if (shown.length < 120 || nums.length < 2 || ui.query.trim()) return null;
  for (let i = 1; i < nums.length; i++) if (nums[i] < nums[i - 1]) return null;   // not in number order
  const list = document.getElementById('list'); const room = Math.max(200, (list?.clientHeight || 560) - 24);
  const max = nums[nums.length - 1], fit = Math.floor(room / 21);
  const step = [50, 100, 200, 250, 500, 1000, 2000].find((x) => Math.floor(max / x) + 1 <= fit) || 5000;
  const out = []; let j = 0;
  for (let v = 0; v <= max; v += step) {
    while (j < shown.length && !(shown[j].no >= Math.max(1, v))) j++;
    out.push({ label: v === 0 ? '1' : String(v), start: v === 0 ? 0 : j });
  }
  // A block with no tasks (filters) points at the next one that has some.
  for (let k = out.length - 1; k >= 0; k--) if (out[k].start >= shown.length) out[k].start = k + 1 < out.length ? out[k + 1].start : shown.length - 1;
  secs = out; return secs;
}
// Rows from..to, with a sticky header where a block starts.
function rowsHtml(from, to) {
  const sc = sections(); const starts = sc ? new Map(sc.map((x, k) => [x.start, k])) : null; let h = '';
  for (let i = from; i < to && i < shown.length; i++) {
    if (starts?.has(i)) { const k = starts.get(i); const lab = sc[k].label; h += `<div class="shd" data-sec="${i}">#${lab === '1' ? '1' : lab}</div>`; }
    h += rowHtml(shown[i]);
  }
  return h;
}
function renderThrough(k) {
  if (k < limit) return;
  const list = document.getElementById('list'); const s = document.getElementById('sentinel'); const from = limit;
  limit = Math.min(shown.length, k + PAGE); ui.limit = limit;
  const html = rowsHtml(from, limit);
  if (s) s.insertAdjacentHTML('beforebegin', html); else list.insertAdjacentHTML('beforeend', html);
  if (limit >= shown.length) { s?.remove(); io?.disconnect(); }
}
// iPhone Safari has no vibrate(); tapping a hidden switch gives the system's selection tick (iOS 18+).
let hap;
function tick() {
  if (navigator.vibrate) { navigator.vibrate(4); return; }
  if (!hap) { hap = document.createElement('label'); hap.className = 'hap'; hap.innerHTML = '<input type="checkbox" switch>'; document.body.append(hap); }
  hap.click();
}
// Once the index shows, the rest of the rows load in small batches so a jump never waits on them.
function fillRest() {
  if (limit >= shown.length || !document.getElementById('list')) return;
  renderThrough(Math.min(shown.length - 1, limit + 250));
  setTimeout(fillRest, 40);
}
function wireIndex() {
  const list = document.getElementById('list'), ix = document.getElementById('sidx');
  if (!list || !ix) return;
  const sc = sections(); const wrap = ix.parentElement;
  wrap.classList.toggle('idx', !!sc);
  if (!sc) { ix.innerHTML = ''; return; }
  ix.innerHTML = `<div class="ix">${sc.map((x) => `<span>${x.label}</span>`).join('')}</div>`;
  let cur = -1, on = false;
  // Hidden until you scroll a good distance (about a screen and a half), then it sits over the list
  // and fades again 1.5 s after the list stops, unless a finger is on it.
  let travel = 0, lastTop = list.scrollTop, hideT = 0;
  const hide = () => { clearTimeout(hideT); hideT = setTimeout(() => { if (!on) { ix.classList.remove('show'); travel = 0; } }, 1500); };
  list.onscroll = () => {
    travel += Math.abs(list.scrollTop - lastTop); lastTop = list.scrollTop;
    if (!ix.classList.contains('show') && travel > list.clientHeight * 1.5) { ix.classList.add('show'); fillRest(); }
    if (ix.classList.contains('show')) hide(); else { clearTimeout(hideT); hideT = setTimeout(() => { travel = 0; }, 800); }
  };
  const go = (y) => {
    const r = ix.firstChild.getBoundingClientRect();
    const k = Math.max(0, Math.min(sc.length - 1, Math.floor(((y - r.top) / r.height) * sc.length)));
    if (k === cur) return; cur = k; tick();
    renderThrough(sc[k].start);
    // Measure from the block's first row: a stuck header reports where it is stuck, not where it sits.
    const row = list.querySelector(`.row[data-open="${shown[sc[k].start].id}"]`); if (!row) return;
    const hd = row.previousElementSibling?.classList.contains('shd') ? row.previousElementSibling.offsetHeight : 0;
    list.scrollTop = row.offsetTop - list.offsetTop - hd;
  };
  ix.onpointerdown = (e) => { if (!ix.classList.contains('show')) return; e.preventDefault(); clearTimeout(hideT); list.style.overflowY = 'hidden'; ix.setPointerCapture(e.pointerId); on = true; cur = -1; go(e.clientY); };
  let fy = 0, fr = 0;
  ix.onpointermove = (e) => { if (!on) return; e.preventDefault(); fy = e.clientY; if (!fr) fr = requestAnimationFrame(() => { fr = 0; if (on) go(fy); }); };
  ix.onpointerup = ix.onpointercancel = () => { on = false; list.style.overflowY = ''; hide(); };
}

// Rows render in pages of 60 as you scroll, so 4,000+ tasks stay fast.
let io;
function watchSentinel() {
  io?.disconnect();
  const s = document.getElementById('sentinel');
  if (!s) return;
  io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    const list = document.getElementById('list');
    const from = limit; limit += PAGE; ui.limit = limit;
    s.insertAdjacentHTML('beforebegin', rowsHtml(from, limit));
    if (limit >= shown.length) { s.remove(); io.disconnect(); }
  }, { root: document.getElementById('list'), rootMargin: '600px' });
  io.observe(s);
}

function updateRow(id) {
  const row = document.querySelector(`.row[data-open="${id}"]`);
  const t = findTask(id);
  if (row && t) row.outerHTML = rowHtml(t);
}

$app.addEventListener('click', async (e) => {
  const rEl = e.target.closest('[data-r]');
  if (rEl) { if (toast) toast = null; if (rEl.dataset.r === 'host' || rEl.dataset.r === 'hist') sheet = null; await handleRun(rEl); return; }
  const vEl = e.target.closest('[data-v]');
  if (vEl && !e.target.closest('[data-act],[data-tab],[data-scope],[data-ff],[data-show],[data-open],[data-tagadd],[data-tagset],[data-tagjump]')?.contains(vEl)) {
    if (vEl.tagName === 'FORM') return;
    if (toast) toast = null;
    const handled = handle(vEl, e);
    if (!handled) render();
    return;
  }
  const th = e.target.closest('[data-theme-set]');
  if (th) { ui.theme = th.dataset.themeSet; saveUi(); log('theme', ui.theme); return render(); }
  const el = e.target.closest('[data-act],[data-tab],[data-scope],[data-ff],[data-show],[data-open],[data-tagadd],[data-tagset],[data-tagjump]');
  if (!el) return;
  const id = /^c/.test(el.dataset.id || '') ? el.dataset.id : Number(el.dataset.id);
  if (toast && el.dataset.act !== 'undo') toast = null;
  if (el.dataset.tab) { if (el.dataset.tab === ui.tab) return; ui.tab = el.dataset.tab; sheet = null; saveUi(); log('tab', ui.tab); return render(); }
  const tog = (arr, k) => (arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k]);
  const refresh = (what) => { if (sheet?.kind !== 'filters') sheet = null; saveUi(); refilter(); log('filter', what); render(); document.getElementById('list')?.scrollTo(0, 0); };
  if (el.dataset.scope) { ui.scope = el.dataset.scope; return refresh(`scope:${ui.scope}`); }
  if (el.dataset.ff) { cycle(el.dataset.ff, el.dataset.k); return refresh(`${el.dataset.ff}:${el.dataset.k}=${ui.f[el.dataset.ff][el.dataset.k] || 'off'}`); }
  // A tag on a task opens the Library with just that tag.
  if (el.dataset.tagjump) { ui.scope = 'all'; for (const k of FIELDS) ui.f[k] = {}; ui.query = ''; ui.f.tags = { [el.dataset.tagjump]: 'in' }; sheet = null; return refresh(`tagjump:${el.dataset.tagjump}`); }
  if (el.dataset.tagadd || el.dataset.tagset) {
    const g = el.dataset.tagadd || el.dataset.tagset;
    if (el.dataset.mode === 'lib') { if (el.dataset.tagadd) ui.f.tags[g] = 'in'; else cycle('tags', g); return refresh(`tags:${g}=${ui.f.tags[g] || 'off'}`); }
    playTagToggle(g, !!el.dataset.tagadd); return render();
  }
  if (el.dataset.show !== undefined) { if (el.dataset.show === '') ui.f.show = {}; else cycle('show', el.dataset.show); return refresh('show'); }
  switch (el.dataset.act) {
    case 'fav': {
      const on = store.toggleFav(id); log('fav', `${id}:${on}`);
      if (ui.scope === 'fav') { refilter(); return render(); }
      if (sheet) return render();
      return updateRow(id);
    }
    case 'hide': store.toggleHidden(id); log('hide', id); toast = { text: 'Hidden. Find it under HIDDEN.', undo: id }; sheet = null; refilter(); return render();
    case 'unhide': store.toggleHidden(id); log('unhide', id); sheet = null; refilter(); return render();
    case 'undo': if (toast?.undo) { store.toggleHidden(toast.undo); log('undo-hide', toast.undo); } toast = null; refilter(); return render();
    case 'shows': sheet = { kind: 'shows' }; return render();
    case 'tagsToggle': ui.tagsOpen = ui.tagsOpen === id ? null : id; return render();
    case 'go': { const t = findTask(id); if (!t) return; sheet = null; ui.tagsOpen = null; startRun(t); return render(); }
    case 'viewBack': await handleRun({ dataset: { r: 'back' } }); return;
    case 'info': sheet = { kind: 'info', k: el.dataset.k, back: sheet?.kind === 'filters' }; return render();
    case 'filters': sheet = sheet?.kind === 'filters' ? null : { kind: 'filters' }; return render();
    case 'clearFilters': for (const k of FIELDS) ui.f[k] = {}; ui.scope = 'all'; tagQuery = ''; saveUi(); refilter(); return render();
    case 'newTask': ui.editor = { text: '', types: [], home: true }; return render();
    case 'cancelEditor': ui.editor = null; return render();
    case 'toSetup': ui.playView = 'setup'; return render();
    case 'toSetupPick': ui.playView = null; ui.preview = null; return render();
    case 'menu': sheet = { kind: 'menu' }; return render();
    case 'close': sheet = sheet?.kind === 'info' && sheet.back ? { kind: 'filters' } : null; tagQuery = ''; return render();
    case 'clear': ui.query = ''; saveUi(); refilter(); render(); return document.getElementById('q')?.focus();
    case 'debug': {
      const info = JSON.stringify({ app: 'your-time-starts-now', ui, counts: { tasks: db.tasks.length, fav: Object.keys(store.state.fav).length, hidden: Object.keys(store.state.hidden).length }, snapshot: db.source?.snapshot, ua: navigator.userAgent, trace }, null, 1);
      try { await navigator.clipboard.writeText(info); el.textContent = 'Copied'; } catch { el.textContent = 'Copy failed'; }
      return;
    }
    default:
      if (el.dataset.open) { const oid = /^c/.test(el.dataset.open) ? el.dataset.open : Number(el.dataset.open); const slot = ui.tab === 'play' && ui.preview && !store.state.current ? ui.preview.findIndex((x) => x === oid) : -1; const inGame = ui.tab === 'play' && !!store.state.current && !ui.playView && !ui.preview; sheet = { kind: 'task', id: oid, slot, inGame }; log('open', el.dataset.open); render(); }
  }
});

$app.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.target.dataset?.name == null) return;
  e.preventDefault();
  const next = document.querySelector(`[data-name="${Number(e.target.dataset.name) + 1}"]`);
  if (next) next.focus(); else e.target.blur();
});

$app.addEventListener('submit', (e) => { e.preventDefault(); if (handleSubmit(e.target)) { render(); document.getElementById('pname')?.focus(); } });

let qTimer;
$app.addEventListener('input', (e) => {
  if (e.target.id === 'ctext' && ui.editor) { ui.editor.text = e.target.value; saveUi(); return; }
  if (e.target.dataset.name != null) { handleNameInput(e.target); return; }
  if (e.target.dataset.he != null) { runInput(e.target); return; }
  if (e.target.id === 'tagq') { tagQuery = e.target.value; const r = document.getElementById('tres'); if (r) r.innerHTML = tagResults(e.target.dataset.mode, e.target.dataset.mode === 'lib' ? libSel() : playSel()); return; }
  if (e.target.id === 'dq') { const d = ui.data; d.q[d.seg] = e.target.value; saveUi(); const l = document.getElementById('dlist'); if (l) l.innerHTML = dataListHtml(); return; }
  if (e.target.id !== 'q') return;
  ui.query = e.target.value;
  clearTimeout(qTimer);
  qTimer = setTimeout(() => {
    saveUi(); refilter();
    // Update only the list and count so the search box keeps focus.
    const list = document.getElementById('list');
    const tmp = document.createElement('div'); tmp.innerHTML = libraryHtml();
    list.replaceWith(tmp.querySelector('#list')); wireIndex();
    const s = document.querySelector('.search');
    if (ui.query && !s.querySelector('.clr')) s.querySelector('.fbtn').insertAdjacentHTML('beforebegin', '<button class="clr" data-act="clear" aria-label="Clear">×</button>');
    if (!ui.query) s.querySelector('.clr')?.remove();
    watchSentinel();
  }, 120);
});

window.__taskmaster = { store, ui: () => ui, trace };

const playSel = () => (store.state.setup?.settings?.tags) || {};
function playTagToggle(g, add) {
  const st = store.state.setup; if (!st) return;
  const t = st.settings.tags ||= {};
  if (add) t[g] = 'in'; else if (t[g] === 'in') t[g] = 'out'; else delete t[g];
  store.put('setup', st); log('play-tag', `${g}:${t[g] || 'off'}`);
}
function afterCustomChange() { custom = prepareCustom(store.state.custom); for (const t of custom) if (store.currentEdit(t.id)) applyEdit(t, store.currentEdit(t.id)); tagIdx = null; refilter(); }
initRun({ withGameEdit, store, ui, saveUi, log, applyEdit, refilter: () => { tagIdx = null; refilter(); }, render: () => render(), findTask, openTask: (id, inGame) => { sheet = { kind: 'task', id, inGame: !!inGame }; }, closeSheet: () => { sheet = null; }, setToast: (text) => { toast = { text }; }, parseId: (x) => (/^c/.test(x) ? x : Number(x)), rosterHtml: () => rosterHtml(), rosterPlayers: () => rosterPlayers() });
initViews({ store, icon: ICON, get db() { return db; }, ui, saveUi, log, render: () => render(), customTasks: () => custom, findTask, afterCustomChange, closeSheet: () => { sheet = null; }, rowHtml: (t) => rowHtml(t), tagPicker: (sel) => tagPicker('play', sel) });

await store.load();
if (recolor(store.state) | orderSetupColors(store.state)) store.save();
custom = prepareCustom(store.state.custom);
for (const t of custom) if (store.currentEdit(t.id)) applyEdit(t, store.currentEdit(t.id));
try {
  const r = await fetch('data/tasks.json');
  db = prepare(await r.json());
  for (const id of Object.keys(store.state.edits || {})) { const t = findTask(/^c/.test(id) ? id : Number(id)); if (t) applyEdit(t, store.currentEdit(id)); }
} catch (err) { log('load-failed', String(err)); }
refilter();
render();

// No zooming: pinch is blocked here, double-tap by touch-action in the CSS.
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

// Pull a sheet down to close it (same as tapping behind it). Only starts when the sheet is
// scrolled to its top, so scrolling inside a long sheet still works.
let pull = null;
document.addEventListener('touchstart', (e) => {
  const sh = e.target.closest?.('.sheet');
  if (!sh || e.target.closest('input,textarea,select') || sh.scrollTop > 0) { pull = null; return; }
  pull = { sh, y0: e.touches[0].clientY, dy: 0 };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!pull) return;
  const dy = e.touches[0].clientY - pull.y0;
  if (dy <= 0 || pull.sh.scrollTop > 0) { if (pull.dy) { pull.sh.style.transform = ''; pull.dy = 0; } return; }
  e.preventDefault();
  pull.dy = dy; pull.sh.style.transform = `translateY(${dy}px)`;
}, { passive: false });
document.addEventListener('touchend', () => {
  if (!pull) return;
  const { sh, dy } = pull; pull = null;
  if (dy > 90) { const dim = sh.previousElementSibling?.classList.contains('dim') ? sh.previousElementSibling : document.querySelector('.dim'); if (dim) { dim.click(); return; } }
  sh.style.transform = '';
});
document.addEventListener('touchcancel', () => { if (pull) { pull.sh.style.transform = ''; pull = null; } });
