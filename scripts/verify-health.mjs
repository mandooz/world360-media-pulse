/**
 * Automated Data Integrity, Schema & Poster Health Verifier
 * Checks all JSON entries in src/data/media/, verifies uniqueness, Story DNA balance,
 * and checks a rotating sample (or all with --all) of poster URLs.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const MEDIA_DIR = path.resolve(process.cwd(), 'src/data/media');
const CHECK_ALL = process.argv.includes('--all');
const VALID_TYPES = new Set(['movie', 'series', 'anime', 'game', 'book']);

async function checkImage(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'World360MediaPulse-HealthBot/1.0 (contact@world360hub.com)' },
    });
    clearTimeout(timer);
    if (res.ok) return res.status;
    // Some CDNs reject HEAD, fallback to Range GET
    const getRes = await fetch(url, {
      method: 'GET',
      headers: {
        Range: 'bytes=0-128',
        'User-Agent': 'World360MediaPulse-HealthBot/1.0 (contact@world360hub.com)',
      },
    });
    return getRes.status;
  } catch {
    return 0;
  }
}

async function main() {
  const files = (await fs.readdir(MEDIA_DIR)).filter((f) => f.endsWith('.json'));
  const seenSlugs = new Set();
  const counts = { movie: 0, series: 0, anime: 0, game: 0, book: 0 };
  const items = [];
  let errors = 0;

  for (const file of files) {
    const raw = await fs.readFile(path.join(MEDIA_DIR, file), 'utf8');
    const data = JSON.parse(raw);

    if (!data.slug || !data.title || !VALID_TYPES.has(data.type) || !data.posterUrl) {
      console.error(`Invalid media JSON: ${file}`);
      errors++;
      continue;
    }
    if (seenSlugs.has(data.slug)) {
      console.error(`Duplicate slug: ${data.slug} (${file})`);
      errors++;
    }
    seenSlugs.add(data.slug);
    counts[data.type]++;

    if (!Array.isArray(data.dnaTraits) || data.dnaTraits.length === 0) {
      console.error(`Missing dnaTraits: ${file}`);
      errors++;
    }
    if (!data.emotions || typeof data.emotions.suspense !== 'number') {
      console.error(`Invalid emotional radar: ${file}`);
      errors++;
    }
    if (!Array.isArray(data.providers) || data.providers.length === 0) {
      console.error(`Missing legal providers: ${file}`);
      errors++;
    }
    items.push(data);
  }

  console.log(
    `Loaded ${items.length} media entries:`,
    `Movies=${counts.movie}, Series=${counts.series}, Anime=${counts.anime}, Games=${counts.game}, Books=${counts.book}`
  );

  for (const type of Object.keys(counts)) {
    if (counts[type] === 0) {
      console.error(`Zero items for media type: ${type}`);
      errors++;
    }
  }

  const sample = CHECK_ALL ? items : items.slice(0, 10);
  let imgWarnings = 0;
  for (const item of sample) {
    const status = await checkImage(item.posterUrl);
    if (status >= 400 || status === 0) {
      console.warn(`Poster warning (${status}): ${item.slug} -> ${item.posterUrl}`);
      imgWarnings++;
    }
  }

  if (errors > 0) {
    console.error(`Health check failed with ${errors} error(s).`);
    process.exit(1);
  }
  console.log(`Health check passed! Checked ${sample.length} posters (${imgWarnings} warnings).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
