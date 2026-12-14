/**
 * IndexNow Multi-Subdomain Ping Script
 * Submits hub, media, similar-to, and vs URLs independently for all 8 cultural subdomains
 * to api.indexnow.org for rapid indexing across Bing, Yandex, and IndexNow partners.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const INDEXNOW_KEY = process.env.INDEXNOW_KEY || 'e8a4c9f1b2d740368a5c7e3f9b1d4027';
const CORPUS_PATH = path.resolve(process.cwd(), 'src/data/corpus.min.json');
const SUBDOMAINS = [
  'en.media.world360hub.com',
  'ar.media.world360hub.com',
  'es.media.world360hub.com',
  'fr.media.world360hub.com',
  'de.media.world360hub.com',
  'pt.media.world360hub.com',
  'hi.media.world360hub.com',
  'ja.media.world360hub.com',
];

async function main() {
  const items = JSON.parse(await fs.readFile(CORPUS_PATH, 'utf8'));
  const top = items.slice(0, 40);
  const isDry = process.argv.includes('--dry-run');

  for (const host of SUBDOMAINS) {
    const urlList = [
      `https://${host}/`,
      `https://${host}/movies`,
      `https://${host}/series`,
      `https://${host}/anime`,
      `https://${host}/games`,
      `https://${host}/books`,
      `https://${host}/deals`,
      `https://${host}/today`,
      `https://${host}/dna`,
      `https://${host}/trending`,
      ...top.flatMap((it) => [`https://${host}/media/${it.slug}`, `https://${host}/similar-to/${it.slug}`]),
    ];

    console.log(`Prepared ${urlList.length} IndexNow URLs for ${host}`);
    if (isDry) continue;

    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key: INDEXNOW_KEY,
        keyLocation: `https://${host}/${INDEXNOW_KEY}.txt`,
        urlList,
      }),
    });
    console.log(`${host} -> HTTP ${res.status}`);
  }
}

main().catch((err) => {
  console.warn('IndexNow notification warning:', err.message);
});
