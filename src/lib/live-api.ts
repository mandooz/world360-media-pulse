import type { DnaTrait, LangCode, MediaItem, MediaType, RegionCode } from '@/types/media';

const UA = 'World360MediaPulse/2.0 (https://media.world360hub.com; contact@world360hub.com)';

async function fetchJson<T>(url: string, options: RequestInit = {}, timeoutMs = 4200): Promise<T | null> {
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
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function inferEditorialStats(genres: string[], type: MediaType, score = 80, isAdult = false) {
  const gText = genres.join(' ').toLowerCase();
  const dna = new Set<DnaTrait>();
  if (/sci-fi|science fiction|space|cyber|mecha/.test(gText)) dna.add('cosmic-awe');
  if (/cyber|noir|tech|dystop/.test(gText)) dna.add('cyberpunk-noir');
  if (/dystop|rebel|war|survival/.test(gText)) dna.add('dystopian-rebellion');
  if (/mystery|detective|puzzle|supernatural/.test(gText)) dna.add('mind-bending-mystery');
  if (/thriller|crime|horror|psych|suspense/.test(gText)) dna.add('psychological-thriller');
  if (/fantasy|rpg|adventure|magic/.test(gText)) dna.add('epic-worldbuilding');
  if (/history|biography|period|war/.test(gText)) dna.add('historical-intrigue');
  if (/drama|crime|seinen/.test(gText)) dna.add('moral-ambiguity');
  if (/family|comedy|slice|healing|romance/.test(gText)) dna.add('cozy-healing');
  if (/action|shonen|shooter|sport|fighting/.test(gText)) dna.add('underdog-triumph');
  if (dna.size < 2) dna.add('found-family');
  if (dna.size < 2) dna.add('redemption-arc');

  const base = Math.min(96, Math.max(68, Math.round(score)));
  const isAction = /action|shooter|adventure|fantasy|fighting/.test(gText);
  const isMystery = /mystery|thriller|crime|psych|horror/.test(gText);
  const isCozy = /comedy|slice|family|animation|kids/.test(gText);
  const familySafe = isAdult || /horror|ecchi|gore/.test(gText) ? 24 : /crime|thriller|shooter/.test(gText) ? 46 : isCozy ? 92 : 72;

  return {
    dnaTraits: [...dna].slice(0, 4),
    emotions: {
      suspense: isMystery ? Math.min(96, base + 4) : Math.max(40, base - 14),
      depth: /drama|history|sci-fi|mystery|classic|rpg/.test(gText) ? Math.min(96, base + 3) : Math.max(52, base - 16),
      action: isAction ? Math.min(97, base + 5) : Math.max(18, base - 34),
      heart: isCozy || /drama|romance/.test(gText) ? Math.min(95, base) : Math.max(48, base - 18),
      familySafe,
      rewatchability: Math.min(95, base - 2),
    },
    tone: (isCozy ? 'uplifting' : isMystery ? 'dark' : isAction ? 'epic' : 'bittersweet') as MediaItem['tone'],
    pacing: (isAction || isMystery ? 'relentless' : 'balanced') as MediaItem['pacing'],
    ageRating: familySafe >= 85 ? 'PG / Family' : familySafe >= 60 ? 'PG-13' : '16+ / Mature',
    familyAdvisory:
      familySafe >= 85
        ? 'Suitable for family & younger viewers'
        : familySafe >= 60
          ? 'Teen & adult audience (mild tension)'
          : 'Mature themes, intense tension or violence',
    worthTier: (base >= 88 ? 'must-experience' : base >= 78 ? 'strong-pick' : 'niche-gem') as MediaItem['worthTier'],
    timeVerdict: (type === 'game' || type === 'series' || type === 'anime' ? 'binge-worthy' : 'high-return') as MediaItem['timeVerdict'],
  };
}

/**
 * Fetches live on-demand entry when a visitor opens a dynamic slug such as:
 * live-anilist-<id>, live-tvmaze-<id>, live-ol-<workId>, live-tmdb-movie-<id>, live-tmdb-tv-<id>
 */
export async function fetchLiveItemBySlug(slug: string, tmdbApiKey?: string): Promise<MediaItem | null> {
  const now = new Date().toISOString();

  if (slug.startsWith('live-anilist-')) {
    const id = Number(slug.replace('live-anilist-', ''));
    if (!Number.isFinite(id)) return null;
    interface AniRes {
      data?: {
        Media?: {
          id: number;
          title: { english?: string; romaji?: string; native?: string };
          coverImage?: { extraLarge?: string };
          bannerImage?: string;
          genres?: string[];
          episodes?: number;
          averageScore?: number;
          seasonYear?: number;
          isAdult?: boolean;
          studios?: { nodes?: Array<{ name: string }> };
          trailer?: { id?: string; site?: string };
          externalLinks?: Array<{ site: string; url: string }>;
          siteUrl: string;
        };
      };
    }
    const res = await fetchJson<AniRes>('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: `query($id:Int){ Media(id:$id,type:ANIME){ id title{english romaji native} coverImage{extraLarge} bannerImage genres episodes averageScore seasonYear isAdult studios(isMain:true){nodes{name}} trailer{id site} externalLinks{site url} siteUrl } }`,
        variables: { id },
      }),
    });
    const a = res?.data?.Media;
    if (!a || !a.coverImage?.extraLarge) return null;
    const title = a.title.english || a.title.romaji || `Anime #${id}`;
    const genres = a.genres?.length ? a.genres : ['Anime'];
    const score = a.averageScore || 78;
    const prof = inferEditorialStats(genres, 'anime', score, a.isAdult);
    const providers = (a.externalLinks || [])
      .filter((l) => ['Crunchyroll', 'Netflix', 'Hulu', 'Amazon Prime Video', 'Disney+'].includes(l.site))
      .slice(0, 3)
      .map((l) => ({ name: l.site, type: 'stream' as const, url: l.url.replace('http://', 'https://') }));
    if (!providers.length) providers.push({ name: 'AniList Official', type: 'stream', url: a.siteUrl });

    return {
      slug,
      type: 'anime',
      title,
      originalTitle: a.title.native,
      year: a.seasonYear || 2024,
      runtimeLabel: a.episodes ? `${a.episodes} eps` : 'Anime Series',
      posterUrl: a.coverImage.extraLarge,
      backdropUrl: a.bannerImage || undefined,
      trailerYoutubeId: a.trailer?.site === 'youtube' ? a.trailer.id?.trim() : undefined,
      genres,
      creators: (a.studios?.nodes || []).map((n) => n.name).slice(0, 2),
      originCountry: 'JP',
      worthScore: Math.min(96, Math.max(70, score + 3)),
      communityScore: score,
      ...prof,
      regions: ['JP', 'US', 'SA', 'EG', 'BR', 'FR', 'ES', 'IN', 'DE'],
      cultureTags: ['ja', 'en', 'ar', 'es', 'fr', 'pt', 'hi', 'de'],
      trendStatus: 'rising',
      providers,
      sourcePlatform: 'AniList',
      sourceId: String(a.id),
      sourceUrl: a.siteUrl,
      updatedAt: now,
    };
  }

  if (slug.startsWith('live-tvmaze-')) {
    const id = Number(slug.replace('live-tvmaze-', ''));
    if (!Number.isFinite(id)) return null;
    interface TvmShow {
      id: number;
      name: string;
      premiered?: string;
      runtime?: number;
      genres?: string[];
      rating?: { average?: number };
      image?: { original?: string; medium?: string };
      network?: { name?: string; country?: { code?: string } };
      webChannel?: { name?: string; country?: { code?: string } };
      officialSite?: string;
      url: string;
    }
    const s = await fetchJson<TvmShow>(`https://api.tvmaze.com/shows/${id}`);
    if (!s || (!s.image?.original && !s.image?.medium)) return null;
    const score = Math.round((s.rating?.average || 7.5) * 10);
    const genres = s.genres?.length ? s.genres : ['Drama'];
    const prof = inferEditorialStats(genres, 'series', score);
    return {
      slug,
      type: 'series',
      title: s.name,
      year: Number((s.premiered || '2020').slice(0, 4)) || 2020,
      releaseDate: s.premiered,
      runtimeLabel: s.runtime ? `${s.runtime}m / ep` : 'TV Series',
      posterUrl: s.image.original || s.image.medium || '/images/poster-fallback.svg',
      genres,
      creators: [s.network?.name || s.webChannel?.name || 'TV Network'],
      originCountry: s.network?.country?.code || s.webChannel?.country?.code || 'US',
      worthScore: Math.min(96, Math.max(70, score + 3)),
      communityScore: score,
      ...prof,
      regions: ['US', 'FR', 'DE', 'ES', 'BR'],
      cultureTags: ['en', 'fr', 'de', 'es', 'pt'],
      trendStatus: 'acclaimed',
      providers: [{ name: s.webChannel?.name || s.network?.name || 'TVMaze Official', type: 'stream', url: s.officialSite || s.url }],
      sourcePlatform: 'TVMaze',
      sourceId: String(s.id),
      sourceUrl: s.url,
      updatedAt: now,
    };
  }

  if (slug.startsWith('live-ol-')) {
    const workId = slug.replace('live-ol-', '').replace(/[^A-Za-z0-9]/g, '');
    if (!workId) return null;
    interface OlWork {
      title?: string;
      covers?: number[];
      subjects?: string[];
      first_publish_date?: string;
    }
    const w = await fetchJson<OlWork>(`https://openlibrary.org/works/${workId}.json`);
    if (!w?.title) return null;
    const coverId = (w.covers || []).find((c) => c > 0);
    const genres = (w.subjects || ['Literature', 'Book']).slice(0, 3);
    const prof = inferEditorialStats(genres, 'book', 83);
    return {
      slug,
      type: 'book',
      title: w.title,
      year: Number((w.first_publish_date || '2000').match(/\d{4}/)?.[0] || 2000),
      runtimeLabel: 'Book Edition',
      posterUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : '/images/poster-fallback.svg',
      genres,
      creators: ['Open Library Catalog'],
      originCountry: 'GLOBAL',
      worthScore: 84,
      communityScore: 82,
      ...prof,
      regions: ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP'],
      cultureTags: ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'],
      trendStatus: 'acclaimed',
      providers: [{ name: 'Open Library Official', type: 'read', url: `https://openlibrary.org/works/${workId}` }],
      sourcePlatform: 'OpenLibrary',
      sourceId: `/works/${workId}`,
      sourceUrl: `https://openlibrary.org/works/${workId}`,
      updatedAt: now,
    };
  }

  if ((slug.startsWith('live-tmdb-movie-') || slug.startsWith('live-tmdb-tv-')) && tmdbApiKey) {
    const isMovie = slug.startsWith('live-tmdb-movie-');
    const id = Number(slug.replace(isMovie ? 'live-tmdb-movie-' : 'live-tmdb-tv-', ''));
    if (!Number.isFinite(id)) return null;
    const mediaKind = isMovie ? 'movie' : 'tv';
    interface TmdbDetail {
      id: number;
      title?: string;
      name?: string;
      original_title?: string;
      original_name?: string;
      poster_path?: string;
      backdrop_path?: string;
      release_date?: string;
      first_air_date?: string;
      runtime?: number;
      number_of_seasons?: number;
      vote_average?: number;
      adult?: boolean;
      genres?: Array<{ name: string }>;
      origin_country?: string[];
      videos?: { results?: Array<{ site: string; type: string; key: string }> };
    }
    const d = await fetchJson<TmdbDetail>(
      `https://api.themoviedb.org/3/${mediaKind}/${id}?api_key=${tmdbApiKey}&append_to_response=videos`
    );
    if (!d?.poster_path) return null;
    const title = d.title || d.name || `TMDB #${id}`;
    const genres = (d.genres || []).map((g) => g.name);
    const score = Math.round((d.vote_average || 7.4) * 10);
    const prof = inferEditorialStats(genres, isMovie ? 'movie' : 'series', score, d.adult);
    const yt = (d.videos?.results || []).find((v) => v.site === 'YouTube' && v.type === 'Trailer')?.key;
    return {
      slug,
      type: isMovie ? 'movie' : 'series',
      title,
      originalTitle: d.original_title || d.original_name,
      year: Number((d.release_date || d.first_air_date || '2024').slice(0, 4)) || 2024,
      runtimeLabel: isMovie ? `${d.runtime || 118}m` : `${d.number_of_seasons || 1} Seasons`,
      posterUrl: `https://image.tmdb.org/t/p/w780${d.poster_path}`,
      backdropUrl: d.backdrop_path ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}` : undefined,
      trailerYoutubeId: yt,
      genres: genres.length ? genres : ['Drama'],
      creators: ['TMDB Catalog'],
      originCountry: d.origin_country?.[0] || 'US',
      worthScore: Math.min(96, Math.max(70, score + 3)),
      communityScore: score,
      ...prof,
      regions: ['US', 'EG', 'SA', 'ES', 'FR', 'DE', 'BR', 'IN', 'JP'],
      cultureTags: ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'],
      trendStatus: 'rising',
      providers: [{ name: 'TMDB Official Watch', type: 'stream', url: `https://www.themoviedb.org/${mediaKind}/${d.id}/watch` }],
      sourcePlatform: 'TMDB',
      sourceId: String(d.id),
      sourceUrl: `https://www.themoviedb.org/${mediaKind}/${d.id}`,
      updatedAt: now,
    };
  }

  return null;
}

/**
 * Live Multi-API Discovery Search for infinite encyclopedia coverage beyond stored records.
 */
export async function searchLiveApis(query: string, lang: LangCode, tmdbApiKey?: string): Promise<MediaItem[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const now = new Date().toISOString();

  const tasks: Array<Promise<MediaItem[]>> = [
    // AniList live search
    fetchJson<{ data?: { Page?: { media?: Array<{ id: number; title: { english?: string; romaji?: string; native?: string }; coverImage?: { large?: string }; genres?: string[]; averageScore?: number; seasonYear?: number; siteUrl: string }> } } }>(
      'https://graphql.anilist.co',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `query($s:String){ Page(perPage:4){ media(search:$s,type:ANIME,isAdult:false){ id title{english romaji native} coverImage{large} genres averageScore seasonYear siteUrl } } }`,
          variables: { s: clean },
        }),
      }
    ).then((res) =>
      (res?.data?.Page?.media || [])
        .filter((a) => a.coverImage?.large)
        .map((a) => {
          const score = a.averageScore || 78;
          const genres = a.genres?.length ? a.genres : ['Anime'];
          const prof = inferEditorialStats(genres, 'anime', score);
          return {
            slug: `live-anilist-${a.id}`,
            type: 'anime' as const,
            title: a.title.english || a.title.romaji || clean,
            originalTitle: a.title.native,
            year: a.seasonYear || 2024,
            runtimeLabel: 'Anime',
            posterUrl: a.coverImage!.large!,
            genres,
            creators: ['AniList Live'],
            originCountry: 'JP',
            worthScore: Math.min(95, Math.max(70, score)),
            communityScore: score,
            ...prof,
            regions: ['JP', 'US'] as RegionCode[],
            trendStatus: 'acclaimed' as const,
            providers: [{ name: 'AniList Official', type: 'stream' as const, url: a.siteUrl }],
            sourcePlatform: 'AniList' as const,
            sourceUrl: a.siteUrl,
            updatedAt: now,
          };
        })
    ),

    // TVMaze live search
    fetchJson<Array<{ show: { id: number; name: string; premiered?: string; genres?: string[]; rating?: { average?: number }; image?: { medium?: string; original?: string }; url: string } }>>(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(clean)}`
    ).then((arr) =>
      (arr || [])
        .slice(0, 4)
        .filter((r) => r.show?.image?.medium)
        .map((r) => {
          const s = r.show;
          const score = Math.round((s.rating?.average || 7.4) * 10);
          const genres = s.genres?.length ? s.genres : ['Series'];
          const prof = inferEditorialStats(genres, 'series', score);
          return {
            slug: `live-tvmaze-${s.id}`,
            type: 'series' as const,
            title: s.name,
            year: Number((s.premiered || '2020').slice(0, 4)) || 2020,
            runtimeLabel: 'TV Series',
            posterUrl: s.image!.original || s.image!.medium!,
            genres,
            creators: ['TVMaze Live'],
            originCountry: 'US',
            worthScore: Math.min(95, Math.max(70, score)),
            communityScore: score,
            ...prof,
            regions: ['US'] as RegionCode[],
            trendStatus: 'acclaimed' as const,
            providers: [{ name: 'TVMaze Official', type: 'stream' as const, url: s.url }],
            sourcePlatform: 'TVMaze' as const,
            sourceUrl: s.url,
            updatedAt: now,
          };
        })
    ),

    // Open Library live search
    fetchJson<{ docs?: Array<{ key?: string; title?: string; author_name?: string[]; first_publish_year?: number; cover_i?: number }> }>(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(clean)}&limit=4`
    ).then((res) =>
      (res?.docs || [])
        .filter((d) => d.cover_i && d.key && d.title)
        .map((d) => {
          const workId = d.key!.replace('/works/', '');
          const prof = inferEditorialStats(['Literature', 'Book'], 'book', 82);
          return {
            slug: `live-ol-${workId}`,
            type: 'book' as const,
            title: d.title!,
            year: d.first_publish_year || 2000,
            runtimeLabel: 'Book',
            posterUrl: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
            genres: ['Literature'],
            creators: (d.author_name || ['Author']).slice(0, 1),
            originCountry: 'GLOBAL',
            worthScore: 83,
            communityScore: 82,
            ...prof,
            regions: ['US'] as RegionCode[],
            trendStatus: 'acclaimed' as const,
            providers: [{ name: 'Open Library', type: 'read' as const, url: `https://openlibrary.org${d.key}` }],
            sourcePlatform: 'OpenLibrary' as const,
            sourceUrl: `https://openlibrary.org${d.key}`,
            updatedAt: now,
          };
        })
    ),
  ];

  if (tmdbApiKey) {
    tasks.push(
      fetchJson<{ results?: Array<{ id: number; media_type: string; title?: string; name?: string; poster_path?: string; release_date?: string; first_air_date?: string; vote_average?: number }> }>(
        `https://api.themoviedb.org/3/search/multi?api_key=${tmdbApiKey}&language=${lang}&query=${encodeURIComponent(clean)}`
      ).then((res) =>
        (res?.results || [])
          .filter((x) => (x.media_type === 'movie' || x.media_type === 'tv') && x.poster_path)
          .slice(0, 4)
          .map((x) => {
            const isMovie = x.media_type === 'movie';
            const score = Math.round((x.vote_average || 7.4) * 10);
            const prof = inferEditorialStats(['Cinema'], isMovie ? 'movie' : 'series', score);
            return {
              slug: `live-tmdb-${isMovie ? 'movie' : 'tv'}-${x.id}`,
              type: isMovie ? ('movie' as const) : ('series' as const),
              title: x.title || x.name || clean,
              year: Number((x.release_date || x.first_air_date || '2024').slice(0, 4)) || 2024,
              runtimeLabel: isMovie ? 'Movie' : 'Series',
              posterUrl: `https://image.tmdb.org/t/p/w500${x.poster_path}`,
              genres: [isMovie ? 'Movie' : 'Series'],
              creators: ['TMDB Live'],
              originCountry: 'US',
              worthScore: Math.min(95, Math.max(70, score)),
              communityScore: score,
              ...prof,
              regions: ['US'] as RegionCode[],
              trendStatus: 'rising' as const,
              providers: [{ name: 'TMDB Official', type: 'stream' as const, url: `https://www.themoviedb.org/${x.media_type}/${x.id}` }],
              sourcePlatform: 'TMDB' as const,
              sourceUrl: `https://www.themoviedb.org/${x.media_type}/${x.id}`,
              updatedAt: now,
            };
          })
      )
    );
  }

  const settled = await Promise.all(tasks);
  return settled.flat();
}
