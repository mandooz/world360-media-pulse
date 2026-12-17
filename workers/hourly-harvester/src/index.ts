/**
 * World360 Media Pulse — 24/7 Hourly Cron Harvester Worker
 * Runs every hour on Cloudflare Workers ("0 * * * *"), zero Cloudflare Pages rebuilds needed.
 * Paginates endlessly across TMDB, AniList/Jikan, CheapShark, FreeToGame, TVMaze, and Open Library,
 * stores into Cloudflare D1, and pings IndexNow across all 8 independent cultural subdomains.
 */

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(sql: string): D1PreparedStatement;
}

interface Env {
  DB: D1Database;
  TMDB_API_KEY?: string;
  INDEXNOW_KEY?: string;
  CRON_SECRET?: string;
}

const UA = 'World360MediaPulse-Harvester/2.0 (https://media.world360hub.com; contact@world360hub.com)';

const TMDB_GENRE_MAP: Record<number, string> = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History',
  27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western',
  10759: 'Action & Adventure', 10765: 'Sci-Fi & Fantasy', 10768: 'War & Politics',
};

const TMDB_CULTURE_ROTATION = [
  { lang: 'ar', country: 'EG', region: 'EG', locale: 'ar-EG', verdictPrefix: 'يستاهل وقتك' },
  { lang: 'ar', country: 'SA', region: 'SA', locale: 'ar-SA', verdictPrefix: 'يستاهل وقتك' },
  { lang: 'es', country: 'ES', region: 'ES', locale: 'es-ES', verdictPrefix: 'Vale tu tiempo' },
  { lang: 'fr', country: 'FR', region: 'FR', locale: 'fr-FR', verdictPrefix: 'Vaut votre temps' },
  { lang: 'de', country: 'DE', region: 'DE', locale: 'de-DE', verdictPrefix: 'Lohnt sich' },
  { lang: 'pt', country: 'BR', region: 'BR', locale: 'pt-BR', verdictPrefix: 'Vale seu tempo' },
  { lang: 'hi', country: 'IN', region: 'IN', locale: 'hi-IN', verdictPrefix: 'देखने लायक' },
  { lang: 'ja', country: 'JP', region: 'JP', locale: 'ja-JP', verdictPrefix: '観る価値あり' },
  { lang: 'en', country: 'US', region: 'US', locale: 'en-US', verdictPrefix: 'Worth Your Time' },
] as const;
const OL_ROTATION = [
  { culture: 'ar', country: 'EG', q: 'Arabic literature novel' },
  { culture: 'hi', country: 'IN', q: 'Indian fiction literature' },
  { culture: 'ja', country: 'JP', q: 'Japanese mystery novel' },
  { culture: 'es', country: 'ES', q: 'Spanish literature novel' },
  { culture: 'fr', country: 'FR', q: 'French classic novel' },
  { culture: 'de', country: 'DE', q: 'German literature novel' },
  { culture: 'pt', country: 'BR', q: 'Brazilian literature novel' },
  { culture: 'en', country: 'US', q: 'science fiction award novel' },
];

function slugify(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

async function fetchJson<T>(url: string, init: RequestInit = {}, timeoutMs = 9000): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, ...(init.headers || {}) },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function getCursor(db: D1Database, key: string): Promise<number> {
  const row = await db.prepare('SELECT cursor_page FROM crawl_state WHERE source_key = ?').bind(key).first<{ cursor_page: number }>();
  return row?.cursor_page || 1;
}

async function bumpCursor(db: D1Database, key: string, nextPage: number, added: number): Promise<void> {
  await db
    .prepare(
      `INSERT INTO crawl_state (source_key, cursor_page, last_run_at, items_ingested)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(source_key) DO UPDATE SET
         cursor_page = excluded.cursor_page,
         last_run_at = excluded.last_run_at,
         items_ingested = crawl_state.items_ingested + excluded.items_ingested`
    )
    .bind(key, nextPage, new Date().toISOString(), added)
    .run();
}

function inferStats(genres: string[], type: string, score: number, isAdult = false) {
  const gText = genres.join(' ').toLowerCase();
  const dna = new Set<string>();
  if (/sci-fi|science fiction|space|cyber/.test(gText)) dna.add('cosmic-awe');
  if (/cyber|noir|dystop/.test(gText)) dna.add('cyberpunk-noir');
  if (/dystop|rebel|war|survival/.test(gText)) dna.add('dystopian-rebellion');
  if (/mystery|detective|puzzle|supernatural/.test(gText)) dna.add('mind-bending-mystery');
  if (/thriller|crime|horror|psych/.test(gText)) dna.add('psychological-thriller');
  if (/fantasy|rpg|adventure|magic/.test(gText)) dna.add('epic-worldbuilding');
  if (/history|biography|war/.test(gText)) dna.add('historical-intrigue');
  if (/drama|crime/.test(gText)) dna.add('moral-ambiguity');
  if (/family|comedy|slice|romance/.test(gText)) dna.add('cozy-healing');
  if (/action|shooter|fighting/.test(gText)) dna.add('underdog-triumph');
  if (dna.size < 2) dna.add('found-family');

  const base = Math.min(96, Math.max(68, Math.round(score)));
  const familySafe = isAdult || /horror|gore|ecchi/.test(gText) ? 24 : /crime|thriller|shooter/.test(gText) ? 46 : /family|comedy|slice/.test(gText) ? 92 : 72;
  return {
    dnaTraits: [...dna].slice(0, 4),
    emotions: {
      suspense: /mystery|thriller|crime/.test(gText) ? Math.min(96, base + 4) : Math.max(45, base - 12),
      depth: /drama|history|sci-fi|mystery|classic/.test(gText) ? Math.min(96, base + 2) : Math.max(52, base - 14),
      action: /action|shooter|adventure|fantasy/.test(gText) ? Math.min(97, base + 4) : Math.max(20, base - 32),
      heart: /drama|romance|family|comedy/.test(gText) ? Math.min(95, base) : Math.max(50, base - 16),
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
    worthTier: base >= 88 ? 'must-experience' : base >= 78 ? 'strong-pick' : 'niche-gem',
    timeVerdict: type === 'movie' ? 'high-return' : 'binge-worthy',
    tone: /comedy|slice|family/.test(gText) ? 'uplifting' : /mystery|thriller|crime/.test(gText) ? 'dark' : 'epic',
    pacing: /action|thriller/.test(gText) ? 'relentless' : 'balanced',
  };
}

async function upsertRow(
  db: D1Database,
  row: {
    slug: string;
    type: string;
    title: string;
    originalTitle?: string;
    year: number;
    runtimeLabel: string;
    posterUrl: string;
    backdropUrl?: string;
    trailerYoutubeId?: string;
    genres: string[];
    creators: string[];
    originCountry: string;
    worthScore: number;
    communityScore: number;
    stats: ReturnType<typeof inferStats>;
    regions: string[];
    cultureTags: string[];
    trendStatus: string;
    dealInfo?: Record<string, unknown> | null;
    providers: Array<{ name: string; type: string; url: string; badge?: string }>;
    sourcePlatform: string;
    sourceId: string;
    sourceUrl: string;
    tagline: string;
    translations?: Record<string, { title?: string; tagline?: string; verdict?: string; spoilerFreeHook?: string }>;
  }
) {
  const now = new Date().toISOString();
  const searchText = [row.title, row.originalTitle || '', ...row.creators, ...row.genres, ...row.stats.dnaTraits]
    .join(' ')
    .toLowerCase()
    .slice(0, 600);
  const translations = row.translations || {
    en: { tagline: row.tagline, verdict: `${row.worthScore}/100 Worth Your Time`, spoilerFreeHook: row.runtimeLabel },
  };

  await db
    .prepare(
      `INSERT OR REPLACE INTO media_items (
        slug, type, title, original_title, year, release_date, runtime_label, poster_url, backdrop_url,
        trailer_youtube_id, trailer_search_url, genres_json, creators_json, origin_country, worth_score,
        community_score, worth_tier, time_verdict, age_rating, family_advisory, emotions_json, dna_traits_json,
        pacing, tone, regions_json, regional_rank_json, culture_tags_json, trend_status, deal_json, providers_json,
        source_platform, source_id, source_url, translations_json, search_text, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      row.slug,
      row.type,
      row.title,
      row.originalTitle ?? null,
      row.year,
      row.runtimeLabel,
      row.posterUrl,
      row.backdropUrl ?? null,
      row.trailerYoutubeId ?? null,
      JSON.stringify(row.genres),
      JSON.stringify(row.creators),
      row.originCountry,
      row.worthScore,
      row.communityScore,
      row.stats.worthTier,
      row.stats.timeVerdict,
      row.stats.ageRating,
      row.stats.familyAdvisory,
      JSON.stringify(row.stats.emotions),
      JSON.stringify(row.stats.dnaTraits),
      row.stats.pacing,
      row.stats.tone,
      JSON.stringify(row.regions),
      JSON.stringify(row.cultureTags),
      row.trendStatus,
      row.dealInfo ? JSON.stringify(row.dealInfo) : null,
      JSON.stringify(row.providers),
      row.sourcePlatform,
      row.sourceId,
      row.sourceUrl,
      JSON.stringify(translations),
      searchText,
      now
    )
    .run();
}

async function runHarvestCycle(env: Env): Promise<{ added: number; slugs: string[] }> {
  const newSlugs: string[] = [];
  const pingByLang: Record<string, string[]> = {};
  const recordAdded = (slug: string, lang = 'en') => {
    newSlugs.push(slug);
    if (!pingByLang[lang]) pingByLang[lang] = [];
    if (pingByLang[lang].length < 8) pingByLang[lang].push(slug);
  };

  // 1. CheapShark hourly live Steam sales
  const csPage = (await getCursor(env.DB, 'cheapshark')) % 8;
  const deals = await fetchJson<Array<{ title: string; steamAppID?: string; salePrice: string; normalPrice: string; savings: string; metacriticScore?: string; steamRatingPercent?: string; dealID: string; releaseDate?: number }>>(
    `https://www.cheapshark.com/api/1.0/deals?storeID=1&onSale=1&sortBy=DealRating&pageSize=25&pageNumber=${csPage}`
  );
  let csAdded = 0;
  for (const d of deals || []) {
    if (!d.steamAppID || !d.title) continue;
    const slug = slugify(`steam-${d.title}`);
    const savingsPct = Math.round(Number(d.savings || 0));
    const score = Number(d.metacriticScore || d.steamRatingPercent || 80);
    const dealUrl = `https://www.cheapshark.com/redirect?dealID=${d.dealID}`;
    await upsertRow(env.DB, {
      slug,
      type: 'game',
      title: d.title,
      year: d.releaseDate ? new Date(d.releaseDate * 1000).getUTCFullYear() : 2024,
      runtimeLabel: 'PC Steam Deal',
      posterUrl: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.steamAppID}/header.jpg`,
      genres: ['PC Game', 'Deal'],
      creators: ['Steam Store'],
      originCountry: 'US',
      worthScore: Math.min(97, Math.max(72, score)),
      communityScore: score,
      stats: inferStats(['Action', 'Adventure'], 'game', score),
      regions: ['US', 'DE', 'FR', 'ES', 'BR', 'SA', 'EG', 'JP'],
      cultureTags: ['en', 'de', 'fr', 'es', 'pt', 'ar', 'ja'],
      trendStatus: 'deal',
      dealInfo: { salePrice: `$${d.salePrice}`, normalPrice: `$${d.normalPrice}`, savingsPct, storeName: 'Steam' },
      providers: [{ name: `Steam (${savingsPct}% Off)`, type: 'buy', url: dealUrl, badge: `$${d.salePrice}` }],
      sourcePlatform: 'CheapShark',
      sourceId: d.steamAppID,
      sourceUrl: dealUrl,
      tagline: `${d.title} on Steam — $${d.salePrice} (${savingsPct}% Off).`,
    });
    recordAdded(slug, 'en');
    csAdded++;
  }
  await bumpCursor(env.DB, 'cheapshark', csPage + 1, csAdded);

  // 2. AniList paginated anime
  const aniPage = await getCursor(env.DB, 'anilist');
  const ani = await fetchJson<{ data?: { Page?: { media?: Array<{ id: number; title: { english?: string; romaji?: string; native?: string }; coverImage?: { extraLarge?: string }; bannerImage?: string; genres?: string[]; episodes?: number; averageScore?: number; seasonYear?: number; isAdult?: boolean; studios?: { nodes?: Array<{ name: string }> }; trailer?: { id?: string; site?: string }; externalLinks?: Array<{ site: string; url: string }>; siteUrl: string }> } } }>(
    'https://graphql.anilist.co',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($p:Int){ Page(page:$p,perPage:20){ media(type:ANIME,sort:POPULARITY_DESC,isAdult:false){ id title{english romaji native} coverImage{extraLarge} bannerImage genres episodes averageScore seasonYear isAdult studios(isMain:true){nodes{name}} trailer{id site} externalLinks{site url} siteUrl } } }`,
        variables: { p: aniPage },
      }),
    }
  );
  let aniAdded = 0;
  for (const a of ani?.data?.Page?.media || []) {
    const title = a.title.english || a.title.romaji;
    if (!title || !a.coverImage?.extraLarge) continue;
    const slug = slugify(`anime-${title}`);
    const score = a.averageScore || 78;
    const genres = a.genres?.length ? a.genres : ['Anime'];
    const providers = (a.externalLinks || [])
      .filter((l) => ['Crunchyroll', 'Netflix', 'Hulu', 'Amazon Prime Video'].includes(l.site))
      .slice(0, 3)
      .map((l) => ({ name: l.site, type: 'stream', url: l.url.replace('http://', 'https://') }));
    if (!providers.length) providers.push({ name: 'AniList Official', type: 'stream', url: a.siteUrl });

    await upsertRow(env.DB, {
      slug,
      type: 'anime',
      title,
      originalTitle: a.title.native,
      year: a.seasonYear || 2024,
      runtimeLabel: a.episodes ? `${a.episodes} eps` : 'Anime',
      posterUrl: a.coverImage.extraLarge,
      backdropUrl: a.bannerImage || undefined,
      trailerYoutubeId: a.trailer?.site === 'youtube' ? a.trailer.id?.trim() : undefined,
      genres,
      creators: (a.studios?.nodes || []).map((n) => n.name).slice(0, 2),
      originCountry: 'JP',
      worthScore: Math.min(97, Math.max(72, score + 3)),
      communityScore: score,
      stats: inferStats(genres, 'anime', score, a.isAdult),
      regions: ['JP', 'US', 'SA', 'EG', 'BR', 'FR', 'ES', 'IN', 'DE'],
      cultureTags: ['ja', 'en', 'ar', 'es', 'fr', 'pt', 'hi', 'de'],
      trendStatus: 'acclaimed',
      providers,
      sourcePlatform: 'AniList',
      sourceId: String(a.id),
      sourceUrl: a.siteUrl,
      tagline: `${genres.slice(0, 3).join(' · ')} anime (${a.seasonYear || 2024}) rated ${score}/100.`,
    });
    recordAdded(slug, 'en');
    aniAdded++;
  }
  await bumpCursor(env.DB, 'anilist', aniPage >= 30 ? 1 : aniPage + 1, aniAdded);

  // 3. TVMaze paginated global TV series
  const tvmPage = await getCursor(env.DB, 'tvmaze');
  const shows = await fetchJson<Array<{ id: number; name: string; premiered?: string; runtime?: number; genres?: string[]; rating?: { average?: number }; image?: { original?: string }; network?: { name?: string; country?: { code?: string } }; webChannel?: { name?: string }; officialSite?: string; url: string }>>(
    `https://api.tvmaze.com/shows?page=${tvmPage}`
  );
  let tvmAdded = 0;
  for (const s of (shows || []).filter((x) => x.image?.original && (x.rating?.average || 0) >= 7.0).slice(0, 25)) {
    const slug = slugify(`tv-${s.name}`);
    const score = Math.round((s.rating?.average || 7.4) * 10);
    const genres = s.genres?.length ? s.genres : ['Drama'];
    await upsertRow(env.DB, {
      slug,
      type: 'series',
      title: s.name,
      year: Number((s.premiered || '2018').slice(0, 4)) || 2018,
      runtimeLabel: s.runtime ? `${s.runtime}m / ep` : 'TV Series',
      posterUrl: s.image!.original!,
      genres,
      creators: [s.network?.name || s.webChannel?.name || 'TV Network'],
      originCountry: s.network?.country?.code || 'US',
      worthScore: Math.min(96, Math.max(70, score + 3)),
      communityScore: score,
      stats: inferStats(genres, 'series', score),
      regions: ['US', 'FR', 'DE', 'ES', 'BR'],
      cultureTags: ['en', 'fr', 'de', 'es', 'pt'],
      trendStatus: 'acclaimed',
      providers: [{ name: s.webChannel?.name || s.network?.name || 'TVMaze', type: 'stream', url: s.officialSite || s.url }],
      sourcePlatform: 'TVMaze',
      sourceId: String(s.id),
      sourceUrl: s.url,
      tagline: `${genres.slice(0, 3).join(' · ')} series rated ${s.rating?.average || 7.5}/10.`,
    });
    recordAdded(slug, 'en');
    tvmAdded++;
  }
  await bumpCursor(env.DB, 'tvmaze', tvmPage >= 40 ? 0 : tvmPage + 1, tvmAdded);

  // 4. Open Library culturally rotating books
  const olIdx = (await getCursor(env.DB, 'openlibrary')) % OL_ROTATION.length;
  const olSpec = OL_ROTATION[olIdx];
  const olRes = await fetchJson<{ docs?: Array<{ key?: string; title?: string; author_name?: string[]; first_publish_year?: number; cover_i?: number }> }>(
    `https://openlibrary.org/search.json?q=${encodeURIComponent(olSpec.q)}&limit=15`
  );
  let olAdded = 0;
  for (const doc of olRes?.docs || []) {
    if (!doc.cover_i || !doc.title || !doc.key) continue;
    const cleanTitle = doc.title.trim();
    if (cleanTitle.length > 72 || /best psychological thriller|bestseller novel/i.test(cleanTitle)) continue;
    const author = (doc.author_name || []).filter(Boolean).slice(0, 2);
    if (author.length === 0) continue;
    const slug = slugify(`book-${cleanTitle}`);
    const tagline = `${cleanTitle} by ${author[0]} (${doc.first_publish_year || 2000}) — classic ${olSpec.culture.toUpperCase()} literature indexed via Open Library.`;
    await upsertRow(env.DB, {
      slug,
      type: 'book',
      title: cleanTitle,
      year: doc.first_publish_year || 2000,
      runtimeLabel: 'Book Edition',
      posterUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`,
      genres: ['Literature', 'Classic'],
      creators: author,
      originCountry: olSpec.country,
      worthScore: 85,
      communityScore: 84,
      stats: inferStats(['Literature', 'Classic'], 'book', 85),
      regions: ['US', olSpec.country],
      cultureTags: ['en', olSpec.culture],
      trendStatus: 'acclaimed',
      providers: [{ name: 'Open Library Official', type: 'read', url: `https://openlibrary.org${doc.key}` }],
      sourcePlatform: 'OpenLibrary',
      sourceId: doc.key,
      sourceUrl: `https://openlibrary.org${doc.key}`,
      tagline,
    });
    recordAdded(slug, 'en');
    olAdded++;
  }
  await bumpCursor(env.DB, 'openlibrary', olIdx + 1, olAdded);

  // 5. Optional TMDB regional rotation (Movies & Series across all 8 native languages & cultures)
  if (env.TMDB_API_KEY) {
    const tmdbTick = await getCursor(env.DB, 'tmdb_tick');
    const spec = TMDB_CULTURE_ROTATION[tmdbTick % TMDB_CULTURE_ROTATION.length];
    const page = (Math.floor(tmdbTick / TMDB_CULTURE_ROTATION.length) % 10) + 1;
    for (const kind of ['movie', 'tv'] as const) {
      const tmdb = await fetchJson<{ results?: Array<{ id: number; title?: string; name?: string; original_title?: string; original_name?: string; poster_path?: string; backdrop_path?: string; release_date?: string; first_air_date?: string; vote_average?: number; vote_count?: number; genre_ids?: number[]; adult?: boolean; overview?: string }> }>(
        `https://api.themoviedb.org/3/discover/${kind}?api_key=${env.TMDB_API_KEY}&with_original_language=${spec.lang}&language=${spec.locale}&sort_by=popularity.desc&vote_count.gte=25&page=${page}`
      );
      for (const item of (tmdb?.results || []).slice(0, 12)) {
        if (!item.poster_path) continue;
        const cleanOverview = (item.overview || '').replace(/\s+/g, ' ').trim();
        if (cleanOverview.length < 45) continue;
        const localizedTitle = item.title || item.name || `TMDB ${item.id}`;
        const origTitle = item.original_title || item.original_name || localizedTitle;
        const latinSeed = slugify(origTitle) || slugify(localizedTitle);
        const slug = latinSeed
          ? `tmdb-${kind === 'movie' ? 'm' : 'tv'}-${latinSeed}-${item.id}`.slice(0, 64)
          : `tmdb-${spec.lang}-${kind === 'movie' ? 'm' : 'tv'}-${item.id}`;
        const score = Math.min(95, Math.max(66, Math.round((item.vote_average || 7.4) * 10)));
        const worthScore = Math.min(96, Math.max(70, score + 3));
        const year = Number((item.release_date || item.first_air_date || '2024').slice(0, 4)) || 2024;
        const tagline = cleanOverview.slice(0, 180);
        const mappedGenres = (item.genre_ids || [])
          .map((gid) => TMDB_GENRE_MAP[gid])
          .filter(Boolean)
          .slice(0, 3);
        const finalGenres = mappedGenres.length > 0 ? mappedGenres : ['Drama'];
        const translations: Record<string, { title?: string; tagline?: string; verdict?: string; spoilerFreeHook?: string }> = {
          [spec.lang]: {
            title: localizedTitle,
            tagline,
            verdict: `${spec.verdictPrefix} ${worthScore}/100`,
            spoilerFreeHook: `${finalGenres.join(' · ')} (${year})`,
          },
        };

        await upsertRow(env.DB, {
          slug,
          type: kind === 'movie' ? 'movie' : 'series',
          title: spec.lang === 'en' ? localizedTitle : origTitle,
          originalTitle: origTitle,
          year,
          runtimeLabel: kind === 'movie' ? 'Feature Film' : 'Series',
          posterUrl: `https://image.tmdb.org/t/p/w780${item.poster_path}`,
          backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}` : undefined,
          genres: finalGenres,
          creators: ['TMDB Verified'],
          originCountry: spec.country,
          worthScore,
          communityScore: score,
          stats: inferStats(finalGenres, kind === 'movie' ? 'movie' : 'series', score, item.adult),
          regions: spec.lang === 'ar' ? ['EG', 'SA'] : [spec.region],
          cultureTags: [spec.lang],
          trendStatus: 'rising',
          providers: [{ name: 'TMDB Official Watch', type: 'stream', url: `https://www.themoviedb.org/${kind}/${item.id}/watch` }],
          sourcePlatform: 'TMDB',
          sourceId: String(item.id),
          sourceUrl: `https://www.themoviedb.org/${kind}/${item.id}`,
          tagline,
          translations,
        });
        recordAdded(slug, spec.lang);
      }
    }
    await bumpCursor(env.DB, 'tmdb_tick', tmdbTick + 1, 20);
  }

  // 6. Ping IndexNow ONLY on the subdomain(s) where each item actually has localized content
  const indexNowKey = env.INDEXNOW_KEY || 'e8a4c9f1b2d740368a5c7e3f9b1d4027';
  const hostByLang: Record<string, string> = {
    en: 'en.media.world360hub.com',
    ar: 'ar.media.world360hub.com',
    es: 'es.media.world360hub.com',
    fr: 'fr.media.world360hub.com',
    de: 'de.media.world360hub.com',
    pt: 'pt.media.world360hub.com',
    hi: 'hi.media.world360hub.com',
    ja: 'ja.media.world360hub.com',
  };
  for (const [langCode, slugsForLang] of Object.entries(pingByLang)) {
    const host = hostByLang[langCode];
    if (!host || slugsForLang.length === 0) continue;
    const urlList = slugsForLang.slice(0, 8).map((s) => `https://${host}/media/${s}`);
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key: indexNowKey,
        keyLocation: `https://${host}/${indexNowKey}.txt`,
        urlList,
      }),
    }).catch(() => {});
  }

  return { added: newSlugs.length, slugs: newSlugs };
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

export default {
  async scheduled(_event: unknown, env: Env): Promise<void> {
    if (!env.DB) return;
    try {
      const res = await runHarvestCycle(env);
      console.log(JSON.stringify({ event: 'harvest_ok', added: res.added }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(JSON.stringify({ event: 'harvest_skipped', reason: msg.slice(0, 240) }));
    }
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/trigger' && request.method === 'POST') {
      const auth = request.headers.get('authorization') || '';
      if (!env.CRON_SECRET || !(await constantTimeEqual(auth, `Bearer ${env.CRON_SECRET}`))) {
        return new Response('Unauthorized', { status: 401 });
      }
      if (!env.DB) {
        return new Response('D1 DB binding missing', { status: 500 });
      }
      try {
        const res = await runHarvestCycle(env);
        return new Response(JSON.stringify(res), {
          headers: { 'Content-Type': 'application/json' },
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return new Response(JSON.stringify({ error: msg }), {
          status: /7500|quota|limit/i.test(msg) ? 429 : 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
    return new Response('World360 Media Pulse Hourly Harvester Active', { status: 200 });
  },
};
