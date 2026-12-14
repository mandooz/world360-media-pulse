/**
 * Massive TMDB Regional Movie & Series Harvester -> db/tmdb-seed.sql (+ optional --merge-corpus into src/data/corpus.min.json)
 * Reads TMDB_API_KEY from environment (never hardcoded).
 * Harvests authentic native cinema & TV for all 8 cultural editions using with_original_language + localized TMDB language.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.TMDB_API_KEY || '';
if (!API_KEY) {
  console.error('TMDB_API_KEY env var is required.');
  process.exit(1);
}

const MERGE_CORPUS = process.argv.includes('--merge-corpus');
const OUT_SQL = path.resolve(process.cwd(), 'db/tmdb-seed.sql');
const CORPUS_PATH = path.resolve(process.cwd(), 'src/data/corpus.min.json');
const NOW_ISO = new Date().toISOString();

const CULTURE_META = {
  en: {
    tmdbLang: 'en-US',
    verdictPrefix: 'Worth Your Time',
    fallbackGenres: ['Cinema', 'Drama'],
    providerName: 'Netflix / Max / TMDB Watch',
  },
  ar: {
    tmdbLang: 'ar-EG',
    verdictPrefix: 'يستاهل وقتك',
    fallbackGenres: ['سينما ودراما'],
    providerName: 'Shahid VIP / Watch IT / TMDB',
  },
  es: {
    tmdbLang: 'es-ES',
    verdictPrefix: 'Vale tu tiempo',
    fallbackGenres: ['Cine', 'Drama'],
    providerName: 'Netflix / Movistar+ / ViX',
  },
  fr: {
    tmdbLang: 'fr-FR',
    verdictPrefix: 'Vaut votre temps',
    fallbackGenres: ['Cinéma', 'Drame'],
    providerName: 'Canal+ / Netflix / TMDB',
  },
  de: {
    tmdbLang: 'de-DE',
    verdictPrefix: 'Lohnt sich',
    fallbackGenres: ['Kino', 'Drama'],
    providerName: 'WOW / RTL+ / Netflix',
  },
  pt: {
    tmdbLang: 'pt-BR',
    verdictPrefix: 'Vale seu tempo',
    fallbackGenres: ['Cinema', 'Drama'],
    providerName: 'Globoplay / Netflix / Max',
  },
  hi: {
    tmdbLang: 'hi-IN',
    verdictPrefix: 'देखने लायक',
    fallbackGenres: ['सिनेमा', 'ड्रामा'],
    providerName: 'JioCinema / Disney+ Hotstar / Netflix',
  },
  ja: {
    tmdbLang: 'ja-JP',
    verdictPrefix: '観る価値あり',
    fallbackGenres: ['映画', 'ドラマ'],
    providerName: 'U-NEXT / Netflix / Amazon Prime Video',
  },
};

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

const movieGenresData = await tmdbGet('/genre/movie/list?language=en-US');
const tvGenresData = await tmdbGet('/genre/tv/list?language=en-US');
const movieGenreMap = Object.fromEntries((movieGenresData?.genres || []).map((g) => [g.id, g.name]));
const tvGenreMap = Object.fromEntries((tvGenresData?.genres || []).map((g) => [g.id, g.name]));

const DISCOVER_JOBS = [
  // 1. Arabic (Egypt / Saudi / Gulf) — native ar-EG localized titles & overviews
  { kind: 'movie', culture: 'ar', endpoint: '/discover/movie?with_original_language=ar&language=ar-EG&sort_by=popularity.desc&page=1', regions: ['EG', 'SA'], origin: 'EG' },
  { kind: 'movie', culture: 'ar', endpoint: '/discover/movie?with_original_language=ar&language=ar-EG&sort_by=vote_count.desc&page=1', regions: ['EG', 'SA'], origin: 'EG' },
  { kind: 'tv', culture: 'ar', endpoint: '/discover/tv?with_original_language=ar&language=ar-EG&sort_by=popularity.desc&page=1', regions: ['EG', 'SA'], origin: 'EG' },
  { kind: 'tv', culture: 'ar', endpoint: '/discover/tv?with_original_language=ar&language=ar-SA&sort_by=vote_count.desc&page=1', regions: ['SA', 'EG'], origin: 'SA' },

  // 2. Spanish (Spain / LatAm) — native es-ES
  { kind: 'movie', culture: 'es', endpoint: '/discover/movie?with_original_language=es&language=es-ES&sort_by=vote_count.desc&page=1', regions: ['ES'], origin: 'ES' },
  { kind: 'movie', culture: 'es', endpoint: '/discover/movie?with_original_language=es&language=es-ES&sort_by=popularity.desc&page=1', regions: ['ES'], origin: 'ES' },
  { kind: 'tv', culture: 'es', endpoint: '/discover/tv?with_original_language=es&language=es-ES&sort_by=vote_count.desc&page=1', regions: ['ES'], origin: 'ES' },

  // 3. French — native fr-FR
  { kind: 'movie', culture: 'fr', endpoint: '/discover/movie?with_original_language=fr&language=fr-FR&sort_by=vote_count.desc&page=1', regions: ['FR'], origin: 'FR' },
  { kind: 'movie', culture: 'fr', endpoint: '/discover/movie?with_original_language=fr&language=fr-FR&sort_by=popularity.desc&page=1', regions: ['FR'], origin: 'FR' },
  { kind: 'tv', culture: 'fr', endpoint: '/discover/tv?with_original_language=fr&language=fr-FR&sort_by=vote_count.desc&page=1', regions: ['FR'], origin: 'FR' },

  // 4. German — native de-DE
  { kind: 'movie', culture: 'de', endpoint: '/discover/movie?with_original_language=de&language=de-DE&sort_by=vote_count.desc&page=1', regions: ['DE'], origin: 'DE' },
  { kind: 'movie', culture: 'de', endpoint: '/discover/movie?with_original_language=de&language=de-DE&sort_by=popularity.desc&page=1', regions: ['DE'], origin: 'DE' },
  { kind: 'tv', culture: 'de', endpoint: '/discover/tv?with_original_language=de&language=de-DE&sort_by=vote_count.desc&page=1', regions: ['DE'], origin: 'DE' },

  // 5. Portuguese (Brazil / Portugal) — native pt-BR
  { kind: 'movie', culture: 'pt', endpoint: '/discover/movie?with_original_language=pt&language=pt-BR&sort_by=vote_count.desc&page=1', regions: ['BR'], origin: 'BR' },
  { kind: 'movie', culture: 'pt', endpoint: '/discover/movie?with_original_language=pt&language=pt-BR&sort_by=popularity.desc&page=1', regions: ['BR'], origin: 'BR' },
  { kind: 'tv', culture: 'pt', endpoint: '/discover/tv?with_original_language=pt&language=pt-BR&sort_by=vote_count.desc&page=1', regions: ['BR'], origin: 'BR' },

  // 6. Hindi (India) — native hi-IN
  { kind: 'movie', culture: 'hi', endpoint: '/discover/movie?with_original_language=hi&language=hi-IN&sort_by=vote_count.desc&page=1', regions: ['IN'], origin: 'IN' },
  { kind: 'movie', culture: 'hi', endpoint: '/discover/movie?with_original_language=hi&language=hi-IN&sort_by=popularity.desc&page=1', regions: ['IN'], origin: 'IN' },
  { kind: 'tv', culture: 'hi', endpoint: '/discover/tv?with_original_language=hi&language=hi-IN&sort_by=vote_count.desc&page=1', regions: ['IN'], origin: 'IN' },

  // 7. Japanese — native ja-JP
  { kind: 'movie', culture: 'ja', endpoint: '/discover/movie?with_original_language=ja&language=ja-JP&sort_by=vote_count.desc&page=1', regions: ['JP'], origin: 'JP' },
  { kind: 'movie', culture: 'ja', endpoint: '/discover/movie?with_original_language=ja&language=ja-JP&sort_by=popularity.desc&page=1', regions: ['JP'], origin: 'JP' },
  { kind: 'tv', culture: 'ja', endpoint: '/discover/tv?with_original_language=ja&language=ja-JP&sort_by=vote_count.desc&page=1', regions: ['JP'], origin: 'JP' },

  // 8. English (US / UK / Global Cinema & Series)
  { kind: 'movie', culture: 'en', endpoint: '/discover/movie?with_original_language=en&language=en-US&sort_by=vote_count.desc&page=1', regions: ['US'], origin: 'US' },
  { kind: 'movie', culture: 'en', endpoint: '/trending/movie/week?language=en-US&page=1', regions: ['US'], origin: 'US' },
  { kind: 'tv', culture: 'en', endpoint: '/discover/tv?with_original_language=en&language=en-US&sort_by=vote_count.desc&page=1', regions: ['US'], origin: 'US' },
];

const map = new Map();
const cultureCounts = {};

for (const job of DISCOVER_JOBS) {
  const data = await tmdbGet(job.endpoint);
  const meta = CULTURE_META[job.culture];
  for (const row of data?.results || []) {
    if (!row.poster_path) continue;
    const localizedTitle = row.title || row.name;
    const nativeOrig = row.original_title || row.original_name || localizedTitle;
    const latinSeed = slugify(nativeOrig) || slugify(localizedTitle);
    const slug = latinSeed
      ? `tmdb-${job.kind === 'movie' ? 'm' : 'tv'}-${latinSeed}-${row.id}`.slice(0, 64)
      : `tmdb-${job.culture}-${job.kind === 'movie' ? 'm' : 'tv'}-${row.id}`;
    if (map.has(slug)) continue;

    const genreLookup = job.kind === 'movie' ? movieGenreMap : tvGenreMap;
    const genres = (row.genre_ids || []).map((id) => genreLookup[id]).filter(Boolean);
    const effectiveGenres = genres.length ? genres : ['Drama'];
    const rawVote = Number(row.vote_average || 7.2);
    const score = Math.min(95, Math.max(66, Math.round(rawVote * 10)));
    const prof = inferProfile(effectiveGenres, job.kind === 'movie' ? 'movie' : 'series', score, Boolean(row.adult));
    const dateStr = row.release_date || row.first_air_date || '2024-01-01';
    const year = Number(dateStr.slice(0, 4)) || 2024;
    const worthScore = Math.min(96, Math.max(70, score + 3));
    const displayNativeTitle = localizedTitle || nativeOrig;
    const overviewSnippet = (row.overview || '').replace(/\s+/g, ' ').trim().slice(0, 170);

    const translations = {
      [job.culture]: {
        title: displayNativeTitle,
        tagline: overviewSnippet || `${displayNativeTitle} (${year}) — ${meta.fallbackGenres.join(' · ')}`,
        verdict: `${meta.verdictPrefix} ${worthScore}/100`,
        spoilerFreeHook: `${effectiveGenres.slice(0, 2).join(' · ')} · ${year}`,
      },
    };
    if (job.culture !== 'en') {
      translations.en = {
        title: nativeOrig,
        tagline: `${nativeOrig} (${year}) — ${effectiveGenres.slice(0, 3).join(' · ')}`,
        verdict: `${worthScore}/100 Worth Your Time`,
        spoilerFreeHook: `${effectiveGenres.slice(0, 2).join(' · ')} · ${year}`,
      };
    }

    const item = {
      slug,
      type: job.kind === 'movie' ? 'movie' : 'series',
      title: job.culture === 'en' ? displayNativeTitle : nativeOrig,
      originalTitle: nativeOrig,
      year,
      releaseDate: dateStr,
      runtimeLabel: job.kind === 'movie' ? 'Feature Film' : 'Series',
      posterUrl: `https://image.tmdb.org/t/p/w780${row.poster_path}`,
      backdropUrl: row.backdrop_path ? `https://image.tmdb.org/t/p/w1280${row.backdrop_path}` : undefined,
      genres: effectiveGenres,
      creators: ['TMDB Catalog'],
      originCountry: job.origin,
      worthScore,
      communityScore: score,
      worthTier: prof.worthTier,
      timeVerdict: prof.timeVerdict,
      ageRating: prof.ageRating,
      familyAdvisory: prof.familyAdvisory,
      emotions: prof.emotions,
      dnaTraits: prof.dnaTraits,
      pacing: prof.pacing,
      tone: prof.tone,
      regions: job.regions,
      cultureTags: [job.culture],
      trendStatus: 'rising',
      providers: [
        {
          name: meta.providerName,
          type: 'stream',
          url: `https://www.themoviedb.org/${job.kind}/${row.id}/watch`,
        },
      ],
      sourcePlatform: 'TMDB',
      sourceId: String(row.id),
      sourceUrl: `https://www.themoviedb.org/${job.kind}/${row.id}`,
      updatedAt: NOW_ISO,
      translations,
    };

    map.set(slug, item);
    cultureCounts[job.culture] = (cultureCounts[job.culture] || 0) + 1;
  }
  await sleep(140);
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
console.log(`TMDB_HARVEST_OK: ${map.size} titles written to ${OUT_SQL}`, cultureCounts);

if (MERGE_CORPUS) {
  const existing = JSON.parse(await fs.readFile(CORPUS_PATH, 'utf8'));
  const bySlug = new Map(existing.map((it) => [it.slug, it]));
  const perCultureAdded = {};

  for (const it of map.values()) {
    const culture = it.cultureTags[0] || 'en';
    const currentCultureItems = perCultureAdded[culture] || 0;
    if (currentCultureItems >= 35) continue;
    // Strip undefined fields to keep JSON lean
    const clean = JSON.parse(JSON.stringify(it));
    bySlug.set(it.slug, clean);
    perCultureAdded[culture] = currentCultureItems + 1;
  }

  const merged = [...bySlug.values()];
  await fs.writeFile(CORPUS_PATH, JSON.stringify(merged), 'utf8');
  const stat = await fs.stat(CORPUS_PATH);
  console.log(`CORPUS_MERGE_OK: ${merged.length} total items in corpus.min.json (${(stat.size / 1024).toFixed(1)} KB)`, perCultureAdded);
}
