import corpusData from '@/data/corpus.min.json';
import { EDITIONS } from '@/config/editions';
import type { D1DatabaseLike } from '@/env';
import { fetchLiveItemBySlug, searchLiveApis } from '@/lib/live-api';
import type { DnaTrait, EmotionalProfile, LangCode, LocalizedCopy, MediaItem, MediaType, RegionCode } from '@/types/media';

const FALLBACK_CORPUS = corpusData as unknown as MediaItem[];

interface DbRow {
  slug: string;
  type: MediaType;
  title: string;
  original_title?: string | null;
  year: number;
  release_date?: string | null;
  runtime_label: string;
  poster_url: string;
  backdrop_url?: string | null;
  trailer_youtube_id?: string | null;
  trailer_search_url?: string | null;
  genres_json: string;
  creators_json: string;
  origin_country: string;
  worth_score: number;
  community_score: number;
  worth_tier: MediaItem['worthTier'];
  time_verdict: MediaItem['timeVerdict'];
  age_rating?: string | null;
  family_advisory?: string | null;
  emotions_json: string;
  dna_traits_json: string;
  pacing: MediaItem['pacing'];
  tone: MediaItem['tone'];
  regions_json: string;
  regional_rank_json?: string | null;
  culture_tags_json?: string | null;
  trend_status: MediaItem['trendStatus'];
  deal_json?: string | null;
  providers_json: string;
  source_platform: MediaItem['sourcePlatform'];
  source_id?: string | null;
  source_url: string;
  translations_json: string;
  updated_at: string;
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToItem(row: DbRow): MediaItem {
  return {
    slug: row.slug,
    type: row.type,
    title: row.title,
    originalTitle: row.original_title || undefined,
    year: row.year,
    releaseDate: row.release_date || undefined,
    runtimeLabel: row.runtime_label,
    posterUrl: row.poster_url,
    backdropUrl: row.backdrop_url || undefined,
    trailerYoutubeId: row.trailer_youtube_id || undefined,
    trailerSearchUrl: row.trailer_search_url || undefined,
    genres: safeJson<string[]>(row.genres_json, []),
    creators: safeJson<string[]>(row.creators_json, []),
    originCountry: row.origin_country,
    worthScore: row.worth_score,
    communityScore: row.community_score,
    worthTier: row.worth_tier,
    timeVerdict: row.time_verdict,
    ageRating: row.age_rating || undefined,
    familyAdvisory: row.family_advisory || undefined,
    emotions: safeJson<EmotionalProfile>(row.emotions_json, {
      suspense: 70,
      depth: 70,
      action: 60,
      heart: 70,
      familySafe: 70,
      rewatchability: 75,
    }),
    dnaTraits: safeJson<DnaTrait[]>(row.dna_traits_json, []),
    pacing: row.pacing,
    tone: row.tone,
    regions: safeJson<RegionCode[]>(row.regions_json, ['US']),
    regionalRank: safeJson<Partial<Record<RegionCode, number>>>(row.regional_rank_json, {}),
    cultureTags: safeJson<LangCode[]>(row.culture_tags_json, ['en']),
    trendStatus: row.trend_status,
    dealInfo: safeJson<MediaItem['dealInfo'] | undefined>(row.deal_json, undefined),
    providers: safeJson<MediaItem['providers']>(row.providers_json, []),
    sourcePlatform: row.source_platform,
    sourceId: row.source_id || undefined,
    sourceUrl: row.source_url,
    updatedAt: row.updated_at,
    translations: safeJson<MediaItem['translations']>(row.translations_json, {}),
  };
}

export async function upsertMediaToD1(db: D1DatabaseLike | null, item: MediaItem): Promise<void> {
  if (!db) return;
  try {
    const searchText = [
      item.title,
      item.originalTitle || '',
      ...item.creators,
      ...item.genres,
      ...item.dnaTraits,
      ...item.regions,
    ]
      .join(' ')
      .toLowerCase()
      .slice(0, 600);

    await db
      .prepare(
        `INSERT OR REPLACE INTO media_items (
          slug, type, title, original_title, year, release_date, runtime_label, poster_url, backdrop_url,
          trailer_youtube_id, trailer_search_url, genres_json, creators_json, origin_country, worth_score,
          community_score, worth_tier, time_verdict, age_rating, family_advisory, emotions_json, dna_traits_json,
          pacing, tone, regions_json, regional_rank_json, culture_tags_json, trend_status, deal_json, providers_json,
          source_platform, source_id, source_url, translations_json, search_text, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        item.slug,
        item.type,
        item.title,
        item.originalTitle ?? null,
        item.year,
        item.releaseDate ?? null,
        item.runtimeLabel,
        item.posterUrl,
        item.backdropUrl ?? null,
        item.trailerYoutubeId ?? null,
        item.trailerSearchUrl ?? null,
        JSON.stringify(item.genres),
        JSON.stringify(item.creators),
        item.originCountry,
        item.worthScore,
        item.communityScore,
        item.worthTier,
        item.timeVerdict,
        item.ageRating ?? 'PG-13',
        item.familyAdvisory ?? '',
        JSON.stringify(item.emotions),
        JSON.stringify(item.dnaTraits),
        item.pacing,
        item.tone,
        JSON.stringify(item.regions),
        JSON.stringify(item.regionalRank ?? {}),
        JSON.stringify(item.cultureTags ?? ['en']),
        item.trendStatus,
        item.dealInfo ? JSON.stringify(item.dealInfo) : null,
        JSON.stringify(item.providers),
        item.sourcePlatform,
        item.sourceId ?? null,
        item.sourceUrl,
        JSON.stringify(item.translations ?? {}),
        searchText,
        item.updatedAt
      )
      .run();
  } catch {
    // Non-fatal if D1 write fails on read path
  }
}

export function getLocalizedCopy(item: MediaItem, lang: LangCode): LocalizedCopy & { displayTitle: string } {
  const tr = item.translations?.[lang] || item.translations?.en;
  const displayTitle = tr?.title || item.title;
  return {
    displayTitle,
    title: tr?.title,
    tagline: tr?.tagline || `${item.genres.slice(0, 3).join(' · ')} (${item.year})`,
    verdict: tr?.verdict || `${item.worthScore}/100 Worth Your Time`,
    spoilerFreeHook: tr?.spoilerFreeHook || `${item.runtimeLabel} · ${item.creators.slice(0, 2).join(', ')}`,
  };
}

export function prioritizeProvidersForEdition(item: MediaItem, lang: LangCode): MediaItem['providers'] {
  const priority = EDITIONS[lang]?.providerPriority || [];
  return [...item.providers].sort((a, b) => {
    const idxA = priority.findIndex((p) => a.name.toLowerCase().includes(p.toLowerCase()));
    const idxB = priority.findIndex((p) => b.name.toLowerCase().includes(p.toLowerCase()));
    const rankA = idxA === -1 ? 99 : idxA;
    const rankB = idxB === -1 ? 99 : idxB;
    return rankA - rankB;
  });
}

function culturalRelevanceScore(item: MediaItem, lang: LangCode): number {
  const ed = EDITIONS[lang];
  let bonus = 0;
  if (item.regions.some((r) => ed.regions.includes(r))) bonus += 15;
  if (item.cultureTags?.includes(lang)) bonus += 12;
  if (lang === 'ar' && ['EG', 'SA', 'AE', 'LB'].includes(item.originCountry)) bonus += 35;
  if (lang === 'ja' && item.originCountry === 'JP') bonus += 28;
  if (lang === 'hi' && item.originCountry === 'IN') bonus += 32;
  if (lang === 'de' && item.originCountry === 'DE') bonus += 25;
  if (lang === 'fr' && item.originCountry === 'FR') bonus += 25;
  if (lang === 'es' && ['ES', 'MX', 'AR'].includes(item.originCountry)) bonus += 25;
  if (lang === 'pt' && ['BR', 'PT'].includes(item.originCountry)) bonus += 25;
  return item.worthScore + bonus;
}

export interface QueryOptions {
  lang: LangCode;
  type?: MediaType;
  region?: RegionCode;
  familySafeOnly?: boolean;
  dealsOnly?: boolean;
  sort?: 'cultural' | 'worth' | 'year' | 'deals';
  page?: number;
  pageSize?: number;
}

export async function queryMedia(
  db: D1DatabaseLike | null,
  opts: QueryOptions
): Promise<{ items: MediaItem[]; total: number }> {
  const page = Math.max(1, opts.page || 1);
  const pageSize = Math.max(1, Math.min(60, opts.pageSize || 24));
  const offset = (page - 1) * pageSize;

  if (db) {
    try {
      const where: string[] = [];
      const params: unknown[] = [];
      if (opts.type) {
        where.push('type = ?');
        params.push(opts.type);
      }
      if (opts.dealsOnly) {
        where.push('deal_json IS NOT NULL');
      }
      if (opts.region) {
        where.push('regions_json LIKE ?');
        params.push(`%"${opts.region}"%`);
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const orderSql =
        opts.sort === 'year'
          ? 'ORDER BY year DESC, worth_score DESC'
          : 'ORDER BY worth_score DESC, year DESC';

      // Fetch a wider slice when familySafe or cultural ranking applies, then paginate cleanly
      const fetchCap = opts.familySafeOnly || opts.sort === 'cultural' ? 240 : pageSize;
      const fetchOff = opts.familySafeOnly || opts.sort === 'cultural' ? 0 : offset;

      const countRow = await db
        .prepare(`SELECT COUNT(*) AS cnt FROM media_items ${whereSql}`)
        .bind(...params)
        .first<{ cnt: number }>();

      const rowsRes = await db
        .prepare(`SELECT * FROM media_items ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
        .bind(...params, fetchCap, fetchOff)
        .all<DbRow>();

      let items = (rowsRes.results || []).map(rowToItem);
      if (opts.familySafeOnly) {
        items = items.filter((i) => (i.emotions?.familySafe ?? 0) >= 75);
      }
      if (opts.sort === 'cultural' || !opts.sort) {
        items.sort((a, b) => culturalRelevanceScore(b, opts.lang) - culturalRelevanceScore(a, opts.lang));
      }

      if (opts.familySafeOnly || opts.sort === 'cultural') {
        const total = opts.familySafeOnly ? items.length : countRow?.cnt || items.length;
        return { items: items.slice(offset, offset + pageSize), total };
      }

      return { items, total: countRow?.cnt || items.length };
    } catch {
      // Fall back smoothly to embedded corpus
    }
  }

  let list = [...FALLBACK_CORPUS];
  if (opts.type) list = list.filter((i) => i.type === opts.type);
  if (opts.dealsOnly) list = list.filter((i) => Boolean(i.dealInfo) || i.trendStatus === 'deal');
  if (opts.region) {
    const reg = opts.region;
    list = list.filter((i) => i.regions.includes(reg));
  }
  if (opts.familySafeOnly) list = list.filter((i) => (i.emotions?.familySafe ?? 0) >= 75);

  if (opts.sort === 'year') {
    list.sort((a, b) => b.year - a.year || b.worthScore - a.worthScore);
  } else if (opts.sort === 'worth') {
    list.sort((a, b) => b.worthScore - a.worthScore || b.year - a.year);
  } else if (opts.sort === 'deals') {
    list.sort((a, b) => (b.dealInfo?.savingsPct || 0) - (a.dealInfo?.savingsPct || 0) || b.worthScore - a.worthScore);
  } else {
    list.sort((a, b) => culturalRelevanceScore(b, opts.lang) - culturalRelevanceScore(a, opts.lang));
  }

  const total = list.length;
  return { items: list.slice(offset, offset + pageSize), total };
}

export async function getMediaBySlug(
  db: D1DatabaseLike | null,
  slug: string,
  tmdbApiKey?: string
): Promise<MediaItem | null> {
  if (db) {
    try {
      const row = await db.prepare('SELECT * FROM media_items WHERE slug = ? LIMIT 1').bind(slug).first<DbRow>();
      if (row) return rowToItem(row);
    } catch {
      // Ignore and continue to fallback
    }
  }

  const localHit = FALLBACK_CORPUS.find((i) => i.slug === slug);
  if (localHit) return localHit;

  if (slug.startsWith('live-')) {
    const liveItem = await fetchLiveItemBySlug(slug, tmdbApiKey);
    if (liveItem) {
      await upsertMediaToD1(db, liveItem);
      return liveItem;
    }
  }
  return null;
}

export async function searchEncyclopedia(
  db: D1DatabaseLike | null,
  query: string,
  lang: LangCode,
  limit = 24,
  includeLive = true,
  tmdbApiKey?: string
): Promise<MediaItem[]> {
  const clean = query.trim().toLowerCase();
  if (!clean) {
    const top = await queryMedia(db, { lang, sort: 'cultural', page: 1, pageSize: limit });
    return top.items;
  }

  let storedMatches: MediaItem[] = [];
  if (db) {
    try {
      const rows = await db
        .prepare('SELECT * FROM media_items WHERE search_text LIKE ? ORDER BY worth_score DESC LIMIT ?')
        .bind(`%${clean}%`, limit)
        .all<DbRow>();
      storedMatches = (rows.results || []).map(rowToItem);
    } catch {
      storedMatches = [];
    }
  }

  if (storedMatches.length === 0) {
    storedMatches = FALLBACK_CORPUS.filter((item) => {
      const copy = getLocalizedCopy(item, lang);
      const hay = [
        item.title,
        item.originalTitle || '',
        copy.displayTitle,
        copy.tagline,
        ...item.creators,
        ...item.genres,
        ...item.dnaTraits,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(clean);
    }).slice(0, limit);
  }

  if (!includeLive || storedMatches.length >= 12) {
    return storedMatches.slice(0, limit);
  }

  const liveHits = await searchLiveApis(clean, lang, tmdbApiKey);
  const seen = new Set(storedMatches.map((m) => m.title.toLowerCase()));
  const merged = [...storedMatches];
  for (const h of liveHits) {
    if (!seen.has(h.title.toLowerCase())) {
      seen.add(h.title.toLowerCase());
      merged.push(h);
    }
  }
  return merged.slice(0, limit);
}

function emotionSimilarity(a: EmotionalProfile, b: EmotionalProfile): number {
  const keys: Array<keyof EmotionalProfile> = [
    'suspense',
    'depth',
    'action',
    'heart',
    'familySafe',
    'rewatchability',
  ];
  let sumSq = 0;
  for (const k of keys) {
    const diff = (a[k] - b[k]) / 100;
    sumSq += diff * diff;
  }
  return Math.max(0, 1 - Math.sqrt(sumSq / keys.length));
}

export interface DnaMatchResult {
  item: MediaItem;
  matchPercent: number;
  sharedTraits: DnaTrait[];
}

export function computePairDnaScore(
  source: MediaItem,
  candidate: MediaItem
): { matchPercent: number; sharedTraits: DnaTrait[] } {
  const setA = new Set(source.dnaTraits);
  const sharedTraits = candidate.dnaTraits.filter((t) => setA.has(t));
  const unionSize = new Set([...source.dnaTraits, ...candidate.dnaTraits]).size || 1;
  const traitJaccard = sharedTraits.length / unionSize;
  const emoSim = emotionSimilarity(source.emotions, candidate.emotions);
  const toneBonus = source.tone === candidate.tone ? 0.12 : 0;
  const pacingBonus = source.pacing === candidate.pacing ? 0.08 : 0;
  const rawScore = traitJaccard * 0.52 + emoSim * 0.34 + toneBonus + pacingBonus;
  const normalized = Math.round(Math.min(99, Math.max(58, 52 + rawScore * 52)));
  return { matchPercent: normalized, sharedTraits };
}

async function getPoolForMatching(db: D1DatabaseLike | null): Promise<MediaItem[]> {
  if (db) {
    try {
      const res = await db
        .prepare('SELECT * FROM media_items ORDER BY worth_score DESC LIMIT 450')
        .all<DbRow>();
      if (res.results && res.results.length > 20) {
        return res.results.map(rowToItem);
      }
    } catch {
      // Fallback
    }
  }
  return FALLBACK_CORPUS;
}

export async function getCrossMediaDnaMatches(
  db: D1DatabaseLike | null,
  source: MediaItem
): Promise<DnaMatchResult[]> {
  const pool = await getPoolForMatching(db);
  const otherTypes: MediaType[] = (['movie', 'series', 'anime', 'game', 'book'] as MediaType[]).filter(
    (t) => t !== source.type
  );

  const matches: DnaMatchResult[] = [];
  for (const targetType of otherTypes) {
    let best: DnaMatchResult | null = null;
    for (const candidate of pool) {
      if (candidate.type !== targetType || candidate.slug === source.slug) continue;
      const { matchPercent, sharedTraits } = computePairDnaScore(source, candidate);
      if (!best || matchPercent > best.matchPercent) {
        best = { item: candidate, matchPercent, sharedTraits };
      }
    }
    if (best) matches.push(best);
  }
  return matches.sort((a, b) => b.matchPercent - a.matchPercent);
}

export async function matchBySourceOrTraits(
  db: D1DatabaseLike | null,
  sourceSlug: string | null,
  traits: DnaTrait[]
): Promise<DnaMatchResult[]> {
  const pool = await getPoolForMatching(db);
  const source = sourceSlug ? pool.find((i) => i.slug === sourceSlug) || null : null;
  const types: MediaType[] = ['movie', 'series', 'anime', 'game', 'book'];
  const targetTypes = source && traits.length === 0 ? types.filter((t) => t !== source.type) : types;
  const refTraits = traits.length > 0 ? traits : source?.dnaTraits || ['epic-worldbuilding'];

  const out: DnaMatchResult[] = [];
  for (const t of targetTypes) {
    let best: DnaMatchResult | null = null;
    for (const cand of pool) {
      if (cand.type !== t) continue;
      if (source && traits.length === 0 && cand.slug === source.slug) continue;
      const setA = new Set(refTraits);
      const sharedTraits = cand.dnaTraits.filter((x) => setA.has(x));
      const union = new Set([...refTraits, ...cand.dnaTraits]).size || 1;
      const jac = sharedTraits.length / union;
      const emoSim = source ? emotionSimilarity(source.emotions, cand.emotions) : cand.worthScore / 100;
      const toneBonus = source && source.tone === cand.tone ? 0.12 : 0;
      const raw = jac * 0.54 + emoSim * 0.34 + toneBonus;
      const matchPercent = Math.round(Math.min(99, Math.max(58, 52 + raw * 52)));
      if (!best || matchPercent > best.matchPercent) {
        best = { item: cand, matchPercent, sharedTraits };
      }
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.matchPercent - a.matchPercent);
}

export async function getSimilarItems(
  db: D1DatabaseLike | null,
  source: MediaItem,
  limit = 12
): Promise<DnaMatchResult[]> {
  const pool = await getPoolForMatching(db);
  const scored: DnaMatchResult[] = [];
  for (const cand of pool) {
    if (cand.slug === source.slug) continue;
    const { matchPercent, sharedTraits } = computePairDnaScore(source, cand);
    scored.push({ item: cand, matchPercent, sharedTraits });
  }
  return scored.sort((a, b) => b.matchPercent - a.matchPercent).slice(0, limit);
}

export async function getDnaSelectorOptions(db: D1DatabaseLike | null, lang: LangCode): Promise<MediaItem[]> {
  const res = await queryMedia(db, { lang, sort: 'cultural', page: 1, pageSize: 80 });
  return res.items;
}

export async function getTodayPulse(db: D1DatabaseLike | null, lang: LangCode): Promise<MediaItem[]> {
  if (db) {
    try {
      const rows = await db
        .prepare('SELECT * FROM media_items ORDER BY year DESC, updated_at DESC, worth_score DESC LIMIT 36')
        .all<DbRow>();
      if (rows.results?.length) {
        return rows.results.map(rowToItem);
      }
    } catch {}
  }
  const items = [...FALLBACK_CORPUS].sort((a, b) => b.year - a.year || culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang));
  return items.slice(0, 36);
}

export async function getCatalogCounts(db: D1DatabaseLike | null): Promise<{
  total: number;
  byType: Record<MediaType, number>;
  usingD1: boolean;
}> {
  if (db) {
    try {
      const rows = await db
        .prepare('SELECT type, COUNT(*) AS cnt FROM media_items GROUP BY type')
        .all<{ type: MediaType; cnt: number }>();
      if (rows.results?.length) {
        const byType: Record<MediaType, number> = { movie: 0, series: 0, anime: 0, game: 0, book: 0 };
        let total = 0;
        for (const r of rows.results) {
          byType[r.type] = Number(r.cnt || 0);
          total += Number(r.cnt || 0);
        }
        return { total, byType, usingD1: true };
      }
    } catch {}
  }

  const byType: Record<MediaType, number> = { movie: 0, series: 0, anime: 0, game: 0, book: 0 };
  for (const item of FALLBACK_CORPUS) {
    byType[item.type]++;
  }
  return { total: FALLBACK_CORPUS.length, byType, usingD1: false };
}

export async function getSitemapMediaSlugs(
  db: D1DatabaseLike | null,
  page: number,
  pageSize = 1000
): Promise<Array<{ slug: string; updatedAt: string }>> {
  const offset = (Math.max(1, page) - 1) * pageSize;
  if (db) {
    try {
      const rows = await db
        .prepare('SELECT slug, updated_at FROM media_items ORDER BY worth_score DESC LIMIT ? OFFSET ?')
        .bind(pageSize, offset)
        .all<{ slug: string; updated_at: string }>();
      if (rows.results?.length) {
        return rows.results.map((r) => ({ slug: r.slug, updatedAt: r.updated_at }));
      }
    } catch {}
  }
  return FALLBACK_CORPUS.slice(offset, offset + pageSize).map((i) => ({
    slug: i.slug,
    updatedAt: i.updatedAt,
  }));
}

export async function getTopComparisonPairs(
  db: D1DatabaseLike | null,
  lang: LangCode,
  limit = 24
): Promise<Array<{ a: MediaItem; b: MediaItem; pairSlug: string }>> {
  const pool = (await queryMedia(db, { lang, sort: 'cultural', page: 1, pageSize: 40 })).items;
  const pairs: Array<{ a: MediaItem; b: MediaItem; pairSlug: string }> = [];
  const types: MediaType[] = ['movie', 'series', 'anime', 'game', 'book'];
  for (const t of types) {
    const group = pool.filter((i) => i.type === t);
    for (let i = 0; i < Math.min(group.length - 1, 5); i++) {
      const a = group[i];
      const b = group[i + 1];
      if (a && b) {
        pairs.push({ a, b, pairSlug: `${a.slug}-vs-${b.slug}` });
      }
    }
  }
  return pairs.slice(0, limit);
}
