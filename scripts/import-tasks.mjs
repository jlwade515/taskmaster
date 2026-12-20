// Pulls every task from taskmaster.wiki (MediaWiki API) into www/data/tasks.json.
// Content: taskmaster.wiki, CC BY-NC-SA 4.0. Non-commercial, attributed, private use.
// Run in GitHub Actions (the build workspace can't reach the wiki).
//   node scripts/import-tasks.mjs            full import
//   node scripts/import-tasks.mjs --sample   print raw wikitext + categories of 3 pages
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://taskmaster.wiki/api.php';
const UA = 'TaskmasterFamilyApp/1.0 (private, non-commercial; github.com/jlwade515)';
const SAMPLE = process.argv.includes('--sample');
const CATEGORY = process.env.TASK_CATEGORY || 'Category:Tasks';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(params) {
  const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  for (let i = 0; i < 5; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const body = await res.text();
    if (res.ok) { try { return JSON.parse(body); } catch { console.error(`Not JSON (${res.status}): ${body.slice(0, 300)}`); } }
    else console.error(`HTTP ${res.status} ${res.statusText}: ${body.slice(0, 300).replace(/\s+/g, ' ')}`);
    await sleep(2000 * (i + 1));
  }
  throw new Error(`API failed: ${url}`);
}

// Every page in the category, with wikitext and categories, following continuation.
async function* pages(limit) {
  let cont = {};
  let n = 0;
  do {
    const data = await api({
      action: 'query', generator: 'categorymembers', gcmtitle: CATEGORY, gcmnamespace: '0',
      gcmlimit: String(Math.min(limit, 50)), prop: 'revisions|categories', rvprop: 'content',
      rvslots: 'main', cllimit: 'max', ...cont,
    });
    for (const p of data.query?.pages || []) { yield p; if (++n >= limit) return; }
    cont = data.continue || null;
    await sleep(300);
  } while (cont);
}

if (SAMPLE) {
  for await (const p of pages(3)) {
    console.log(`===== ${p.title} =====`);
    console.log(p.revisions?.[0]?.slots?.main?.content);
    console.log('CATEGORIES:', (p.categories || []).map((c) => c.title).join(' | '));
  }
  const info = await api({ action: 'query', prop: 'categoryinfo', titles: CATEGORY });
  console.log('CATEGORYINFO:', JSON.stringify(info.query.pages[0].categoryinfo));
  process.exit(0);
}

console.error('Full import parser is added after the sample run.');
process.exit(1);
