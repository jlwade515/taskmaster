// Renders the app icons from the master artwork at resources/icon.svg (Taskmaster stopwatch mark).
// Outputs (all square, fully opaque, no alpha channel; iOS applies its own corner mask):
//   resources/ios/icon-1024.png      1024x1024  App Store / Xcode AppIcon set
//   www/icons/icon-512.png            512x512   web manifest (purpose "any")
//   www/icons/icon-192.png            192x192   web manifest (purpose "any")
//   www/icons/apple-touch-icon.png    180x180   iOS Home Screen (Safari)
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(root, 'resources', 'icon.svg'); // Your Time Starts Now stopwatch (F3a)
const BG = '#E9EBEE'; // light gray; used to flatten any transparency

const svg = await readFile(SOURCE);
const master = await sharp(svg, { density: 72 }).resize(1024, 1024).flatten({ background: BG }).removeAlpha().png().toBuffer();
const outputs = [
  ['resources/ios/icon-1024.png', 1024],
  ['www/icons/icon-512.png', 512],
  ['www/icons/icon-192.png', 192],
  ['www/icons/apple-touch-icon.png', 180],
];
for (const [rel, size] of outputs) {
  const out = path.join(root, rel);
  await mkdir(path.dirname(out), { recursive: true });
  await sharp(master).resize(size, size, { kernel: 'lanczos3' }).removeAlpha().png().toFile(out);
  const meta = await sharp(out).metadata();
  if (meta.width !== size || meta.height !== size || meta.hasAlpha) throw new Error(`make-icons: ${rel} is ${meta.width}x${meta.height}, alpha=${meta.hasAlpha}`);
  console.log(`icon: ${rel} (${size}x${size}, opaque)`);
}
