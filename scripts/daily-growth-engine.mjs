/**
 * World360 Media Pulse — Autonomous Daily Growth & D1 Drip Engine
 * 1. Inspects data-lake/state.json, chunk-*.sql, and uploaded.json.
 * 2. Keeps the local reservoir stocked up to 150,000+ unique items (runs mega-harvest-local.mjs when pending chunks < 6).
 * 3. Drip-uploads 4 chunks (10,000 rows/day) to Cloudflare D1 safely and triggers IndexNow across all 8 subdomains.
 * 4. Appends a dated run entry to data-lake/growth-log.txt and outputs a JSON summary.
 *
 * Usage:
 *   node scripts/daily-growth-engine.mjs
 *   node scripts/daily-growth-engine.mjs --dry-run
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const LAKE_DIR = path.resolve(process.cwd(), 'data-lake');
const STATE_PATH = path.join(LAKE_DIR, 'state.json');
const UPLOADED_PATH = path.join(LAKE_DIR, 'uploaded.json');
const GROWTH_LOG_PATH = path.join(LAKE_DIR, 'growth-log.txt');
const HARVEST_SCRIPT = path.resolve(process.cwd(), 'scripts/mega-harvest-local.mjs');
const DRIP_SCRIPT = path.resolve(process.cwd(), 'scripts/drip-upload-d1.mjs');
const MAX_RESERVOIR = 150000;
const CHUNKS_PER_DAY = 4;
const IS_DRY_RUN = process.argv.includes('--dry-run');

async function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

async function listChunks() {
  try {
    return (await fs.readdir(LAKE_DIR)).filter((f) => /^chunk-\d+\.sql$/.test(f)).sort();
  } catch {
    return [];
  }
}

async function main() {
  await fs.mkdir(LAKE_DIR, { recursive: true });
  let state = await readJsonSafe(STATE_PATH, { totalHarvested: 0 });
  let uploaded = await readJsonSafe(UPLOADED_PATH, []);
  let uploadedSet = new Set(uploaded);
  let chunks = await listChunks();
  let pending = chunks.filter((c) => !uploadedSet.has(c));

  const summary = {
    startedAt: new Date().toISOString(),
    dryRun: IS_DRY_RUN,
    refilled: false,
    pendingBefore: pending.length,
    totalHarvestedBefore: Number(state.totalHarvested || 0),
    chunksUploadedBefore: uploaded.length,
    dripStatus: 'skipped',
    chunksUploadedAfter: uploaded.length,
    pendingAfter: pending.length,
    totalHarvestedAfter: Number(state.totalHarvested || 0),
    note: '',
  };

  // Step 1: Refill local reservoir if pending chunks < 6 and cumulative reservoir < 150,000
  if (pending.length < 6 && summary.totalHarvestedBefore < MAX_RESERVOIR) {
    if (IS_DRY_RUN) {
      summary.note += 'Would run mega-harvest-local.mjs --target=15000 (skipped in dry-run). ';
    } else {
      console.log('Pending chunks < 6; refilling data-lake via mega-harvest-local.mjs --target=15000...');
      execFileSync(process.execPath, [HARVEST_SCRIPT, '--target=15000'], {
        stdio: 'inherit',
        env: process.env,
      });
      summary.refilled = true;
      state = await readJsonSafe(STATE_PATH, state);
      chunks = await listChunks();
      pending = chunks.filter((c) => !uploadedSet.has(c));
    }
  }

  // Step 2: Drip-upload up to 4 chunks (10,000 rows/day) to D1 + ping IndexNow
  if (pending.length === 0) {
    summary.dripStatus = 'no_pending_chunks';
  } else if (IS_DRY_RUN) {
    summary.dripStatus = 'dry_run';
    summary.note += `Would drip-upload ${Math.min(CHUNKS_PER_DAY, pending.length)} chunk(s): ${pending.slice(0, CHUNKS_PER_DAY).join(', ')}.`;
  } else {
    const run = spawnSync(process.execPath, [DRIP_SCRIPT, `--chunks=${CHUNKS_PER_DAY}`], {
      env: process.env,
      encoding: 'utf8',
    });
    if (run.stdout) process.stdout.write(run.stdout);
    if (run.stderr) process.stderr.write(run.stderr);
    if (run.status === 0) {
      summary.dripStatus = 'success';
    } else {
      const combined = `${run.stderr || ''}\n${run.stdout || ''}`;
      if (/7500|daily.*limit|quota/i.test(combined)) {
        summary.dripStatus = 'd1_quota_pause';
        summary.note += 'D1 daily quota reached; will resume cleanly after midnight UTC. ';
      } else {
        summary.dripStatus = 'error';
        summary.note += (combined.trim() || `exit ${run.status}`).slice(0, 220);
      }
    }
  }

  uploaded = await readJsonSafe(UPLOADED_PATH, uploaded);
  uploadedSet = new Set(uploaded);
  chunks = await listChunks();
  pending = chunks.filter((c) => !uploadedSet.has(c));
  state = await readJsonSafe(STATE_PATH, state);

  summary.chunksUploadedAfter = uploaded.length;
  summary.pendingAfter = pending.length;
  summary.totalHarvestedAfter = Number(state.totalHarvested || 0);

  const logLine = `[${summary.startedAt}] dryRun=${summary.dryRun} refilled=${summary.refilled} drip=${summary.dripStatus} uploaded=${summary.chunksUploadedAfter}/${chunks.length} totalHarvested=${summary.totalHarvestedAfter} ${summary.note}\n`;
  await fs.appendFile(GROWTH_LOG_PATH, logLine, 'utf8');
  console.log('\nGROWTH_ENGINE_SUMMARY:', JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error('Daily Growth Engine failed:', err);
  process.exit(1);
});
