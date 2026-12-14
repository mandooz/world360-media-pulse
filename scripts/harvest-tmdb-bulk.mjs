/**
 * Massive TMDB Regional Movie & Series Harvester -> db/tmdb-seed.sql
 * Reads TMDB_API_KEY from environment (never hardcoded).
 * Harvests Global + Arabic (EG/SA) + Indian (IN) + Japanese (JP) + ES/FR/DE/BR cinema & TV.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.TMDB_API_KEY || '';
if (!API_KEY) {
  console.error('TMDB_API_KEY env var is required.');
  process.exit(1);
}

const OUT_SQL = path.resolve(process.cwd(), 'db/tmdb-seed.sql');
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

async function tmdbGet(endpoint) {
  const sep = endpoint.includes('?') ? '&' : '?';
  const url = `https://api.themoviedb.org/3${endpoint}${sep}api_key=${API_KEY}`;
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 401) throw new Error('TMDB HTTP 401 Unauthorized — check TMDB_API_KEY');
    return null;
  }
  return await res.json();
}

function inferProfile(genres = [], type = 'movie', score = 78, isAdult = false) {
  const gText = genres.join(' ').toLowerCase();
  const dna = new Set();
  if (/sci-fi|science fiction|space/.test(gText)) dna.add('cosmic-awe');
  if (/cyber|noir|dystop/.test(gText)) dna.add('cyberpunk-noir');
  if (/war|rebel|survival/.test(gText)) dna.add('dystopian-rebellion');
  if (/mystery/.test(gText)) dna.add('mind-bending-mystery');
  if (/thriller|crime|horror/.test(gText)) dna.add('psychological-thriller');
  if (/fantasy|adventure/.test(gText)) dna.add('epic-worldbuilding');
  if (/history|war|documentary/.test(gText)) dna.add('historical-intrigue');
  if (/drama|crime/.test(gText)) dna.add('moral-ambiguity');
  if (/family|comedy|romance|animation/.test(gText)) dna.add('cozy-healing');
  if (/action/.test(gText)) dna.add('underdog-triumph');
  if (dna.size < 2) dna.add('found-family');

  const base = Math.min(96, Math.max(66, Math.round(score)));
  const isAction = /action|adventure|fantasy|war/.test(gText);
  const isMystery = /mystery|thriller|crime|horror/.test(gText);
  const isCozy = /comedy|family|animation|romance/.test(gText);
  const familySafe = isAdult || /horror/.test(gText) ? 24 : /crime|thriller/.test(gText) ? 46 : isCozy ? 90 : 72;

  return {
    dnaTraits: [...dna].slice(0, 4),
    emotions: {
      suspense: isMystery ? Math.min(96, base + 4) : Math.max(42, base - 12),
      depth: /drama|history|sci-fi|mystery|documentary/.test(gText) ? Math.min(96, base + 3) : Math.max(52, base - 14),
      action: isAction ? Math.min(97, base + 5) : Math.max(18, base - 32),
      heart: isCozy || /drama|romance/.test(gText) ? Math.min(95, base) : Math.max(48, base - 16),
      familySafe,
      rewatchability: Math.min(95, base - 2),
    },
    tone: isCozy ? 'uplifting' : isMystery ? 'dark' : isAction ? 'epic' : 'bittersweet',
    pacing: isAction || isMystery ? 'relentless' : 'balanced',
    ageRating: familySafe >= 85 ? 'PG / Family' : familySafe >= 60 ? 'PG-13' : '16+ / Mature',
    familyAdvisory:
      familySafe >= 85
        ? 'Suitable for family & younger viewers'
        : familySafe >= 60
          ? 'Teen & adult audience (mild tension)'
          : 'Mature themes, intense tension or violence',
    worthTier: base >= 86 ? 'must-experience' : base >= 76 ? 'strong-pick' : 'niche-gem',
    timeVerdict: type === 'series' ? 'binge-worthy' : 'high-return',
  };
}

const movieGenresData = await tmdbGet('/genre/movie/list');
const tvGenresData = await tmdbGet('/genre/tv/list');
const movieGenreMap = Object.fromEntries((movieGenresData?.genres || []).map((g) => [g.id, g.name]));
const tvGenreMap = Object.fromEntries((tvGenresData?.genres || []).map((g) => [g.id, g.name]));

const DISCOVER_JOBS = [
  { kind: 'movie', endpoint: '/trending/movie/week?page=1', regions: ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP'], cultures: ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'], origin: 'US' },
  { kind: 'movie', endpoint: '/trending/movie/week?page=2', regions: ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP'], cultures: ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'], origin: 'US' },
  { kind: 'tv', endpoint: '/trending/tv/week?page=1', regions: ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP'], cultures: ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'], origin: 'US' },
  { kind: 'movie', endpoint: '/movie/top_rated?page=1', regions: ['US', 'FR', 'DE', 'ES', 'BR'], cultures: ['en', 'fr', 'de', 'es', 'pt'], origin: 'US' },
  { kind: 'movie', endpoint: '/movie/top_rated?page=2', regions: ['US', 'FR', 'DE', 'ES', 'BR'], cultures: ['en', 'fr', 'de', 'es', 'pt'], origin: 'US' },
  { kind: 'movie', endpoint: '/movie/top_rated?page=3', regions: ['US', 'FR', 'DE', 'ES', 'BR'], cultures: ['en', 'fr', 'de', 'es', 'pt'], origin: 'US' },
  { kind: 'movie', endpoint: '/movie/top_rated?page=4', regions: ['US', 'FR', 'DE', 'ES', 'BR'], cultures: ['en', 'fr', 'de', 'es', 'pt'], origin: 'US' },
  // Arabic / Egyptian / Saudi Cinema & Series
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=ar&sort_by=popularity.desc&page=1', regions: ['EG', 'SA', 'US'], cultures: ['ar', 'en'], origin: 'EG', langQuery: 'ar' },
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=ar&sort_by=popularity.desc&page=2', regions: ['EG', 'SA', 'US'], cultures: ['ar', 'en'], origin: 'EG', langQuery: 'ar' },
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=ar&sort_by=vote_count.desc&page=1', regions: ['EG', 'SA', 'US'], cultures: ['ar', 'en'], origin: 'SA', langQuery: 'ar' },
  { kind: 'tv', endpoint: '/discover/tv?with_original_language=ar&sort_by=popularity.desc&page=1', regions: ['EG', 'SA', 'US'], cultures: ['ar', 'en'], origin: 'EG', langQuery: 'ar' },
  { kind: 'tv', endpoint: '/discover/tv?with_original_language=ar&sort_by=popularity.desc&page=2', regions: ['EG', 'SA', 'US'], cultures: ['ar', 'en'], origin: 'SA', langQuery: 'ar' },
  // Indian / Hindi Cinema & Series
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=hi&sort_by=popularity.desc&page=1', regions: ['IN', 'SA', 'US'], cultures: ['hi', 'en'], origin: 'IN' },
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=hi&sort_by=vote_count.desc&page=1', regions: ['IN', 'US'], cultures: ['hi', 'en'], origin: 'IN' },
  { kind: 'tv', endpoint: '/discover/tv?with_original_language=hi&sort_by=popularity.desc&page=1', regions: ['IN', 'US'], cultures: ['hi', 'en'], origin: 'IN' },
  // Japanese Cinema & Series
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=ja&sort_by=popularity.desc&page=1', regions: ['JP', 'US', 'FR'], cultures: ['ja', 'en'], origin: 'JP' },
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=ja&sort_by=vote_count.desc&page=1', regions: ['JP', 'US'], cultures: ['ja', 'en'], origin: 'JP' },
  // Spanish, French, German, Portuguese Cinema
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=es&sort_by=vote_count.desc&page=1', regions: ['ES', 'US'], cultures: ['es', 'en'], origin: 'ES' },
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=fr&sort_by=vote_count.desc&page=1', regions: ['FR', 'US'], cultures: ['fr', 'en'], origin: 'FR' },
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=de&sort_by=vote_count.desc&page=1', regions: ['DE', 'US'], cultures: ['de', 'en'], origin: 'DE' },
  { kind: 'movie', endpoint: '/discover/movie?with_original_language=pt&sort_by=vote_count.desc&page=1', regions: ['BR', 'US'], cultures: ['pt', 'en'], origin: 'BR' },
];

const map = new Map();

for (const job of DISCOVER_JOBS) {
  const data = await tmdbGet(job.endpoint);
  for (const row of data?.results || []) {
    if (!row.poster_path) continue;
    const rawTitle = row.title || row.name;
    const slugBase = slugify(rawTitle) || `tmdb-${job.kind}-${row.id}`;
    const slug = `tmdb-${job.kind === 'movie' ? 'm' : 'tv'}-${slugBase}-${row.id}`.slice(0, 64);
    if (map.has(slug)) continue;

    const genreLookup = job.kind === 'movie' ? movieGenreMap : tvGenreMap;
    const genres = (row.genre_ids || []).map((id) => genreLookup[id]).filter(Boolean);
    const score = Math.round((row.vote_average || 7.2) * 10);
    const prof = inferProfile(genres.length ? genres : ['Drama'], job.kind === 'movie' ? 'movie' : 'series', score, Boolean(row.adult));
    const dateStr = row.release_date || row.first_air_date || '2024-01-01';
    const year = Number(dateStr.slice(0, 4)) || 2024;
    const displayTitle = job.langQuery === 'ar' ? (row.original_title || row.original_name || rawTitle) : rawTitle;

    const translations = {
      en: {
        title: rawTitle,
        tagline: (row.overview || `${rawTitle} (${year})`).slice(0, 180),
        verdict: `${Math.min(96, Math.max(70, score + 3))}/100 Worth Your Time`,
        spoilerFreeHook: `${(genres.length ? genres : ['Cinema']).slice(0, 2).join(' · ')} · ${year}`,
      },
      ...(job.langQuery === 'ar'
        ? {
            ar: {
              title: row.original_title || row.original_name || rawTitle,
              tagline: `${row.original_title || rawTitle} (${year}) — ${(genres.length ? genres : ['سينما ودراما']).slice(0, 2).join(' · ')}`,
              verdict: `تقييم الاستحقاق ${Math.min(96, Math.max(70, score + 3))}/100`,
              spoilerFreeHook: `${year}`,
            },
          }
        : {}),
    };

    map.set(slug, {
      slug,
      type: job.kind === 'movie' ? 'movie' : 'series',
      title: rawTitle,
      originalTitle: row.original_title || row.original_name || displayTitle,
      year,
      releaseDate: dateStr,
      runtimeLabel: job.kind === 'movie' ? 'Feature Film' : 'Series',
      posterUrl: `https://image.tmdb.org/t/p/w780${row.poster_path}`,
      backdropUrl: row.backdrop_path ? `https://image.tmdb.org/t/p/w1280${row.backdrop_path}` : null,
      genres: genres.length ? genres : ['Cinema'],
      creators: ['TMDB Catalog'],
      originCountry: job.origin,
      worthScore: Math.min(96, Math.max(70, score + 3)),
      communityScore: score,
      ...prof,
      regions: job.regions,
      cultureTags: job.cultures,
      trendStatus: 'rising',
      providers: [
        {
          name: job.origin === 'EG' || job.origin === 'SA' ? 'Shahid / Watch IT / TMDB' : 'TMDB Watch Guide',
          type: 'stream',
          url: `https://www.themoviedb.org/${job.kind}/${row.id}/watch`,
        },
      ],
      sourcePlatform: 'TMDB',
      sourceId: String(row.id),
      sourceUrl: `https://www.themoviedb.org/${job.kind}/${row.id}`,
      translations,
    });
  }
  await sleep(160);
}

function sqlStr(val) {
  if (val === undefined || val === null) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

const sqlLines = ['-- TMDB Regional Bulk Harvest Seed\n'];
for (const it of map.values()) {
  const searchText = [it.title, it.originalTitle || '', ...it.genres, ...it.dnaTraits, ...it.regions]
    .join(' ')
    .toLowerCase()
    .slice(0, 600);
  sqlLines.push(
    `INSERT OR REPLACE INTO media_items (slug, type, title, original_title, year, release_date, runtime_label, poster_url, backdrop_url, trailer_youtube_id, trailer_search_url, genres_json, creators_json, origin_country, worth_score, community_score, worth_tier, time_verdict, age_rating, family_advisory, emotions_json, dna_traits_json, pacing, tone, regions_json, regional_rank_json, culture_tags_json, trend_status, deal_json, providers_json, source_platform, source_id, source_url, translations_json, search_text, updated_at) VALUES (${[
      sqlStr(it.slug),
      sqlStr(it.type),
      sqlStr(it.title),
      sqlStr(it.originalTitle),
      it.year,
      sqlStr(it.releaseDate),
      sqlStr(it.runtimeLabel),
      sqlStr(it.posterUrl),
      sqlStr(it.backdropUrl),
      'NULL',
      'NULL',
      sqlStr(JSON.stringify(it.genres)),
      sqlStr(JSON.stringify(it.creators)),
      sqlStr(it.originCountry),
      it.worthScore,
      it.communityScore,
      sqlStr(it.worthTier),
      sqlStr(it.timeVerdict),
      sqlStr(it.ageRating),
      sqlStr(it.familyAdvisory),
      sqlStr(JSON.stringify(it.emotions)),
      sqlStr(JSON.stringify(it.dnaTraits)),
      sqlStr(it.pacing),
      sqlStr(it.tone),
      sqlStr(JSON.stringify(it.regions)),
      sqlStr('{}'),
      sqlStr(JSON.stringify(it.cultureTags)),
      sqlStr(it.trendStatus),
      'NULL',
      sqlStr(JSON.stringify(it.providers)),
      sqlStr(it.sourcePlatform),
      sqlStr(it.sourceId),
      sqlStr(it.sourceUrl),
      sqlStr(JSON.stringify(it.translations)),
      sqlStr(searchText),
      sqlStr(NOW_ISO),
    ].join(', ')});`
  );
}

await fs.writeFile(OUT_SQL, sqlLines.join('\n') + '\n', 'utf8');
console.log(`TMDB_HARVEST_OK: ${map.size} titles written to ${OUT_SQL}`);
