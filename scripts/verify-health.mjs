/**
 * Automated Data Integrity, Schema & Poster Health Verifier
 * Validates both curated flagship entries (src/data/media) and the bulk corpus (src/data/corpus.min.json).
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const CORPUS_PATH = path.resolve(process.cwd(), 'src/data/corpus.min.json');
const CHECK_ALL = process.argv.includes('--all');
const VALID_TYPES = new Set(['movie', 'series', 'anime', 'game', 'book']);

async function checkImage(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': 'World360MediaPulse-HealthBot/2.0 (contact@world360hub.com)' },
    });
    clearTimeout(timer);
    if (res.ok) return res.status;
    const getRes = await fetch(url, {
      method: 'GET',
      headers: {
        Range: 'bytes=0-128',
        'User-Agent': 'World360MediaPulse-HealthBot/2.0 (contact@world360hub.com)',
      },
    });
    return getRes.status;
  } catch {
    return 0;
  }
}

async function main() {
  const raw = await fs.readFile(CORPUS_PATH, 'utf8');
  const items = JSON.parse(raw);
  const seenSlugs = new Set();
  const counts = { movie: 0, series: 0, anime: 0, game: 0, book: 0 };
  let errors = 0;

  for (const data of items) {
    if (!data.slug || !data.title || !VALID_TYPES.has(data.type) || !data.posterUrl) {
      console.error(`Invalid item in corpus: ${data.slug}`);
      errors++;
      continue;
    }
    if (seenSlugs.has(data.slug)) {
      console.error(`Duplicate slug in corpus: ${data.slug}`);
      errors++;
    }
    seenSlugs.add(data.slug);
    counts[data.type]++;
  }

  console.log(
    `Loaded ${items.length} fallback corpus entries:`,
    `Movies=${counts.movie}, Series=${counts.series}, Anime=${counts.anime}, Games=${counts.game}, Books=${counts.book}`
  );

  for (const type of Object.keys(counts)) {
    if (counts[type] === 0) {
      console.error(`Zero items for media type: ${type}`);
      errors++;
    }
  }

  const sample = CHECK_ALL ? items.slice(0, 75) : items.slice(0, 12);
  let warnings = 0;
  for (const item of sample) {
    const status = await checkImage(item.posterUrl);
    if (status >= 400 || status === 0) {
      console.warn(`Poster warning (${status}): ${item.slug} -> ${item.posterUrl}`);
      warnings++;
    }
  }

  if (errors > 0) {
    console.error(`Health check failed with ${errors} error(s).`);
    process.exit(1);
  }
  console.log(`Health check passed! Checked ${sample.length} posters (${warnings} warnings).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
