/**
 * Bulk Legal Cross-Media Encyclopedia Harvester
 * Harvests thousands of verified entries from 100% legal public APIs:
 * - Curated Flagship Catalog (src/data/media/*.json)
 * - FreeToGame API (400+ Free PC/Browser Games)
 * - CheapShark API (Steam Top Metacritic & Live Deals)
 * - AniList GraphQL API (300+ Top & Trending Anime)
 * - TVMaze API (400+ Acclaimed TV Series)
 * - Open Library API (Culturally Native Books across all 8 Languages)
 * - TMDB API v3 (automatic when TMDB_API_KEY env var is provided)
 *
 * Outputs:
 * 1. db/seed.sql (Full D1 SQLite seed for Cloudflare D1)
 * 2. src/data/corpus.min.json (Compact fallback corpus < 1.8 MB for zero-config edge fallback)
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const CURATED_DIR = path.join(ROOT, 'src/data/media');
const DB_SEED_PATH = path.join(ROOT, 'db/seed.sql');
const CORPUS_MIN_PATH = path.join(ROOT, 'src/data/corpus.min.json');
const TMDB_API_KEY = process.env.TMDB_API_KEY || '';
const UA = 'World360MediaPulse/2.0 (https://media.world360hub.com; contact@world360hub.com)';
const NOW_ISO = new Date().toISOString();

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        ...(options.headers || {}),
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function inferProfile(genres = [], type = 'movie', score = 80, isAdult = false) {
  const gText = genres.join(' ').toLowerCase();
  const dna = new Set();
  if (/sci-fi|science fiction|space|cyber|mecha/.test(gText)) dna.add('cosmic-awe');
  if (/cyber|noir|tech|dystop/.test(gText)) dna.add('cyberpunk-noir');
  if (/dystop|rebel|war|survival|post-apocal/.test(gText)) dna.add('dystopian-rebellion');
  if (/mystery|detective|puzzle|supernatural/.test(gText)) dna.add('mind-bending-mystery');
  if (/thriller|crime|horror|psych|suspense/.test(gText)) dna.add('psychological-thriller');
  if (/fantasy|rpg|adventure|magic|mmorpg/.test(gText)) dna.add('epic-worldbuilding');
  if (/history|biography|period|war|historical/.test(gText)) dna.add('historical-intrigue');
  if (/drama|crime|seinen/.test(gText)) dna.add('moral-ambiguity');
  if (/family|comedy|slice|healing|romance/.test(gText)) dna.add('cozy-healing');
  if (/action|shonen|shooter|sport|fighting|strategy/.test(gText)) dna.add('underdog-triumph');
  if (dna.size < 2) dna.add('found-family');
  if (dna.size < 2) dna.add('redemption-arc');

  const base = Math.min(96, Math.max(68, Math.round(score)));
  const isAction = /action|shooter|adventure|fantasy|fighting/.test(gText);
  const isMystery = /mystery|thriller|crime|psych|horror/.test(gText);
  const isCozy = /comedy|slice|family|animation|kids/.test(gText);
  const familySafe = isAdult || /horror|ecchi|gore|erotic/.test(gText)
    ? 22
    : /crime|thriller|shooter/.test(gText)
      ? 45
      : isCozy
        ? 92
        : 72;

  const ageRating = familySafe >= 85 ? 'PG / Family' : familySafe >= 60 ? 'PG-13' : '16+ / Mature';
  const familyAdvisory =
    familySafe >= 85
      ? 'Suitable for family & younger viewers'
      : familySafe >= 60
        ? 'Teen & adult audience (mild tension)'
        : 'Mature themes, intense tension or violence';

  return {
    dnaTraits: [...dna].slice(0, 4),
    emotions: {
      suspense: isMystery ? Math.min(96, base + 4) : Math.max(40, base - 14),
      depth: /drama|history|sci-fi|mystery|classic|rpg|literature/.test(gText)
        ? Math.min(96, base + 3)
        : Math.max(52, base - 16),
      action: isAction ? Math.min(97, base + 5) : Math.max(18, base - 34),
      heart: isCozy || /drama|romance/.test(gText) ? Math.min(95, base) : Math.max(48, base - 18),
      familySafe,
      rewatchability: Math.min(95, base - 2),
    },
    tone: isCozy ? 'uplifting' : isMystery ? 'dark' : isAction ? 'epic' : 'bittersweet',
    pacing: isAction || isMystery ? 'relentless' : 'balanced',
    ageRating,
    familyAdvisory,
    worthTier: base >= 88 ? 'must-experience' : base >= 78 ? 'strong-pick' : 'niche-gem',
    timeVerdict: type === 'game' || type === 'series' || type === 'anime' ? 'binge-worthy' : 'high-return',
  };
}

function deriveCulturesAndRegions(originCountry = 'US', hintCulture = null) {
  const regions = new Set(['US']);
  const cultures = new Set(['en']);
  if (hintCulture) cultures.add(hintCulture);

  const country = (originCountry || '').toUpperCase();
  if (['EG', 'SA', 'AE', 'LB', 'MA', 'TN', 'JO', 'KW', 'QA'].includes(country)) {
    regions.add('EG');
    regions.add('SA');
    cultures.add('ar');
  } else if (country === 'JP') {
    regions.add('JP');
    cultures.add('ja');
    regions.add('SA');
    regions.add('BR');
  } else if (country === 'IN') {
    regions.add('IN');
    cultures.add('hi');
    regions.add('SA');
  } else if (['ES', 'MX', 'AR', 'CO', 'CL'].includes(country)) {
    regions.add('ES');
    cultures.add('es');
  } else if (['FR', 'BE', 'CA', 'CH'].includes(country)) {
    regions.add('FR');
    cultures.add('fr');
  } else if (['DE', 'AT'].includes(country)) {
    regions.add('DE');
    cultures.add('de');
  } else if (['BR', 'PT'].includes(country)) {
    regions.add('BR');
    cultures.add('pt');
  } else if (country === 'KR') {
    regions.add('JP');
    regions.add('EG');
    regions.add('SA');
    regions.add('BR');
    regions.add('IN');
  }

  return {
    regions: [...regions],
    cultureTags: [...cultures],
  };
}

const map = new Map();
function addItem(item) {
  if (!item?.slug || !item?.title || !item?.posterUrl) return;
  if (map.has(item.slug)) return;
  map.set(item.slug, item);
}

// 1. Load curated flagship files first (highest priority!)
console.log('1/6 Loading curated flagship catalog...');
try {
  const files = (await fs.readdir(CURATED_DIR)).filter((f) => f.endsWith('.json'));
  for (const f of files) {
    const raw = JSON.parse(await fs.readFile(path.join(CURATED_DIR, f), 'utf8'));
    const familySafe = raw.emotions?.familySafe ?? 70;
    raw.ageRating = raw.ageRating || (familySafe >= 85 ? 'PG / Family' : familySafe >= 60 ? 'PG-13' : '16+ / Mature');
    raw.familyAdvisory =
      raw.familyAdvisory ||
      (familySafe >= 85
        ? 'Suitable for family & younger viewers'
        : familySafe >= 60
          ? 'Teen & adult audience'
          : 'Mature themes or intense tension');
    const cr = deriveCulturesAndRegions(raw.originCountry);
    raw.cultureTags = [...new Set([...(raw.cultureTags || []), ...cr.cultureTags, 'en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'])];
    addItem(raw);
  }
} catch {}
console.log(`   -> Curated flagship: ${map.size}`);

// 2. Harvest ALL FreeToGame PC/Browser Games
console.log('2/6 Harvesting FreeToGame API...');
const ftg = await fetchJson('https://www.freetogame.com/api/games', {}, 15000);
if (Array.isArray(ftg)) {
  for (const g of ftg) {
    if (!g.thumbnail || !g.title) continue;
    const slug = slugify(`f2p-${g.title}`);
    const prof = inferProfile([g.genre || 'Action', 'Free-to-Play'], 'game', 78);
    addItem({
      slug,
      type: 'game',
      title: g.title,
      year: Number((g.release_date || '2024').slice(0, 4)) || 2024,
      releaseDate: g.release_date,
      runtimeLabel: `Free · ${g.platform || 'PC'}`,
      posterUrl: g.thumbnail,
      genres: [g.genre || 'Action', 'Free-to-Play'],
      creators: [g.developer || g.publisher || 'Game Studio'],
      originCountry: 'GLOBAL',
      worthScore: 79,
      communityScore: 78,
      ...prof,
      regions: ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP'],
      cultureTags: ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'],
      trendStatus: 'rising',
      providers: [{ name: 'FreeToGame Official', type: 'free', url: g.game_url, badge: 'FREE' }],
      sourcePlatform: 'FreeToGame',
      sourceId: String(g.id),
      sourceUrl: g.freetogame_profile_url || g.game_url,
      updatedAt: NOW_ISO,
      translations: {
        en: { tagline: g.short_description || `${g.title} — free-to-play ${g.genre} game.`, verdict: 'Zero-cost legal entry.', spoilerFreeHook: `${g.genre} · Free` },
      },
    });
  }
}
console.log(`   -> Total after FreeToGame: ${map.size}`);

// 3. Harvest CheapShark Top Metacritic + Live Steam Deals (5 pages)
console.log('3/6 Harvesting CheapShark API (Steam Top & Live Sales)...');
const csQueries = [
  'storeID=1&sortBy=Metacritic&pageSize=60&pageNumber=0',
  'storeID=1&sortBy=Metacritic&pageSize=60&pageNumber=1',
  'storeID=1&sortBy=Metacritic&pageSize=60&pageNumber=2',
  'storeID=1&onSale=1&sortBy=DealRating&pageSize=60&pageNumber=0',
  'storeID=1&onSale=1&sortBy=Savings&pageSize=60&pageNumber=1',
];
for (const q of csQueries) {
  const deals = await fetchJson(`https://www.cheapshark.com/api/1.0/deals?${q}`);
  if (!Array.isArray(deals)) continue;
  for (const d of deals) {
    if (!d.steamAppID || !d.title) continue;
    const slug = slugify(`steam-${d.title}`);
    const savingsPct = Math.round(Number(d.savings || 0));
    const score = Number(d.metacriticScore || d.steamRatingPercent || 80);
    const prof = inferProfile(['Action', 'PC Game', 'Adventure'], 'game', score);
    const dealUrl = `https://www.cheapshark.com/redirect?dealID=${d.dealID}`;
    addItem({
      slug,
      type: 'game',
      title: d.title,
      year: d.releaseDate ? new Date(d.releaseDate * 1000).getUTCFullYear() : 2023,
      runtimeLabel: 'PC Steam Edition',
      posterUrl: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.steamAppID}/header.jpg`,
      genres: ['PC Game', savingsPct > 0 ? 'On Sale' : 'Acclaimed'],
      creators: ['Steam Store'],
      originCountry: 'US',
      worthScore: Math.min(97, Math.max(72, score)),
      communityScore: score,
      ...prof,
      regions: ['US', 'DE', 'FR', 'ES', 'BR', 'SA', 'EG', 'JP'],
      cultureTags: ['en', 'de', 'fr', 'es', 'pt', 'ar', 'ja'],
      trendStatus: savingsPct >= 20 ? 'deal' : 'acclaimed',
      ...(savingsPct > 0
        ? {
            dealInfo: {
              salePrice: `$${d.salePrice}`,
              normalPrice: `$${d.normalPrice}`,
              savingsPct,
              storeName: 'Steam via CheapShark',
            },
          }
        : {}),
      providers: [
        {
          name: savingsPct > 0 ? `Steam (${savingsPct}% Off)` : 'Steam Store',
          type: 'buy',
          url: dealUrl,
          badge: `$${d.salePrice}`,
        },
      ],
      sourcePlatform: 'CheapShark',
      sourceId: String(d.steamAppID),
      sourceUrl: dealUrl,
      updatedAt: NOW_ISO,
      translations: {
        en: {
          tagline: `${d.title} on Steam — ${d.steamRatingText || 'Top Rated'} (${score}/100)${savingsPct > 0 ? ` · ${savingsPct}% Off ($${d.salePrice})` : ''}.`,
          verdict: savingsPct > 0 ? `Verified ${savingsPct}% discount live now.` : 'Highly rated PC classic.',
          spoilerFreeHook: `PC Game · $${d.salePrice}`,
        },
      },
    });
  }
  await sleep(250);
}
console.log(`   -> Total after CheapShark: ${map.size}`);

// 4. Harvest AniList Top & Trending Anime (6 pages = ~300 anime)
console.log('4/6 Harvesting AniList GraphQL API...');
for (let page = 1; page <= 6; page++) {
  const sort = page <= 2 ? 'TRENDING_DESC' : 'POPULARITY_DESC';
  const ani = await fetchJson('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `query($p:Int,$s:[MediaSort]){ Page(page:$p,perPage:50){ media(type:ANIME,sort:$s,isAdult:false){ id title{english romaji native} coverImage{extraLarge} bannerImage genres episodes averageScore seasonYear isAdult studios(isMain:true){nodes{name}} trailer{id site} externalLinks{site url} siteUrl } } }`,
      variables: { p: page, s: [sort] },
    }),
  });
  for (const a of ani?.data?.Page?.media || []) {
    const title = a.title?.english || a.title?.romaji;
    if (!title || !a.coverImage?.extraLarge) continue;
    const slug = slugify(`anime-${title}`);
    const score = a.averageScore || 78;
    const genres = a.genres?.length ? a.genres : ['Anime'];
    const prof = inferProfile(genres, 'anime', score, a.isAdult);
    const links = (a.externalLinks || [])
      .filter((l) => ['Crunchyroll', 'Netflix', 'Hulu', 'Amazon Prime Video', 'Disney+'].includes(l.site))
      .slice(0, 3)
      .map((l) => ({ name: l.site, type: 'stream', url: l.url.replace('http://', 'https://') }));
    if (!links.length) links.push({ name: 'AniList Official', type: 'stream', url: a.siteUrl });

    addItem({
      slug,
      type: 'anime',
      title,
      originalTitle: a.title?.native,
      year: a.seasonYear || 2024,
      runtimeLabel: a.episodes ? `${a.episodes} eps` : 'Anime Series',
      posterUrl: a.coverImage.extraLarge,
      backdropUrl: a.bannerImage || undefined,
      trailerYoutubeId: a.trailer?.site === 'youtube' ? a.trailer.id?.trim() : undefined,
      genres,
      creators: (a.studios?.nodes || []).map((n) => n.name).slice(0, 2).length
        ? (a.studios?.nodes || []).map((n) => n.name).slice(0, 2)
        : ['Japanese Studio'],
      originCountry: 'JP',
      worthScore: Math.min(97, Math.max(72, score + 4)),
      communityScore: score,
      ...prof,
      regions: ['JP', 'US', 'SA', 'EG', 'BR', 'FR', 'ES', 'IN', 'DE'],
      cultureTags: ['ja', 'en', 'ar', 'es', 'fr', 'pt', 'hi', 'de'],
      trendStatus: page <= 2 ? 'rising' : 'acclaimed',
      providers: links,
      sourcePlatform: 'AniList',
      sourceId: String(a.id),
      sourceUrl: a.siteUrl,
      updatedAt: NOW_ISO,
      translations: {
        en: {
          tagline: `${genres.slice(0, 3).join(' · ')} anime (${a.seasonYear || 2024}) with ${score}/100 audience score.`,
          verdict: prof.worthTier === 'must-experience' ? 'Standout anime milestone.' : 'Strong genre entry.',
          spoilerFreeHook: `${genres.slice(0, 2).join(' · ')} · ${a.episodes || '?'} eps`,
        },
        ja: {
          title: a.title?.native || title,
          tagline: `${genres.slice(0, 2).join('・')}アニメ（${a.seasonYear || 2024}年）· 評価 ${score}/100。`,
          verdict: '注目アニメ作品。',
          spoilerFreeHook: `${genres.slice(0, 2).join('・')}`,
        },
      },
    });
  }
  await sleep(350);
}
console.log(`   -> Total after AniList: ${map.size}`);

// 5. Harvest TVMaze Global TV Series (pages 0..2)
console.log('5/6 Harvesting TVMaze API (Series pages 0..2)...');
for (let page = 0; page <= 2; page++) {
  const shows = await fetchJson(`https://api.tvmaze.com/shows?page=${page}`, {}, 15000);
  if (!Array.isArray(shows)) continue;
  for (const s of shows) {
    if (!s.image?.original || !s.name) continue;
    const avg = s.rating?.average || 7.2;
    if (avg < 7.2) continue;
    const score = Math.round(avg * 10);
    const slug = slugify(`tv-${s.name}`);
    const genres = s.genres?.length ? s.genres : ['Drama'];
    const prof = inferProfile(genres, 'series', score);
    const origin = s.network?.country?.code || s.webChannel?.country?.code || 'US';
    const cr = deriveCulturesAndRegions(origin);
    addItem({
      slug,
      type: 'series',
      title: s.name,
      year: Number((s.premiered || '2018').slice(0, 4)) || 2018,
      releaseDate: s.premiered || undefined,
      runtimeLabel: s.runtime ? `${s.runtime}m / ep` : 'TV Series',
      posterUrl: s.image.original,
      genres,
      creators: [s.network?.name || s.webChannel?.name || 'TV Network'],
      originCountry: origin,
      worthScore: Math.min(97, Math.max(72, score + 3)),
      communityScore: score,
      ...prof,
      regions: cr.regions,
      cultureTags: cr.cultureTags,
      trendStatus: avg >= 8.3 ? 'acclaimed' : 'peak',
      providers: [
        { name: s.webChannel?.name || s.network?.name || 'TVMaze Guide', type: 'stream', url: s.officialSite || s.url },
      ],
      sourcePlatform: 'TVMaze',
      sourceId: String(s.id),
      sourceUrl: s.url,
      updatedAt: NOW_ISO,
      translations: {
        en: {
          tagline: `${genres.slice(0, 3).join(' · ')} series (${s.premiered?.slice(0, 4) || '2020'}) rated ${avg}/10.`,
          verdict: prof.worthTier === 'must-experience' ? 'Essential television.' : 'Engaging series pick.',
          spoilerFreeHook: `${genres.slice(0, 2).join(' · ')}`,
        },
      },
    });
  }
}
console.log(`   -> Total after TVMaze: ${map.size}`);

// 6. Harvest Open Library Culturally Native Books across all 8 Languages
console.log('6/6 Harvesting Open Library Books across all 8 cultures...');
const OL_CULTURE_QUERIES = [
  { culture: 'ar', country: 'EG', q: 'Naguib Mahfouz' },
  { culture: 'ar', country: 'EG', q: 'Ahmed Mourad' },
  { culture: 'ar', country: 'EG', q: 'Taha Hussein' },
  { culture: 'ar', country: 'SA', q: 'Ghassan Kanafani' },
  { culture: 'ar', country: 'EG', q: 'Arabic novel fiction' },
  { culture: 'hi', country: 'IN', q: 'Rabindranath Tagore' },
  { culture: 'hi', country: 'IN', q: 'Premchand' },
  { culture: 'hi', country: 'IN', q: 'R. K. Narayan' },
  { culture: 'hi', country: 'IN', q: 'Indian literature fiction' },
  { culture: 'ja', country: 'JP', q: 'Haruki Murakami' },
  { culture: 'ja', country: 'JP', q: 'Osamu Dazai' },
  { culture: 'ja', country: 'JP', q: 'Keigo Higashino' },
  { culture: 'es', country: 'ES', q: 'Gabriel Garcia Marquez' },
  { culture: 'es', country: 'ES', q: 'Jorge Luis Borges' },
  { culture: 'es', country: 'ES', q: 'Isabel Allende' },
  { culture: 'fr', country: 'FR', q: 'Albert Camus' },
  { culture: 'fr', country: 'FR', q: 'Victor Hugo' },
  { culture: 'fr', country: 'FR', q: 'Jules Verne' },
  { culture: 'de', country: 'DE', q: 'Franz Kafka' },
  { culture: 'de', country: 'DE', q: 'Hermann Hesse' },
  { culture: 'de', country: 'DE', q: 'Michael Ende' },
  { culture: 'pt', country: 'BR', q: 'Paulo Coelho' },
  { culture: 'pt', country: 'BR', q: 'Machado de Assis' },
  { culture: 'pt', country: 'BR', q: 'Clarice Lispector' },
  { culture: 'en', country: 'US', q: 'science fiction bestsellers' },
  { culture: 'en', country: 'US', q: 'epic fantasy classic' },
  { culture: 'en', country: 'US', q: 'psychological thriller novel' },
];

for (const bq of OL_CULTURE_QUERIES) {
  const res = await fetchJson(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(bq.q)}&limit=14`,
    {},
    12000
  );
  for (const doc of res?.docs || []) {
    if (!doc.cover_i || !doc.title || !doc.key) continue;
    const slug = slugify(`book-${doc.title}`);
    if (!slug) continue;
    const genres = ['Literature', 'Classic', bq.culture.toUpperCase()];
    const prof = inferProfile(genres, 'book', 85);
    const cr = deriveCulturesAndRegions(bq.country, bq.culture);
    addItem({
      slug,
      type: 'book',
      title: doc.title,
      year: doc.first_publish_year || 2000,
      runtimeLabel: doc.number_of_pages_median ? `${doc.number_of_pages_median} pages` : 'Book Edition',
      posterUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`,
      genres: ['Literature', 'Classic'],
      creators: (doc.author_name || ['Author']).slice(0, 2),
      originCountry: bq.country,
      worthScore: 86,
      communityScore: 84,
      ...prof,
      regions: cr.regions,
      cultureTags: cr.cultureTags,
      trendStatus: 'acclaimed',
      providers: [{ name: 'Open Library Official', type: 'read', url: `https://openlibrary.org${doc.key}` }],
      sourcePlatform: 'OpenLibrary',
      sourceId: doc.key,
      sourceUrl: `https://openlibrary.org${doc.key}`,
      updatedAt: NOW_ISO,
      translations: {
        en: {
          tagline: `${doc.title} by ${(doc.author_name || ['Author'])[0]} (${doc.first_publish_year || 'Classic'}).`,
          verdict: 'Celebrated literary work.',
          spoilerFreeHook: `Literature · ${(doc.author_name || ['Author'])[0]}`,
        },
      },
    });
  }
  await sleep(180);
}
console.log(`   -> Total after Open Library: ${map.size}`);

// 7. Optional TMDB bulk discovery if TMDB_API_KEY is present
if (TMDB_API_KEY) {
  console.log('Bonus: Harvesting TMDB regional movies & series...');
  const regions = ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP'];
  for (const reg of regions) {
    const mRes = await fetchJson(
      `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_API_KEY}&watch_region=${reg}&sort_by=popularity.desc&page=1`
    );
    for (const m of (mRes?.results || []).slice(0, 12)) {
      if (!m.poster_path || !m.title) continue;
      const slug = slugify(`tmdb-m-${m.title}`);
      const score = Math.round((m.vote_average || 7.5) * 10);
      const prof = inferProfile(['Drama', 'Cinema'], 'movie', score, m.adult);
      const cr = deriveCulturesAndRegions(reg);
      addItem({
        slug,
        type: 'movie',
        title: m.title,
        originalTitle: m.original_title,
        year: Number((m.release_date || '2024').slice(0, 4)) || 2024,
        releaseDate: m.release_date,
        runtimeLabel: 'Feature Film',
        posterUrl: `https://image.tmdb.org/t/p/w780${m.poster_path}`,
        backdropUrl: m.backdrop_path ? `https://image.tmdb.org/t/p/w1280${m.backdrop_path}` : undefined,
        genres: ['Cinema', 'Trending'],
        creators: ['TMDB Featured'],
        originCountry: reg,
        worthScore: Math.min(96, Math.max(70, score + 4)),
        communityScore: score,
        ...prof,
        regions: cr.regions,
        cultureTags: cr.cultureTags,
        trendStatus: 'rising',
        providers: [{ name: 'TMDB Official Watch', type: 'stream', url: `https://www.themoviedb.org/movie/${m.id}/watch` }],
        sourcePlatform: 'TMDB',
        sourceId: String(m.id),
        sourceUrl: `https://www.themoviedb.org/movie/${m.id}`,
        updatedAt: NOW_ISO,
        translations: {
          en: { tagline: (m.overview || m.title).slice(0, 140), verdict: 'Trending cinema pick.', spoilerFreeHook: 'Cinema' },
        },
      });
    }
  }
}

const allItems = [...map.values()].sort((a, b) => b.worthScore - a.worthScore || b.year - a.year);

// Write db/seed.sql (Full Encyclopedia Corpus!)
function sqlStr(val) {
  if (val === undefined || val === null) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

await fs.mkdir(path.dirname(DB_SEED_PATH), { recursive: true });
const sqlLines = ['-- Auto-generated full encyclopedia seed for Cloudflare D1\n'];
for (const it of allItems) {
  const searchText = [
    it.title,
    it.originalTitle || '',
    ...(it.creators || []),
    ...(it.genres || []),
    ...(it.dnaTraits || []),
    ...(it.regions || []),
    ...Object.values(it.translations || {}).map((t) => `${t?.title || ''} ${t?.tagline || ''}`),
  ]
    .join(' ')
    .toLowerCase();

  sqlLines.push(
    `INSERT OR REPLACE INTO media_items (slug, type, title, original_title, year, release_date, runtime_label, poster_url, backdrop_url, trailer_youtube_id, trailer_search_url, genres_json, creators_json, origin_country, worth_score, community_score, worth_tier, time_verdict, age_rating, family_advisory, emotions_json, dna_traits_json, pacing, tone, regions_json, regional_rank_json, culture_tags_json, trend_status, deal_json, providers_json, source_platform, source_id, source_url, translations_json, search_text, updated_at) VALUES (${[
      sqlStr(it.slug),
      sqlStr(it.type),
      sqlStr(it.title),
      sqlStr(it.originalTitle),
      Number(it.year || 2024),
      sqlStr(it.releaseDate),
      sqlStr(it.runtimeLabel),
      sqlStr(it.posterUrl),
      sqlStr(it.backdropUrl),
      sqlStr(it.trailerYoutubeId),
      sqlStr(it.trailerSearchUrl),
      sqlStr(JSON.stringify(it.genres || [])),
      sqlStr(JSON.stringify(it.creators || [])),
      sqlStr(it.originCountry || 'US'),
      Number(it.worthScore || 80),
      Number(it.communityScore || 80),
      sqlStr(it.worthTier || 'strong-pick'),
      sqlStr(it.timeVerdict || 'high-return'),
      sqlStr(it.ageRating || 'PG-13'),
      sqlStr(it.familyAdvisory || ''),
      sqlStr(JSON.stringify(it.emotions || {})),
      sqlStr(JSON.stringify(it.dnaTraits || [])),
      sqlStr(it.pacing || 'balanced'),
      sqlStr(it.tone || 'epic'),
      sqlStr(JSON.stringify(it.regions || ['US'])),
      sqlStr(JSON.stringify(it.regionalRank || {})),
      sqlStr(JSON.stringify(it.cultureTags || ['en'])),
      sqlStr(it.trendStatus || 'acclaimed'),
      sqlStr(it.dealInfo ? JSON.stringify(it.dealInfo) : null),
      sqlStr(JSON.stringify(it.providers || [])),
      sqlStr(it.sourcePlatform || 'Editorial'),
      sqlStr(it.sourceId),
      sqlStr(it.sourceUrl),
      sqlStr(JSON.stringify(it.translations || {})),
      sqlStr(searchText.slice(0, 600)),
      sqlStr(it.updatedAt || NOW_ISO),
    ].join(', ')});`
  );
}
await fs.writeFile(DB_SEED_PATH, sqlLines.join('\n') + '\n', 'utf8');

// Build compact worker-safe fallback corpus (< 1.8 MB raw) balancing all 5 types & all 8 cultures
const balancedFallback = [];
const curatedSlugs = new Set();
try {
  const files = (await fs.readdir(CURATED_DIR)).filter((f) => f.endsWith('.json'));
  files.forEach((f) => curatedSlugs.add(f.replace(/\.json$/, '')));
} catch {}

for (const it of allItems) {
  if (curatedSlugs.has(it.slug)) balancedFallback.push(it);
}
const quotas = { movie: 120, series: 200, anime: 200, game: 200, book: 200 };
const typeCount = { movie: 0, series: 0, anime: 0, game: 0, book: 0 };
for (const it of balancedFallback) typeCount[it.type]++;

for (const it of allItems) {
  if (curatedSlugs.has(it.slug)) continue;
  if (typeCount[it.type] < (quotas[it.type] || 150)) {
    // Strip heavy unused fields for compact fallback
    const compact = {
      ...it,
      translations: {
        en: it.translations?.en,
        ...(it.translations?.ar ? { ar: it.translations.ar } : {}),
        ...(it.translations?.ja ? { ja: it.translations.ja } : {}),
      },
    };
    balancedFallback.push(compact);
    typeCount[it.type]++;
  }
}

// Trim safely if raw JSON > 1.75 MB so Cloudflare Worker bundle stays tiny
let jsonOut = JSON.stringify(balancedFallback);
while (Buffer.byteLength(jsonOut, 'utf8') > 1_750_000 && balancedFallback.length > 350) {
  balancedFallback.splice(balancedFallback.length - 40, 40);
  jsonOut = JSON.stringify(balancedFallback);
}
await fs.writeFile(CORPUS_MIN_PATH, jsonOut, 'utf8');

const summary = {
  totalHarvested: allItems.length,
  byType: allItems.reduce((acc, x) => ({ ...acc, [x.type]: (acc[x.type] || 0) + 1 }), {}),
  fallbackCount: balancedFallback.length,
  fallbackBytes: Buffer.byteLength(jsonOut, 'utf8'),
  seedSqlBytes: Buffer.byteLength(sqlLines.join('\n'), 'utf8'),
};
console.log('HARVEST_COMPLETE:', JSON.stringify(summary));
