/**
 * Daily D1 Drip Uploader
 * Pushes N SQL chunks (default 4 chunks = 10,000 rows/day) from data-lake/chunk-*.sql
 * into Cloudflare D1 safely within the 100k/day free write quota and Google's healthy crawl rate,
 * then pings IndexNow across all 8 subdomains.
 *
 * Usage:
 *   node scripts/drip-upload-d1.mjs --chunks=4
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const LAKE_DIR = path.resolve(process.cwd(), 'data-lake');
const TRACKER_PATH = path.join(LAKE_DIR, 'uploaded.json');
const chunksArg = process.argv.find((a) => a.startsWith('--chunks='));
const MAX_CHUNKS = Math.max(1, Number(chunksArg?.split('=')[1] || 4));
const NPX_CMD = process.platform === 'win32' ? 'npx.cmd' : 'npx';

let uploaded = [];
try {
  uploaded = JSON.parse(await fs.readFile(TRACKER_PATH, 'utf8'));
} catch {
  uploaded = [];
}
const doneSet = new Set(uploaded);

const entries = (await fs.readdir(LAKE_DIR))
  .filter((f) => /^chunk-\d+\.sql$/.test(f) && !doneSet.has(f))
  .sort();

if (entries.length === 0) {
  console.log('No pending chunk-*.sql files in data-lake/. Run mega-harvest-local.mjs first.');
  process.exit(0);
}

const batch = entries.slice(0, MAX_CHUNKS);
console.log(`Uploading ${batch.length} chunk(s) to world360-media-db:`, batch.join(', '));

for (const file of batch) {
  const fullPath = path.join(LAKE_DIR, file);
  console.log(`-> Executing ${file}...`);
  execFileSync(NPX_CMD, ['wrangler', 'd1', 'execute', 'world360-media-db', '--remote', '--yes', `--file=${fullPath}`], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  doneSet.add(file);
  await fs.writeFile(TRACKER_PATH, JSON.stringify([...doneSet].sort(), null, 2), 'utf8');
}

console.log('Pinging IndexNow across all 8 subdomains...');
execFileSync(process.execPath, [path.resolve(process.cwd(), 'scripts/notify-indexnow.mjs')], {
  stdio: 'inherit',
});
