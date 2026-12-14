/**
 * World360 Media Pulse — Resumable Local Mega-Harvester ("المكنسة الكبرى")
 * Harvests tens/hundreds of thousands of legal media items across TVMaze, Open Library,
 * AniList, CheapShark, and TMDB (when TMDB_API_KEY is provided) into 2,500-row SQL chunks
 * inside data-lake/chunk-XXXX.sql with resume state in data-lake/state.json.
 *
 * Usage:
 *   node scripts/mega-harvest-local.mjs --target=15000
 *   node scripts/mega-harvest-local.mjs --target=100000
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const UA = 'World360MediaPulse-MegaHarvester/2.0 (https://media.world360hub.com; contact@world360hub.com)';
const LAKE_DIR = path.resolve(process.cwd(), 'data-lake');
const STATE_PATH = path.join(LAKE_DIR, 'state.json');
const SEEN_PATH = path.join(LAKE_DIR, 'seen-slugs.txt');
const CHUNK_SIZE = 2500;
const NOW_ISO = new Date().toISOString();

const targetArg = process.argv.find((a) => a.startsWith('--target='));
const TARGET_NEW = Math.max(500, Number(targetArg?.split('=')[1] || 20000));
const TMDB_KEY = process.env.TMDB_API_KEY || '';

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

function sqlStr(val) {
  if (val === undefined || val === null) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

async function fetchJson(url, init = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, ...(init.headers || {}) },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function inferStats(genres = [], type = 'movie', score = 76, isAdult = false) {
  const gText = genres.join(' ').toLowerCase();
  const dna = new Set();
  if (/sci-fi|science fiction|space|cyber/.test(gText)) dna.add('cosmic-awe');
  if (/cyber|noir|dystop/.test(gText)) dna.add('cyberpunk-noir');
  if (/dystop|rebel|war|survival/.test(gText)) dna.add('dystopian-rebellion');
  if (/mystery|detective|puzzle|supernatural/.test(gText)) dna.add('mind-bending-mystery');
  if (/thriller|crime|horror|psych/.test(gText)) dna.add('psychological-thriller');
  if (/fantasy|rpg|adventure|magic/.test(gText)) dna.add('epic-worldbuilding');
  if (/history|biography|war|documentary/.test(gText)) dna.add('historical-intrigue');
  if (/drama|crime/.test(gText)) dna.add('moral-ambiguity');
  if (/family|comedy|slice|romance/.test(gText)) dna.add('cozy-healing');
  if (/action|shooter|fighting/.test(gText)) dna.add('underdog-triumph');
  if (dna.size < 2) dna.add('found-family');

  const base = Math.min(96, Math.max(66, Math.round(score)));
  const familySafe = isAdult || /horror|gore|ecchi/.test(gText) ? 24 : /crime|thriller|shooter/.test(gText) ? 46 : /family|comedy|slice/.test(gText) ? 90 : 72;
  return {
    dnaTraits: [...dna].slice(0, 4),
    emotions: {
      suspense: /mystery|thriller|crime/.test(gText) ? Math.min(96, base + 4) : Math.max(45, base - 12),
      depth: /drama|history|sci-fi|mystery|classic|literature/.test(gText) ? Math.min(96, base + 2) : Math.max(52, base - 14),
      action: /action|shooter|adventure|fantasy/.test(gText) ? Math.min(97, base + 4) : Math.max(20, base - 30),
      heart: /drama|romance|family|comedy|literature/.test(gText) ? Math.min(95, base) : Math.max(50, base - 16),
      familySafe,
      rewatchability: Math.min(95, base - 2),
    },
    ageRating: familySafe >= 85 ? 'PG / Family' : familySafe >= 60 ? 'PG-13' : '16+ / Mature',
    familyAdvisory:
      familySafe >= 85
        ? 'Suitable for family & younger viewers'
        : familySafe >= 60
          ? 'Teen & adult audience'
          : 'Mature themes or intense tension',
    worthTier: base >= 86 ? 'must-experience' : base >= 76 ? 'strong-pick' : 'niche-gem',
    timeVerdict: type === 'movie' ? 'high-return' : 'binge-worthy',
    tone: /comedy|slice|family/.test(gText) ? 'uplifting' : /mystery|thriller|crime/.test(gText) ? 'dark' : 'epic',
    pacing: /action|thriller/.test(gText) ? 'relentless' : 'balanced',
  };
}

function buildSqlInsert(row) {
  const stats = row.stats;
  const searchText = [row.title, row.originalTitle || '', ...row.creators, ...row.genres, ...stats.dnaTraits]
    .join(' ')
    .toLowerCase()
    .slice(0, 600);
  const translations = row.translations || {
    en: {
      title: row.title,
      tagline: row.tagline,
      verdict: `${row.worthScore}/100 Worth Your Time`,
      spoilerFreeHook: row.runtimeLabel,
    },
  };

  return `INSERT OR IGNORE INTO media_items (slug, type, title, original_title, year, release_date, runtime_label, poster_url, backdrop_url, trailer_youtube_id, trailer_search_url, genres_json, creators_json, origin_country, worth_score, community_score, worth_tier, time_verdict, age_rating, family_advisory, emotions_json, dna_traits_json, pacing, tone, regions_json, regional_rank_json, culture_tags_json, trend_status, deal_json, providers_json, source_platform, source_id, source_url, translations_json, search_text, updated_at) VALUES (${[
    sqlStr(row.slug),
    sqlStr(row.type),
    sqlStr(row.title),
    sqlStr(row.originalTitle || null),
    row.year,
    'NULL',
    sqlStr(row.runtimeLabel),
    sqlStr(row.posterUrl),
    sqlStr(row.backdropUrl || null),
    sqlStr(row.trailerYoutubeId || null),
    'NULL',
    sqlStr(JSON.stringify(row.genres)),
    sqlStr(JSON.stringify(row.creators)),
    sqlStr(row.originCountry),
    row.worthScore,
    row.communityScore,
    sqlStr(stats.worthTier),
    sqlStr(stats.timeVerdict),
    sqlStr(stats.ageRating),
    sqlStr(stats.familyAdvisory),
    sqlStr(JSON.stringify(stats.emotions)),
    sqlStr(JSON.stringify(stats.dnaTraits)),
    sqlStr(stats.pacing),
    sqlStr(stats.tone),
    sqlStr(JSON.stringify(row.regions)),
    sqlStr('{}'),
    sqlStr(JSON.stringify(row.cultureTags)),
    sqlStr(row.trendStatus),
    row.dealInfo ? sqlStr(JSON.stringify(row.dealInfo)) : 'NULL',
    sqlStr(JSON.stringify(row.providers)),
    sqlStr(row.sourcePlatform),
    sqlStr(row.sourceId),
    sqlStr(row.sourceUrl),
    sqlStr(JSON.stringify(translations)),
    sqlStr(searchText),
    sqlStr(NOW_ISO),
  ].join(', ')});`;
}

await fs.mkdir(LAKE_DIR, { recursive: true });

let state = {
  tvmazePage: 0,
  anilistPage: 1,
  openLibraryIdx: 0,
  openLibraryPage: 1,
  cheapsharkPage: 0,
  tmdbIdx: 0,
  tmdbPage: 1,
  chunkIndex: 1,
  totalHarvested: 0,
};

try {
  state = { ...state, ...JSON.parse(await fs.readFile(STATE_PATH, 'utf8')) };
} catch {
  // Fresh state
}

const seen = new Set();
try {
  const rawSeen = await fs.readFile(SEEN_PATH, 'utf8');
  for (const line of rawSeen.split(/\r?\n/)) {
    if (line) seen.add(line);
  }
} catch {
  // Fresh seen list
}

const COUNTRY_CULTURE = {
  US: 'en', GB: 'en', CA: 'en', AU: 'en', NZ: 'en',
  EG: 'ar', SA: 'ar', AE: 'ar', LB: 'ar', MA: 'ar',
  ES: 'es', MX: 'es', AR: 'es', CO: 'es',
  FR: 'fr', BE: 'fr',
  DE: 'de', AT: 'de',
  BR: 'pt', PT: 'pt',
  IN: 'hi',
  JP: 'ja',
};

const OL_QUERIES = [
  { culture: 'ar', country: 'EG', q: 'arabic novel' },
  { culture: 'ar', country: 'SA', q: 'arabic history literature' },
  { culture: 'es', country: 'ES', q: 'spanish literature novel' },
  { culture: 'fr', country: 'FR', q: 'french literature novel' },
  { culture: 'de', country: 'DE', q: 'german literature novel' },
  { culture: 'pt', country: 'BR', q: 'brazilian literature novel' },
  { culture: 'hi', country: 'IN', q: 'indian fiction literature' },
  { culture: 'ja', country: 'JP', q: 'japanese novel manga' },
  { culture: 'en', country: 'US', q: 'science fiction novel' },
  { culture: 'en', country: 'GB', q: 'mystery thriller novel' },
  { culture: 'en', country: 'US', q: 'fantasy adventure novel' },
  { culture: 'en', country: 'US', q: 'biography history classic' },
];

const TMDB_JOBS = [
  { culture: 'ar', country: 'EG', region: 'EG', locale: 'ar-EG', verdict: 'يستاهل وقتك' },
  { culture: 'ar', country: 'SA', region: 'SA', locale: 'ar-SA', verdict: 'يستاهل وقتك' },
  { culture: 'es', country: 'ES', region: 'ES', locale: 'es-ES', verdict: 'Vale tu tiempo' },
  { culture: 'fr', country: 'FR', region: 'FR', locale: 'fr-FR', verdict: 'Vaut votre temps' },
  { culture: 'de', country: 'DE', region: 'DE', locale: 'de-DE', verdict: 'Lohnt sich' },
  { culture: 'pt', country: 'BR', region: 'BR', locale: 'pt-BR', verdict: 'Vale seu tempo' },
  { culture: 'hi', country: 'IN', region: 'IN', locale: 'hi-IN', verdict: 'देखने लायक' },
  { culture: 'ja', country: 'JP', region: 'JP', locale: 'ja-JP', verdict: '観る価値あり' },
  { culture: 'en', country: 'US', region: 'US', locale: 'en-US', verdict: 'Worth Your Time' },
];

let pendingSql = [];
let newSeenSlugs = [];
let addedThisRun = 0;

async function flushChunkIfReady(force = false) {
  while (pendingSql.length >= CHUNK_SIZE || (force && pendingSql.length > 0)) {
    const slice = pendingSql.splice(0, CHUNK_SIZE);
    const fname = `chunk-${String(state.chunkIndex).padStart(4, '0')}.sql`;
    const fpath = path.join(LAKE_DIR, fname);
    await fs.writeFile(fpath, `-- World360 Mega Harvest ${fname} (${slice.length} rows)\n${slice.join('\n')}\n`, 'utf8');
    console.log(`Wrote ${fname} (${slice.length} rows) | Total harvested so far: ${state.totalHarvested}`);
    state.chunkIndex++;
    if (!force && pendingSql.length < CHUNK_SIZE) break;
  }
}

function acceptRow(row) {
  if (!row.slug || seen.has(row.slug)) return false;
  seen.add(row.slug);
  newSeenSlugs.push(row.slug);
  pendingSql.push(buildSqlInsert(row));
  addedThisRun++;
  state.totalHarvested++;
  return true;
}

const exhaust = { tvmaze: false, anilist: false, openlibrary: false, cheapshark: false, tmdb: !TMDB_KEY };

console.log(`Starting resumable Mega-Harvest targeting +${TARGET_NEW} new unique entries (already seen: ${seen.size})...`);

while (addedThisRun < TARGET_NEW && (!exhaust.tvmaze || !exhaust.openlibrary || !exhaust.anilist || !exhaust.cheapshark || !exhaust.tmdb)) {
  // 1. TVMaze (~250 series/page — fast bulk legal source)
  if (!exhaust.tvmaze && addedThisRun < TARGET_NEW) {
    const shows = await fetchJson(`https://api.tvmaze.com/shows?page=${state.tvmazePage}`);
    if (!Array.isArray(shows) || shows.length === 0) {
      exhaust.tvmaze = true;
    } else {
      for (const s of shows) {
        if (addedThisRun >= TARGET_NEW) break;
        const img = s.image?.original || s.image?.medium;
        if (!img || !s.name) continue;
        const cc = s.network?.country?.code || s.webChannel?.country?.code || 'US';
        const culture = COUNTRY_CULTURE[cc] || 'en';
        const slugBase = slugify(s.name) || `show-${s.id}`;
        const slug = `tv-${slugBase}-${s.id}`.slice(0, 64);
        const genres = s.genres?.length ? s.genres : ['Drama'];
        const rawAvg = s.rating?.average || 7.1;
        const score = Math.min(95, Math.max(66, Math.round(rawAvg * 10)));
        acceptRow({
          slug,
          type: 'series',
          title: s.name,
          year: Number((s.premiered || '2018').slice(0, 4)) || 2018,
          runtimeLabel: s.runtime ? `${s.runtime}m / ep` : 'TV Series',
          posterUrl: img,
          genres,
          creators: [s.network?.name || s.webChannel?.name || 'TV Network'],
          originCountry: cc,
          worthScore: Math.min(96, score + 2),
          communityScore: score,
          stats: inferStats(genres, 'series', score),
          regions: [cc === 'GB' ? 'US' : cc],
          cultureTags: [culture],
          trendStatus: score >= 82 ? 'acclaimed' : 'rising',
          providers: [{ name: s.webChannel?.name || s.network?.name || 'TVMaze', type: 'stream', url: s.officialSite || s.url }],
          sourcePlatform: 'TVMaze',
          sourceId: String(s.id),
          sourceUrl: s.url,
          tagline: `${genres.slice(0, 3).join(' · ')} (${(s.premiered || '2018').slice(0, 4)})`,
        });
      }
      state.tvmazePage++;
      await sleep(120);
    }
  }

  // 2. Open Library (100 books per cultural query page)
  if (!exhaust.openlibrary && addedThisRun < TARGET_NEW) {
    const spec = OL_QUERIES[state.openLibraryIdx % OL_QUERIES.length];
    const ol = await fetchJson(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(spec.q)}&limit=100&page=${state.openLibraryPage}`
    );
    const docs = ol?.docs || [];
    for (const d of docs) {
      if (addedThisRun >= TARGET_NEW) break;
      if (!d.cover_i || !d.title || !d.key) continue;
      const keyTail = d.key.split('/').pop() || '';
      const slugBase = slugify(d.title) || keyTail.toLowerCase();
      const slug = `book-${slugBase}-${keyTail}`.slice(0, 64);
      acceptRow({
        slug,
        type: 'book',
        title: d.title,
        year: d.first_publish_year || 2000,
        runtimeLabel: 'Book Edition',
        posterUrl: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
        genres: ['Literature', 'Classic'],
        creators: (d.author_name || ['Author']).slice(0, 2),
        originCountry: spec.country,
        worthScore: 84,
        communityScore: 83,
        stats: inferStats(['Literature', 'Classic'], 'book', 84),
        regions: [spec.country === 'GB' ? 'US' : spec.country],
        cultureTags: [spec.culture],
        trendStatus: 'acclaimed',
        providers: [{ name: 'Open Library', type: 'read', url: `https://openlibrary.org${d.key}` }],
        sourcePlatform: 'OpenLibrary',
        sourceId: d.key,
        sourceUrl: `https://openlibrary.org${d.key}`,
        tagline: `${d.title} — ${(d.author_name || ['Author'])[0]}`,
      });
    }
    state.openLibraryIdx++;
    if (state.openLibraryIdx % OL_QUERIES.length === 0) state.openLibraryPage++;
    if (state.openLibraryPage > 35) exhaust.openlibrary = true;
    await sleep(150);
  }

  // 3. AniList Anime (50 anime/page)
  if (!exhaust.anilist && addedThisRun < TARGET_NEW) {
    const ani = await fetchJson('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($p:Int){ Page(page:$p,perPage:50){ media(type:ANIME,sort:POPULARITY_DESC,isAdult:false){ id title{english romaji native} coverImage{extraLarge} bannerImage genres episodes averageScore seasonYear isAdult studios(isMain:true){nodes{name}} siteUrl } } }`,
        variables: { p: state.anilistPage },
      }),
    });
    const list = ani?.data?.Page?.media || [];
    if (list.length === 0) {
      exhaust.anilist = true;
    } else {
      for (const a of list) {
        if (addedThisRun >= TARGET_NEW) break;
        const title = a.title?.english || a.title?.romaji;
        if (!title || !a.coverImage?.extraLarge) continue;
        const slug = `anime-${slugify(title) || a.id}-${a.id}`.slice(0, 64);
        const genres = a.genres?.length ? a.genres : ['Anime'];
        const score = a.averageScore || 75;
        acceptRow({
          slug,
          type: 'anime',
          title,
          originalTitle: a.title?.native,
          year: a.seasonYear || 2020,
          runtimeLabel: a.episodes ? `${a.episodes} eps` : 'Anime',
          posterUrl: a.coverImage.extraLarge,
          backdropUrl: a.bannerImage || undefined,
          genres,
          creators: (a.studios?.nodes || []).map((n) => n.name).slice(0, 2),
          originCountry: 'JP',
          worthScore: Math.min(97, Math.max(70, score + 3)),
          communityScore: score,
          stats: inferStats(genres, 'anime', score, a.isAdult),
          regions: ['JP', 'US'],
          cultureTags: ['ja', 'en'],
          trendStatus: score >= 82 ? 'acclaimed' : 'rising',
          providers: [{ name: 'AniList Official', type: 'stream', url: a.siteUrl }],
          sourcePlatform: 'AniList',
          sourceId: String(a.id),
          sourceUrl: a.siteUrl,
          tagline: `${genres.slice(0, 3).join(' · ')} (${a.seasonYear || 2020})`,
        });
      }
      state.anilistPage++;
      if (state.anilistPage > 120) exhaust.anilist = true;
      await sleep(550);
    }
  }

  // 4. CheapShark Games/Deals (60/page)
  if (!exhaust.cheapshark && addedThisRun < TARGET_NEW) {
    const deals = await fetchJson(
      `https://www.cheapshark.com/api/1.0/deals?storeID=1&sortBy=Metacritic&pageSize=60&pageNumber=${state.cheapsharkPage}`
    );
    if (!Array.isArray(deals) || deals.length === 0) {
      exhaust.cheapshark = true;
    } else {
      for (const d of deals) {
        if (addedThisRun >= TARGET_NEW) break;
        if (!d.steamAppID || !d.title) continue;
        const slug = `game-${slugify(d.title) || d.steamAppID}-${d.steamAppID}`.slice(0, 64);
        const savingsPct = Math.round(Number(d.savings || 0));
        const score = Number(d.metacriticScore || d.steamRatingPercent || 78);
        const dealUrl = `https://www.cheapshark.com/redirect?dealID=${d.dealID}`;
        acceptRow({
          slug,
          type: 'game',
          title: d.title,
          year: d.releaseDate ? new Date(d.releaseDate * 1000).getUTCFullYear() : 2023,
          runtimeLabel: 'PC Steam Game',
          posterUrl: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.steamAppID}/header.jpg`,
          genres: savingsPct > 0 ? ['PC Game', 'Deal'] : ['PC Game', 'Action'],
          creators: ['Steam Store'],
          originCountry: 'US',
          worthScore: Math.min(97, Math.max(70, score)),
          communityScore: score,
          stats: inferStats(['Action', 'Adventure'], 'game', score),
          regions: ['US', 'DE', 'FR', 'ES'],
          cultureTags: ['en'],
          trendStatus: savingsPct >= 25 ? 'deal' : 'acclaimed',
          dealInfo: savingsPct > 0 ? { salePrice: `$${d.salePrice}`, normalPrice: `$${d.normalPrice}`, savingsPct, storeName: 'Steam' } : null,
          providers: [{ name: savingsPct > 0 ? `Steam (-${savingsPct}%)` : 'Steam Store', type: 'buy', url: dealUrl }],
          sourcePlatform: 'CheapShark',
          sourceId: d.steamAppID,
          sourceUrl: dealUrl,
          tagline: `${d.title} on Steam — $${d.salePrice}`,
        });
      }
      state.cheapsharkPage++;
      if (state.cheapsharkPage >= 50) exhaust.cheapshark = true;
      await sleep(160);
    }
  }

  // 5. TMDB Localized Native Cinema & Series (if TMDB_KEY present)
  if (!exhaust.tmdb && addedThisRun < TARGET_NEW) {
    const job = TMDB_JOBS[state.tmdbIdx % TMDB_JOBS.length];
    for (const kind of ['movie', 'tv']) {
      if (addedThisRun >= TARGET_NEW) break;
      const tmdb = await fetchJson(
        `https://api.themoviedb.org/3/discover/${kind}?api_key=${TMDB_KEY}&with_original_language=${job.culture}&language=${job.locale}&sort_by=vote_count.desc&page=${state.tmdbPage}`
      );
      for (const item of tmdb?.results || []) {
        if (addedThisRun >= TARGET_NEW) break;
        if (!item.poster_path) continue;
        const localized = item.title || item.name || `TMDB ${item.id}`;
        const orig = item.original_title || item.original_name || localized;
        const seed = slugify(orig) || slugify(localized) || `${job.culture}-${item.id}`;
        const slug = `tmdb-${kind === 'movie' ? 'm' : 'tv'}-${seed}-${item.id}`.slice(0, 64);
        const score = Math.min(95, Math.max(66, Math.round((item.vote_average || 7.2) * 10)));
        const worthScore = Math.min(96, score + 3);
        const year = Number((item.release_date || item.first_air_date || '2023').slice(0, 4)) || 2023;
        const overview = (item.overview || localized).replace(/\s+/g, ' ').trim().slice(0, 170);
        acceptRow({
          slug,
          type: kind === 'movie' ? 'movie' : 'series',
          title: job.culture === 'en' ? localized : orig,
          originalTitle: orig,
          year,
          runtimeLabel: kind === 'movie' ? 'Feature Film' : 'Series',
          posterUrl: `https://image.tmdb.org/t/p/w780${item.poster_path}`,
          backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}` : undefined,
          genres: ['Cinema', 'Drama'],
          creators: ['TMDB Catalog'],
          originCountry: job.country,
          worthScore,
          communityScore: score,
          stats: inferStats(['Drama'], kind === 'movie' ? 'movie' : 'series', score, Boolean(item.adult)),
          regions: job.culture === 'ar' ? ['EG', 'SA'] : [job.region],
          cultureTags: [job.culture],
          trendStatus: 'rising',
          providers: [{ name: 'TMDB Watch Guide', type: 'stream', url: `https://www.themoviedb.org/${kind}/${item.id}/watch` }],
          sourcePlatform: 'TMDB',
          sourceId: String(item.id),
          sourceUrl: `https://www.themoviedb.org/${kind}/${item.id}`,
          tagline: overview,
          translations: {
            [job.culture]: {
              title: localized,
              tagline: overview,
              verdict: `${job.verdict} ${worthScore}/100`,
              spoilerFreeHook: `${year}`,
            },
            ...(job.culture !== 'en'
              ? { en: { title: orig, tagline: `${orig} (${year})`, verdict: `${worthScore}/100 Worth Your Time`, spoilerFreeHook: `${year}` } }
              : {}),
          },
        });
      }
    }
    state.tmdbIdx++;
    if (state.tmdbIdx % TMDB_JOBS.length === 0) state.tmdbPage++;
    if (state.tmdbPage > 40) exhaust.tmdb = true;
    await sleep(120);
  }

  await flushChunkIfReady(false);
}

await flushChunkIfReady(true);

if (newSeenSlugs.length > 0) {
  await fs.appendFile(SEEN_PATH, newSeenSlugs.join('\n') + '\n', 'utf8');
}
await fs.writeFile(STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
console.log(`MEGA_HARVEST_DONE: +${addedThisRun} new unique entries | Cumulative local lake: ${state.totalHarvested} entries.`);
