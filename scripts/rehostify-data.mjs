// Re-run hostify over the built data (titles, task text, host setup notes) without a fresh import.
import { readFileSync, writeFileSync } from 'node:fs';
import { hostify } from './hostify.mjs';
const T = 'www/data/tasks.json', D = 'www/data/details.json';
const t = JSON.parse(readFileSync(T, 'utf8')); let n = 0;
const h = (s) => { const r = hostify(s); if (r !== s) n++; return r; };
for (const x of t.tasks) { x.title = h(x.title); for (const b of x.brief) b.text = b.text.map(h); }
writeFileSync(T, JSON.stringify(t));
const d = JSON.parse(readFileSync(D, 'utf8'));
// Show notes and how a task was presented describe what happened on the show, so they keep the names.
for (const v of Object.values(d)) { if (v.need) v.need = v.need.map(h); }
writeFileSync(D, JSON.stringify(d));
console.log('changed', n);
