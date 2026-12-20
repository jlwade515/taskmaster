import { createStore } from './store.js';
import { prepare, prepareCustom, filterTasks, chipsFor, fmtDate, esc, FLAGS, label } from './lib.js';
import { initViews, playHtml, playTitle, playersSheet, infoSheet, confirmHtml, editorHtml, dataHtml, handle, handleSubmit } from './views.js';

const store = createStore();
const $app = document.getElementById('app');
const UIKEY = 'taskmaster.ui';
const PAGE = 60;

// ---------- debug trace (Copy debug info) ----------
const trace = [];
const log = (a, d) => { trace.push([new Date().toISOString().slice(11, 19), a, d ?? '']); if (trace.length > 200) trace.shift(); };

// ---------- ui state (survives reload) ----------
let ui = { tab: 'library', filter: 'all', query: '', theme: 'auto' };
try { ui = { ...ui, ...JSON.parse(localStorage.getItem(UIKEY) || '{}') }; } catch {}
// Dialogs and sheets never reopen by themselves after a reload.
for (const k of ['confirm', 'sheetV']) delete ui[k];
const saveUi = () => { try { localStorage.setItem(UIKEY, JSON.stringify(ui)); } catch {} };

let db = { tasks: [], shows: [], source: null };
let custom = [];
const libTasks = () => [...custom, ...db.tasks];
let shown = [];
let limit = PAGE;
let sheet = null; // { kind:'task', id } | { kind:'more' } | { kind:'menu' }
let toast = null; // { text, undo }

const ICON = {
  mark: '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="10" y="1" width="6" height="3" fill="currentColor"/><circle cx="13" cy="15" r="10" fill="currentColor"/><circle cx="13" cy="15" r="7" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="12" y="9" width="2" height="7" fill="var(--bg)"/><rect x="12" y="14" width="5" height="2" fill="var(--accent)"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3L6 10l7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/></svg>',
  menu: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="4" width="16" height="2.2" fill="currentColor"/><rect x="2" y="9" width="16" height="2.2" fill="currentColor"/><rect x="2" y="14" width="16" height="2.2" fill="currentColor"/></svg>',
  search: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="11.5" y="11" width="2.4" height="6" transform="rotate(-45 12.7 14)" fill="currentColor"/></svg>',
  library: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="3" width="16" height="3" fill="currentColor"/><rect x="3" y="9.5" width="16" height="3" fill="currentColor"/><rect x="3" y="16" width="16" height="3" fill="currentColor"/></svg>',
  play: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M6 3l13 8-13 8z" fill="currentColor"/></svg>',
  data: '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="12" width="4" height="7" fill="currentColor"/><rect x="9" y="7" width="4" height="12" fill="currentColor"/><rect x="15" y="3" width="4" height="16" fill="currentColor"/></svg>',
};

const SEG = [['all', 'ALL'], ['fav', '★'], ['prize', 'PRIZE'], ['live', 'LIVE']];
const MORE_FORMATS = ['filmed', 'homework'];
const segLabel = () => (SEG.some(([k]) => k === ui.filter) ? 'MORE ▾'
  : `${ui.filter === 'hidden' ? 'HIDDEN' : ui.filter.startsWith('show:') ? (db.shows.find((s) => `show:${s.id}` === ui.filter)?.code || 'SHOW') : label(ui.filter)} ▾`);

function refilter() { shown = filterTasks(libTasks(), ui, store); limit = PAGE; }
const findTask = (id) => (typeof id === 'string' ? custom.find((t) => t.id === id) : db.tasks.find((t) => t.id === id));

function rowHtml(t) {
  const played = store.timesPlayed(t.id);
  const hiddenView = ui.filter === 'hidden';
  const chips = [
    played ? `<span class="chip used">PLAYED ${played}×</span>` : '',
    t.where ? `<span class="chip show">${esc(t.where)}</span>` : '',
    ...chipsFor(t).map((c) => `<span class="chip">${esc(c)}</span>`),
  ].join('');
  const right = hiddenView
    ? `<button class="restore" data-act="unhide" data-id="${t.id}">SHOW</button>`
    : `<button class="star${store.isFav(t.id) ? ' on' : ''}" data-act="fav" data-id="${t.id}" aria-label="Favorite">${store.isFav(t.id) ? '★' : '☆'}</button>`;
  return `<div class="row${played ? ' played' : ''}" data-open="${t.id}"><div class="b"><div class="q">${esc(t.first)}</div><div class="m">${chips}</div></div>${right}</div>`;
}

function libraryHtml() {
  const n = shown.length;
  const noun = `${ui.filter === 'hidden' ? 'hidden ' : ''}task${n === 1 ? '' : 's'}`;
  return `
    <div class="search">${ICON.search}<input id="q" type="search" inputmode="search" autocomplete="off" placeholder="Search ${ui.filter === 'hidden' ? `${Object.keys(store.state.hidden).length} hidden` : libTasks().length.toLocaleString()} task${ui.filter === 'hidden' && Object.keys(store.state.hidden).length === 1 ? '' : 's'}" value="${esc(ui.query)}">${ui.query ? '<button class="clr" data-act="clear" aria-label="Clear">×</button>' : ''}</div>
    <div class="seg">${SEG.map(([k, l]) => `<button class="${ui.filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}<button class="${SEG.some(([k]) => k === ui.filter) ? '' : 'on'}" data-act="more">${esc(segLabel())}</button></div>
    <div class="count cap">${n.toLocaleString()} ${noun}</div>
    <div class="list" id="list">${shown.slice(0, limit).map(rowHtml).join('')}${n > limit ? '<div class="more-row" id="sentinel">Loading more…</div>' : n === 0 ? `<div class="more-row">${ui.filter === 'hidden' ? 'Nothing hidden.' : ui.filter === 'fav' ? 'No favorites yet. Tap ☆ on a task.' : 'No tasks match.'}</div>` : ''}</div>`;
}

function taskSheet(t) {
  const played = store.timesPlayed(t.id);
  const fav = store.isFav(t.id); const hid = store.isHidden(t.id);
  const types = [t.format, ...t.flags].filter(Boolean).map(label);
  if (t.home) types.push('HOME-FRIENDLY');
  const brief = t.brief.length
    ? t.brief.map((b) => `${b.note ? `<div class="cap note">${esc(b.note)}</div>` : ''}<div class="brief">${b.text.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>`).join('')
    : `<div class="brief">${esc(t.title)}</div><div class="cap note">Exact wording not revealed on the show</div>`;
  return `<div class="dim" data-act="close"></div><div class="sheet" role="dialog" aria-label="Task"><div class="grab"></div>
    <div class="m"><span class="chip show">${esc(t.where || t.showName)}</span>${types.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
    ${brief}
    <div class="facts"><div><div class="cap">Aired</div><div class="v">${t.custom ? 'Yours' : esc(fmtDate(t.aired))}</div></div><div><div class="cap">Show</div><div class="v">${esc(t.showName)}</div></div><div><div class="cap">Played</div><div class="v">${played ? `${played}×` : 'Never'}</div></div></div>
    ${t.tags.length ? `<div class="tags">${esc(t.tags.join(' · ').replace(/-/g, ' '))}</div>` : ''}
    <div class="two">${hid ? '' : `<button class="${fav ? 'btn-line' : 'btn-fill'}" data-act="fav" data-id="${t.id}">${fav ? '★ FAVORITED' : '★ FAVORITE'}</button>`}<button class="btn-line" data-act="${hid ? 'unhide' : 'hide'}" data-id="${t.id}">${hid ? 'SHOW AGAIN' : 'HIDE'}</button></div>
    ${t.custom ? `<div class="two" style="margin-top:8px"><button class="btn-red" data-v="deleteCustom" data-id="${t.id}">DELETE MY TASK</button></div>` : '<div class="credit">From <b>taskmaster.wiki</b> · TaskMaster.Info · CC BY-NC-SA</div>'}</div>`;
}

function moreSheet() {
  const hiddenN = Object.keys(store.state.hidden).length;
  const opt = (k, l) => `<button class="${ui.filter === k ? 'on' : ''}" data-filter="${k}">${esc(l)}</button>`;
  return `<div class="dim" data-act="close"></div><div class="sheet"><div class="grab"></div>
    <div class="sec cap">Format</div><div class="opts">${MORE_FORMATS.map((k) => opt(k, label(k))).join('')}${opt('home', 'HOME-FRIENDLY')}</div>
    <div class="sec cap">Type</div><div class="opts">${FLAGS.map((k) => opt(k, label(k))).join('')}</div>
    <div class="sec cap">Show</div><div class="opts">${db.shows.map((s) => opt(`show:${s.id}`, s.code)).join('')}</div>
    <div class="sec cap">Yours</div><div class="opts">${opt('mine', `MINE (${custom.length})`)}${opt('hidden', `HIDDEN (${hiddenN})`)}</div></div>`;
}

function menuSheet() {
  return `<div class="dim" data-act="close"></div><div class="sheet"><div class="grab"></div>
    <div class="mrow">Theme<span class="tri">${['auto', 'light', 'dark'].map((k) => `<span class="${ui.theme === k ? 'on' : ''}" data-theme-set="${k}">${k.toUpperCase()}</span>`).join('')}</span></div>
    <button class="mrow" data-act="debug">Copy debug info</button>
    ${store.state.current ? '<button class="mrow" data-v="endGame" style="color:var(--red)">End game</button>' : ''}
    <div class="credit" style="text-align:left;line-height:1.5">Tasks: TaskMaster.Info by Karl Craven, now on <b>taskmaster.wiki</b>, CC BY-NC-SA 4.0. Snapshot ${esc(db.source?.snapshot || '')}. Free and private; not affiliated with Avalon.</div></div>`;
}


// Theme: Auto follows the iPhone's light/dark setting.
const sysDark = matchMedia('(prefers-color-scheme: dark)');
let lastTheme;
const applyTheme = () => {
  const t = ui.theme === 'auto' ? (sysDark.matches ? 'dark' : 'light') : ui.theme;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#1C1511' : '#EADCBE');
  if (t === lastTheme) return;
  lastTheme = t;
  // iOS status bar text: light on dark theme, dark on light theme.
  try { globalThis.Capacitor?.Plugins?.StatusBar?.setStyle({ style: t === 'dark' ? 'DARK' : 'LIGHT' }); } catch {}
};
sysDark.addEventListener?.('change', applyTheme);

function render() {
  saveUi();
  applyTheme();
  const main = ui.editor ? editorHtml() : ui.tab === 'library' ? libraryHtml() : ui.tab === 'play' ? playHtml() : dataHtml();
  const inGame = ui.tab === 'play' && store.state.current && !ui.playView;
  const back = ui.editor ? 'cancelEditor' : inGame ? 'toSetup' : ui.tab === 'play' && ui.playView === 'preview' ? 'toSetupPick' : null;
  const title = ui.editor ? 'New task' : ui.tab === 'library' ? 'Taskmaster' : ui.tab === 'play' ? playTitle() : 'Data';
  const t = sheet?.kind === 'task' ? findTask(sheet.id) : null;
  $app.innerHTML = `
    <header class="hd">${back ? `<button class="ic" style="margin:0 0 0 -12px" data-act="${back}" aria-label="Back">${ICON.back}</button>` : ICON.mark}<span class="t">${esc(title)}</span>${ui.tab === 'library' && !ui.editor ? '<button class="ic plus" data-act="newTask" aria-label="New task">+</button>' : ''}<button class="ic" data-act="menu" aria-label="Menu">${ICON.menu}</button></header>
    <main class="main">${main}</main>
    <nav class="tabs">${[['library', 'LIBRARY'], ['play', 'PLAY'], ['data', 'DATA']].map(([k, l]) => `<button class="tab${k === ui.tab ? ' on' : ''}" data-tab="${k}">${ICON[k]}${l}</button>`).join('')}</nav>
    ${t ? taskSheet(t) : sheet?.kind === 'more' ? moreSheet() : sheet?.kind === 'menu' ? menuSheet() : ''}
    ${ui.sheetV === 'players' ? playersSheet() : ''}${infoSheet()}${confirmHtml()}
    ${toast ? `<div class="toast"><span>${esc(toast.text)}</span><button data-act="undo">UNDO</button></div>` : ''}`;
  watchSentinel();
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
    const from = limit; limit += PAGE;
    s.insertAdjacentHTML('beforebegin', shown.slice(from, limit).map(rowHtml).join(''));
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
  const vEl = e.target.closest('[data-v]');
  if (vEl && !e.target.closest('[data-act],[data-tab],[data-filter],[data-open]')?.contains(vEl)) {
    if (vEl.tagName === 'FORM') return;
    if (toast) toast = null;
    const handled = handle(vEl, e);
    if (!handled) render();
    return;
  }
  const th = e.target.closest('[data-theme-set]');
  if (th) { ui.theme = th.dataset.themeSet; saveUi(); log('theme', ui.theme); return render(); }
  const el = e.target.closest('[data-act],[data-tab],[data-filter],[data-open]');
  if (!el) return;
  const id = /^c/.test(el.dataset.id || '') ? el.dataset.id : Number(el.dataset.id);
  if (toast && el.dataset.act !== 'undo') toast = null;
  if (el.dataset.tab) { ui.tab = el.dataset.tab; sheet = null; saveUi(); log('tab', ui.tab); return render(); }
  if (el.dataset.filter) { ui.filter = el.dataset.filter; sheet = null; saveUi(); refilter(); log('filter', ui.filter); render(); document.getElementById('list')?.scrollTo(0, 0); return; }
  switch (el.dataset.act) {
    case 'fav': {
      const on = store.toggleFav(id); log('fav', `${id}:${on}`);
      if (ui.filter === 'fav') { refilter(); return render(); }
      if (sheet) return render();
      return updateRow(id);
    }
    case 'hide': store.toggleHidden(id); log('hide', id); toast = { text: 'Hidden. Find it under More ▾ Hidden.', undo: id }; sheet = null; refilter(); return render();
    case 'unhide': store.toggleHidden(id); log('unhide', id); sheet = null; refilter(); return render();
    case 'undo': if (toast?.undo) { store.toggleHidden(toast.undo); log('undo-hide', toast.undo); } toast = null; refilter(); return render();
    case 'more': sheet = { kind: 'more' }; return render();
    case 'newTask': ui.editor = { text: '', types: [], home: true }; return render();
    case 'cancelEditor': ui.editor = null; return render();
    case 'toSetup': ui.playView = 'setup'; return render();
    case 'toSetupPick': ui.playView = null; ui.preview = null; return render();
    case 'menu': sheet = { kind: 'menu' }; return render();
    case 'close': sheet = null; return render();
    case 'clear': ui.query = ''; saveUi(); refilter(); render(); return document.getElementById('q')?.focus();
    case 'debug': {
      const info = JSON.stringify({ app: 'taskmaster', ui, counts: { tasks: db.tasks.length, fav: Object.keys(store.state.fav).length, hidden: Object.keys(store.state.hidden).length }, snapshot: db.source?.snapshot, ua: navigator.userAgent, trace }, null, 1);
      try { await navigator.clipboard.writeText(info); el.textContent = 'Copied'; } catch { el.textContent = 'Copy failed'; }
      return;
    }
    default:
      if (el.dataset.open) { sheet = { kind: 'task', id: /^c/.test(el.dataset.open) ? el.dataset.open : Number(el.dataset.open) }; log('open', el.dataset.open); render(); }
  }
});

$app.addEventListener('submit', (e) => { e.preventDefault(); if (handleSubmit(e.target)) { render(); document.getElementById('pname')?.focus(); } });

let qTimer;
$app.addEventListener('input', (e) => {
  if (e.target.id === 'ctext' && ui.editor) { ui.editor.text = e.target.value; saveUi(); return; }
  if (e.target.id !== 'q') return;
  ui.query = e.target.value;
  clearTimeout(qTimer);
  qTimer = setTimeout(() => {
    saveUi(); refilter();
    // Update only the list and count so the search box keeps focus.
    const list = document.getElementById('list');
    const tmp = document.createElement('div'); tmp.innerHTML = libraryHtml();
    document.querySelector('.count').replaceWith(tmp.querySelector('.count'));
    list.replaceWith(tmp.querySelector('#list'));
    const s = document.querySelector('.search');
    if (ui.query && !s.querySelector('.clr')) s.insertAdjacentHTML('beforeend', '<button class="clr" data-act="clear" aria-label="Clear">×</button>');
    if (!ui.query) s.querySelector('.clr')?.remove();
    watchSentinel();
  }, 120);
});

window.__taskmaster = { store, ui: () => ui, trace };

function afterCustomChange() { custom = prepareCustom(store.state.custom); refilter(); }
initViews({ store, get db() { return db; }, ui, saveUi, log, render: () => render(), customTasks: () => custom, findTask, afterCustomChange, closeSheet: () => { sheet = null; } });

await store.load();
custom = prepareCustom(store.state.custom);
try {
  const r = await fetch('data/tasks.json');
  db = prepare(await r.json());
} catch (err) { log('load-failed', String(err)); }
refilter();
render();
