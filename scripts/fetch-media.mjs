/**
 * Automated Cross-Media Trend Discovery & Enrichment Pipeline
 * 100% Legal Official & Public APIs ONLY (Zero piracy):
 * - Movies & Series: TMDB API v3 (if TMDB_API_KEY set) + TVMaze public API
 * - Anime & Manga: Jikan API v4 (api.jikan.moe/v4) with AniList GraphQL fallback
 * - Video Games & Live Deals: FreeToGame API + CheapShark API
 * - Books: Open Library API
 * - Optional AI Enrichment: Google Gemini (@google/genai)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { buildLocalizedTranslations } from './localize-helper.mjs';

const MEDIA_DIR = path.resolve(process.cwd(), 'src/data/media');
const MAX_NEW_PER_RUN = Number(process.env.MAX_NEW_PER_RUN || 12);
const TMDB_API_KEY = process.env.TMDB_API_KEY || '';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const UA = 'World360MediaPulse/1.0 (https://media.world360hub.com; contact@world360hub.com)';

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

async function fetchJson(url, options = {}, timeoutMs = 10000) {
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

function inferDnaAndEmotions(genres = [], type = 'movie', score = 82) {
  const gText = genres.join(' ').toLowerCase();
  const dna = new Set();
  if (/sci-fi|science fiction|space|cyber/.test(gText)) dna.add('cosmic-awe');
  if (/cyber|noir|tech/.test(gText)) dna.add('cyberpunk-noir');
  if (/dystop|rebel|war|survival/.test(gText)) dna.add('dystopian-rebellion');
  if (/mystery|detective|puzzle/.test(gText)) dna.add('mind-bending-mystery');
  if (/thriller|crime|horror/.test(gText)) dna.add('psychological-thriller');
  if (/fantasy|rpg|adventure|magic/.test(gText)) dna.add('epic-worldbuilding');
  if (/history|biography|period|war/.test(gText)) dna.add('historical-intrigue');
  if (/drama|crime/.test(gText)) dna.add('moral-ambiguity');
  if (/family|comedy|slice/.test(gText)) dna.add('cozy-healing');
  if (/action|shonen|shooter|sport/.test(gText)) dna.add('underdog-triumph');
  if (dna.size < 2) dna.add('found-family');
  if (dna.size < 2) dna.add('redemption-arc');

  const base = Math.min(96, Math.max(70, Math.round(score)));
  const isAction = /action|shooter|adventure|fantasy/.test(gText);
  const isMystery = /mystery|thriller|crime|psych/.test(gText);
  const isCozy = /comedy|slice|family|animation/.test(gText);
  return {
    dnaTraits: [...dna].slice(0, 4),
    emotions: {
      suspense: isMystery ? Math.min(96, base + 4) : Math.max(45, base - 12),
      depth: /drama|history|sci-fi|mystery|classic|rpg/.test(gText) ? Math.min(96, base + 2) : Math.max(55, base - 16),
      action: isAction ? Math.min(97, base + 5) : Math.max(20, base - 35),
      heart: isCozy || /drama|romance/.test(gText) ? Math.min(95, base) : Math.max(50, base - 18),
      familySafe: /horror|crime|thriller|r-rated/.test(gText) ? 35 : isCozy ? 90 : 65,
      rewatchability: Math.min(95, base - 2),
    },
    tone: isCozy ? 'uplifting' : isMystery ? 'dark' : isAction ? 'epic' : 'bittersweet',
    pacing: isAction || isMystery ? 'relentless' : 'balanced',
  };
}

// 1. TMDB API v3 (Movies & Series + YouTube Trailers + Legal Watch Providers) + TVMaze fallback
async function fetchTmdbCandidates() {
  if (!TMDB_API_KEY) {
    console.log('TMDB_API_KEY not set — using TVMaze fallback for series discovery.');
    const tvm = await fetchJson('https://api.tvmaze.com/shows?page=0');
    return (tvm || [])
      .filter((s) => s.image?.original && (s.rating?.average || 0) >= 8.2)
      .slice(0, 6)
      .map((s) => {
        const score = Math.round((s.rating?.average || 8.2) * 10);
        const genres = s.genres?.length ? s.genres : ['Drama'];
        const inferred = inferDnaAndEmotions(genres, 'series', score);
        return {
          slug: slugify(`tv-${s.name}`),
          type: 'series',
          title: s.name,
          year: Number((s.premiered || '2020').slice(0, 4)) || 2020,
          runtimeLabel: s.runtime ? `${s.runtime}m / ep` : 'TV Series',
          posterUrl: s.image.original,
          genres,
          creators: [s.network?.name || s.webChannel?.name || 'TV Network'],
          originCountry: s.network?.country?.code || 'US',
          worthScore: Math.min(96, Math.max(76, score)),
          communityScore: score,
          worthTier: score >= 85 ? 'must-experience' : 'strong-pick',
          timeVerdict: 'binge-worthy',
          ...inferred,
          regions: ['US', 'DE', 'FR', 'ES', 'BR'],
          trendStatus: 'acclaimed',
          providers: [
            { name: s.webChannel?.name || s.network?.name || 'TVMaze Official', type: 'stream', url: s.officialSite || s.url },
          ],
          sourcePlatform: 'TVMaze',
          sourceUrl: s.url,
          rawSummary: (s.summary || s.name).replace(/<[^>]+>/g, '').slice(0, 400),
        };
      });
  }
  const results = [];
  const endpoints = [
    { url: `https://api.themoviedb.org/3/trending/movie/day?api_key=${TMDB_API_KEY}`, type: 'movie', reg: 'US' },
    { url: `https://api.themoviedb.org/3/trending/tv/day?api_key=${TMDB_API_KEY}`, type: 'series', reg: 'US' },
    { url: `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_API_KEY}&region=EG&with_original_language=ar&sort_by=popularity.desc`, type: 'movie', reg: 'EG' },
    { url: `https://api.themoviedb.org/3/discover/tv?api_key=${TMDB_API_KEY}&watch_region=SA&sort_by=popularity.desc`, type: 'series', reg: 'SA' },
  ];

  for (const ep of endpoints) {
    const data = await fetchJson(ep.url);
    for (const item of (data?.results || []).slice(0, 5)) {
      if (!item.poster_path) continue;
      const title = item.title || item.name;
      const year = Number((item.release_date || item.first_air_date || '2025').slice(0, 4)) || 2025;
      const slug = slugify(`${ep.type === 'series' ? 'tv-' : ''}${title}`);
      if (!slug) continue;

      const mediaKind = ep.type === 'movie' ? 'movie' : 'tv';
      const detail = await fetchJson(
        `https://api.themoviedb.org/3/${mediaKind}/${item.id}?api_key=${TMDB_API_KEY}&append_to_response=videos,watch/providers`
      );
      const trailer = (detail?.videos?.results || []).find((v) => v.site === 'YouTube' && v.type === 'Trailer');
      const providersObj = detail?.['watch/providers']?.results || {};
      const providerMap = new Map();
      for (const regionCode of ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP']) {
        const regData = providersObj[regionCode];
        for (const p of regData?.flatrate || []) {
          if (!providerMap.has(p.provider_name)) {
            providerMap.set(p.provider_name, {
              name: p.provider_name,
              type: 'stream',
              url: regData.link || `https://www.themoviedb.org/${mediaKind}/${item.id}/watch`,
            });
          }
        }
      }
      const providers = [...providerMap.values()].slice(0, 4);
      if (!providers.length) {
        providers.push({
          name: 'TMDB Official Watch Guide',
          type: 'stream',
          url: `https://www.themoviedb.org/${mediaKind}/${item.id}/watch`,
        });
      }

      const genres = (detail?.genres || []).map((g) => g.name);
      const communityScore = Math.round((item.vote_average || 7.5) * 10);
      const inferred = inferDnaAndEmotions(genres, ep.type, communityScore);

      results.push({
        slug,
        type: ep.type,
        title,
        originalTitle: item.original_title || item.original_name,
        year,
        runtimeLabel:
          ep.type === 'movie'
            ? `${detail?.runtime || 120}m`
            : `${detail?.number_of_seasons || 1} Seasons`,
        posterUrl: `https://image.tmdb.org/t/p/w780${item.poster_path}`,
        backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}` : undefined,
        trailerYoutubeId: trailer?.key,
        genres: genres.length ? genres : ['Drama'],
        creators: (detail?.created_by || detail?.production_companies || []).slice(0, 2).map((c) => c.name),
        originCountry: (detail?.origin_country?.[0] || ep.reg),
        worthScore: Math.min(97, Math.max(72, communityScore + 4)),
        communityScore,
        worthTier: communityScore >= 82 ? 'must-experience' : 'strong-pick',
        timeVerdict: ep.type === 'movie' ? 'high-return' : 'binge-worthy',
        ...inferred,
        regions: [...new Set(['US', ep.reg, 'SA', 'EG'])],
        trendStatus: 'rising',
        providers,
        sourcePlatform: 'TMDB',
        sourceUrl: `https://www.themoviedb.org/${mediaKind}/${item.id}`,
        rawSummary: item.overview || title,
      });
    }
  }
  return results;
}

// 2. Jikan API v4 (Primary) + AniList GraphQL (Fallback)
async function fetchAnimeCandidates() {
  const jikan = await fetchJson('https://api.jikan.moe/v4/top/anime?filter=airing&limit=8', {}, 7000);
  if (jikan?.data?.length) {
    return jikan.data
      .filter((a) => a.images?.jpg?.large_image_url)
      .map((a) => {
        const title = a.title_english || a.title;
        const genres = [...(a.genres || []), ...(a.themes || [])].map((g) => g.name);
        const score = Math.round((a.score || 8.0) * 10);
        const inferred = inferDnaAndEmotions(genres, 'anime', score);
        return {
          slug: slugify(`anime-${title}`),
          type: 'anime',
          title,
          originalTitle: a.title_japanese,
          year: a.year || 2025,
          runtimeLabel: a.episodes ? `${a.episodes} eps` : 'Airing',
          posterUrl: a.images.jpg.large_image_url,
          trailerYoutubeId: a.trailer?.youtube_id || undefined,
          genres: genres.length ? genres : ['Anime', 'Action'],
          creators: (a.studios || []).map((s) => s.name),
          originCountry: 'JP',
          worthScore: Math.min(97, Math.max(74, score + 3)),
          communityScore: score,
          worthTier: score >= 84 ? 'must-experience' : 'strong-pick',
          timeVerdict: 'binge-worthy',
          ...inferred,
          regions: ['JP', 'US', 'SA', 'EG', 'BR', 'FR'],
          trendStatus: 'rising',
          providers: [{ name: 'MyAnimeList / Jikan Official', type: 'stream', url: a.url }],
          sourcePlatform: 'Jikan',
          sourceUrl: a.url,
          rawSummary: a.synopsis || title,
        };
      });
  }

  console.log('Jikan unavailable from runner — falling back to AniList GraphQL API.');
  const ani = await fetchJson('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `{ Page(perPage: 8) { media(type: ANIME, sort: TRENDING_DESC) { id title { english romaji native } coverImage { extraLarge } bannerImage genres episodes averageScore seasonYear studios(isMain: true) { nodes { name } } trailer { id site } externalLinks { site url } siteUrl description(asHtml: false) } } }`,
    }),
  });
  return (ani?.data?.Page?.media || [])
    .filter((a) => a.coverImage?.extraLarge)
    .map((a) => {
      const title = a.title.english || a.title.romaji;
      const score = a.averageScore || 80;
      const inferred = inferDnaAndEmotions(a.genres || [], 'anime', score);
      const links = (a.externalLinks || [])
        .filter((l) => ['Crunchyroll', 'Netflix', 'Hulu', 'Amazon Prime Video'].includes(l.site))
        .slice(0, 3)
        .map((l) => ({ name: l.site, type: 'stream', url: l.url.replace('http://', 'https://') }));
      if (!links.length) links.push({ name: 'AniList Official', type: 'stream', url: a.siteUrl });
      const studioNames = (a.studios?.nodes || []).map((n) => n.name).slice(0, 2);

      return {
        slug: slugify(`anime-${title}`),
        type: 'anime',
        title,
        originalTitle: a.title.native,
        year: a.seasonYear || 2025,
        runtimeLabel: a.episodes ? `${a.episodes} eps` : 'Airing',
        posterUrl: a.coverImage.extraLarge,
        backdropUrl: a.bannerImage || undefined,
        trailerYoutubeId: a.trailer?.site === 'youtube' ? a.trailer.id?.trim() : undefined,
        genres: a.genres?.length ? a.genres : ['Anime'],
        creators: studioNames.length ? studioNames : ['Animation Studio'],
        originCountry: 'JP',
        worthScore: Math.min(97, Math.max(74, score + 4)),
        communityScore: score,
        worthTier: score >= 84 ? 'must-experience' : 'strong-pick',
        timeVerdict: 'binge-worthy',
        ...inferred,
        regions: ['JP', 'US', 'SA', 'EG', 'BR', 'IN'],
        trendStatus: 'rising',
        providers: links,
        sourcePlatform: 'AniList',
        sourceUrl: a.siteUrl,
        rawSummary: (a.description || title).replace(/<[^>]+>/g, '').slice(0, 400),
      };
    });
}

// 3. FreeToGame + CheapShark APIs (Games + Live Legal Deals)
async function fetchGameCandidates(existingFilesMap) {
  const results = [];
  const csDeals = await fetchJson(
    'https://www.cheapshark.com/api/1.0/deals?storeID=1&onSale=1&sortBy=DealRating&pageSize=10'
  );
  for (const d of csDeals || []) {
    if (!d.steamAppID) continue;
    const slug = slugify(d.title);
    const savingsPct = Math.round(Number(d.savings || 0));
    const dealUrl = `https://www.cheapshark.com/redirect?dealID=${d.dealID}`;

    // Update live sale price on existing games too!
    if (existingFilesMap.has(slug)) {
      const existing = existingFilesMap.get(slug);
      existing.dealInfo = {
        salePrice: `$${d.salePrice}`,
        normalPrice: `$${d.normalPrice}`,
        savingsPct,
        storeName: 'Steam via CheapShark',
      };
      existing.trendStatus = savingsPct >= 25 ? 'deal' : existing.trendStatus;
      existing.updatedAt = new Date().toISOString();
      await fs.writeFile(path.join(MEDIA_DIR, `${slug}.json`), JSON.stringify(existing, null, 2) + '\n', 'utf8');
      continue;
    }

    const score = Number(d.metacriticScore || d.steamRatingPercent || 82);
    const inferred = inferDnaAndEmotions(['Action', 'Adventure', 'RPG'], 'game', score);
    results.push({
      slug,
      type: 'game',
      title: d.title,
      year: d.releaseDate ? new Date(d.releaseDate * 1000).getUTCFullYear() : 2024,
      runtimeLabel: 'PC Steam Edition',
      posterUrl: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.steamAppID}/header.jpg`,
      genres: ['Action', 'PC Game', 'Deal'],
      creators: ['Steam Store'],
      originCountry: 'US',
      worthScore: Math.min(96, Math.max(76, score)),
      communityScore: score,
      worthTier: score >= 88 ? 'must-experience' : 'strong-pick',
      timeVerdict: 'high-return',
      ...inferred,
      regions: ['US', 'DE', 'FR', 'BR', 'ES', 'SA'],
      trendStatus: 'deal',
      dealInfo: {
        salePrice: `$${d.salePrice}`,
        normalPrice: `$${d.normalPrice}`,
        savingsPct,
        storeName: 'Steam via CheapShark',
      },
      providers: [
        {
          name: savingsPct > 0 ? `Steam (${savingsPct}% Off)` : 'Steam Store',
          type: 'buy',
          url: dealUrl,
          badge: `$${d.salePrice}`,
        },
      ],
      sourcePlatform: 'CheapShark',
      sourceUrl: dealUrl,
      rawSummary: `${d.title} is currently on legal Steam sale for $${d.salePrice} (${savingsPct}% off).`,
    });
  }

  const ftg = await fetchJson('https://www.freetogame.com/api/games?sort-by=popularity');
  for (const g of (ftg || []).slice(0, 6)) {
    const slug = slugify(g.title);
    if (!slug || existingFilesMap.has(slug)) continue;
    const inferred = inferDnaAndEmotions([g.genre || 'Action'], 'game', 82);
    results.push({
      slug,
      type: 'game',
      title: g.title,
      year: Number((g.release_date || '2025').slice(0, 4)) || 2025,
      runtimeLabel: 'Free-to-Play Live',
      posterUrl: g.thumbnail,
      genres: [g.genre, 'Free-to-Play'],
      creators: [g.developer || g.publisher || 'Game Studio'],
      originCountry: 'GLOBAL',
      worthScore: 84,
      communityScore: 82,
      worthTier: 'strong-pick',
      timeVerdict: 'quick-hit',
      ...inferred,
      regions: ['US', 'SA', 'EG', 'BR', 'IN'],
      trendStatus: 'rising',
      providers: [{ name: 'FreeToGame Official', type: 'free', url: g.game_url, badge: 'FREE' }],
      sourcePlatform: 'FreeToGame',
      sourceUrl: g.game_url,
      rawSummary: g.short_description || g.title,
    });
  }
  return results;
}

// 4. Open Library API (Books)
async function fetchBookCandidates() {
  const ol = await fetchJson('https://openlibrary.org/trending/daily.json?limit=12');
  const out = [];
  for (const w of ol?.works || []) {
    if (!w.cover_i || !w.title || !w.key) continue;
    const slug = slugify(`book-${w.title}`);
    if (!slug) continue;
    const inferred = inferDnaAndEmotions(['Classic', 'Drama'], 'book', 86);
    out.push({
      slug,
      type: 'book',
      title: w.title,
      year: w.first_publish_year || 2020,
      runtimeLabel: 'Book Edition',
      posterUrl: `https://covers.openlibrary.org/b/id/${w.cover_i}-L.jpg`,
      genres: ['Literature', 'Trending Book'],
      creators: (w.author_name || ['Author']).slice(0, 2),
      originCountry: 'GLOBAL',
      worthScore: 86,
      communityScore: 85,
      worthTier: 'strong-pick',
      timeVerdict: 'slow-reward',
      ...inferred,
      regions: ['US', 'FR', 'DE', 'ES', 'IN', 'BR'],
      trendStatus: 'rising',
      providers: [{ name: 'Open Library Official', type: 'read', url: `https://openlibrary.org${w.key}` }],
      sourcePlatform: 'OpenLibrary',
      sourceUrl: `https://openlibrary.org${w.key}`,
      rawSummary: `${w.title} by ${(w.author_name || ['Unknown'])[0]}`,
    });
  }
  return out;
}

// 5. Optional Gemini AI Enrichment for 8-Language Taglines & Calibration
async function enrichWithGemini(candidate) {
  if (!GEMINI_API_KEY) return null;
  try {
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    const prompt = `Analyze this ${candidate.type} titled "${candidate.title}" (${candidate.year}).
Genres: ${candidate.genres.join(', ')}. Context: ${candidate.rawSummary}.
Write concise spoiler-free one-sentence editorial hooks in 8 languages (en, ar, es, fr, de, pt, hi, ja).
Return JSON only.`;
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            en: { type: Type.STRING },
            ar: { type: Type.STRING },
            es: { type: Type.STRING },
            fr: { type: Type.STRING },
            de: { type: Type.STRING },
            pt: { type: Type.STRING },
            hi: { type: Type.STRING },
            ja: { type: Type.STRING },
          },
          required: ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'],
        },
      },
    });
    return JSON.parse(response.text);
  } catch (err) {
    console.warn(`Gemini enrichment fallback for ${candidate.slug}:`, err.message);
    return null;
  }
}

async function main() {
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  const files = (await fs.readdir(MEDIA_DIR)).filter((f) => f.endsWith('.json'));
  const existingMap = new Map();
  for (const f of files) {
    try {
      const data = JSON.parse(await fs.readFile(path.join(MEDIA_DIR, f), 'utf8'));
      existingMap.set(data.slug, data);
    } catch {}
  }

  const [tmdbList, animeList, gameList, bookList] = await Promise.all([
    fetchTmdbCandidates(),
    fetchAnimeCandidates(),
    fetchGameCandidates(existingMap),
    fetchBookCandidates(),
  ]);

  const buckets = [tmdbList, gameList, bookList, animeList];
  const candidates = [];
  const maxLen = Math.max(...buckets.map((b) => b.length));
  for (let i = 0; i < maxLen; i++) {
    for (const bucket of buckets) {
      if (bucket[i]) candidates.push(bucket[i]);
    }
  }
  let added = 0;

  for (const cand of candidates) {
    if (added >= MAX_NEW_PER_RUN) break;
    if (existingMap.has(cand.slug)) continue;

    const { rawSummary, ...cleanCand } = cand;
    const hooks = (await enrichWithGemini(cand)) || {};
    const finalItem = {
      ...cleanCand,
      updatedAt: new Date().toISOString(),
      translations: buildLocalizedTranslations(cleanCand, hooks),
    };

    await fs.writeFile(
      path.join(MEDIA_DIR, `${finalItem.slug}.json`),
      JSON.stringify(finalItem, null, 2) + '\n',
      'utf8'
    );
    existingMap.set(finalItem.slug, finalItem);
    added++;
    console.log(`Added [${finalItem.type}] ${finalItem.title} (${finalItem.sourcePlatform})`);
  }

  console.log(`Daily pipeline complete: ${added} new media entries added (total ${existingMap.size}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
