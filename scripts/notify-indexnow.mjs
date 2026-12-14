/**
 * IndexNow Ping Script
 * Submits homepage, category hubs, and newly updated media URLs across all 8 languages
 * to api.indexnow.org for instant Bing / Yandex / search engine indexing.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const SITE_HOST = process.env.SITE_HOST || 'media.world360hub.com';
const SITE_URL = `https://${SITE_HOST}`;
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || 'e8a4c9f1b2d740368a5c7e3f9b1d4027';
const KEY_LOCATION = `${SITE_URL}/${INDEXNOW_KEY}.txt`;
const MEDIA_DIR = path.resolve(process.cwd(), 'src/data/media');
const LANGS = ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'];

async function main() {
  const files = (await fs.readdir(MEDIA_DIR)).filter((f) => f.endsWith('.json'));
  const items = [];
  for (const f of files) {
    const data = JSON.parse(await fs.readFile(path.join(MEDIA_DIR, f), 'utf8'));
    items.push(data);
  }

  // Sort most recently updated first and take top 25 items x 8 languages + hubs (well under 10,000 limit)
  items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const recent = items.slice(0, 25);

  const urlList = [SITE_URL];
  for (const lang of LANGS) {
    urlList.push(
      `${SITE_URL}/${lang}`,
      `${SITE_URL}/${lang}/movies`,
      `${SITE_URL}/${lang}/series`,
      `${SITE_URL}/${lang}/anime`,
      `${SITE_URL}/${lang}/games`,
      `${SITE_URL}/${lang}/books`,
      `${SITE_URL}/${lang}/dna`,
      `${SITE_URL}/${lang}/trending`
    );
    for (const item of recent) {
      urlList.push(`${SITE_URL}/${lang}/media/${item.slug}`);
    }
  }

  const payload = {
    host: SITE_HOST,
    key: INDEXNOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };

  console.log(`Prepared ${urlList.length} URLs for IndexNow (${SITE_HOST}).`);
  if (process.argv.includes('--dry-run')) {
    console.log('Dry-run mode enabled; skipping network POST.');
    return;
  }

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });
  console.log(`IndexNow response: HTTP ${res.status} ${res.statusText}`);
  if (!res.ok && res.status !== 202) {
    const text = await res.text();
    console.warn('IndexNow body:', text);
  }
}

main().catch((err) => {
  console.warn('IndexNow notification warning:', err.message);
});
