// Idempotently adds Home Screen / PWA tags to www/index.html <head> when missing.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'www', 'index.html');
let html = await readFile(file, 'utf8');
const tags = [
  [/<link[^>]+rel=["']?apple-touch-icon["']?/i, '<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon.png">'],
  [/<meta[^>]+name=["']?theme-color["']?/i, '<meta name="theme-color" content="#EADCBE">'],
  [/<meta[^>]+name=["']?apple-mobile-web-app-capable["']?/i, '<meta name="apple-mobile-web-app-capable" content="yes">'],
  [/<meta[^>]+name=["']?apple-mobile-web-app-status-bar-style["']?/i, '<meta name="apple-mobile-web-app-status-bar-style" content="default">'],
  [/<meta[^>]+name=["']?apple-mobile-web-app-title["']?/i, '<meta name="apple-mobile-web-app-title" content="Taskmaster">'],
];
const missing = tags.filter(([re]) => !re.test(html)).map(([, t]) => t);
if (!missing.length) { console.log('inject-head: nothing to do'); process.exit(0); }
html = html.replace(/<\/head>/i, missing.map((t) => `  ${t}`).join('\n') + '\n</head>');
await writeFile(file, html);
console.log(`inject-head: added ${missing.length} tag(s)`);
