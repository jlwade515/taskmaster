import { createStore } from './store.js';

const store = createStore();
const $app = document.getElementById('app');
const TABS = [['library', 'Library'], ['play', 'Play'], ['data', 'Data']];
let tab = 'library';
let tasks = [];

async function loadTasks() {
  try { const r = await fetch('data/tasks.json'); if (r.ok) return (await r.json()).tasks || []; } catch {}
  return [];
}

function render() {
  const body = tasks.length ? '' : '<p class="empty">No tasks loaded yet.<br>They arrive with the first import from taskmaster.wiki.</p>';
  $app.innerHTML = `
    <header class="hd"><span class="t">Taskmaster</span></header>
    <main class="main">${body}</main>
    <nav class="tabs">${TABS.map(([k, l]) => `<button class="tab${k === tab ? ' on' : ''}" data-tab="${k}">${l.toUpperCase()}</button>`).join('')}</nav>`;
}

$app.addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; render(); } });
await store.load();
tasks = await loadTasks();
render();
