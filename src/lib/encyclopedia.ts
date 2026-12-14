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

const GENRE_TRANSLATIONS: Record<string, Partial<Record<LangCode, string>>> = {
  action: { ar: 'أكشن', es: 'Acción', fr: 'Action', de: 'Action', pt: 'Ação', hi: 'एक्शन', ja: 'アクション' },
  adventure: { ar: 'مغامرة', es: 'Aventura', fr: 'Aventure', de: 'Abenteuer', pt: 'Aventura', hi: 'रोमांच', ja: 'アドベンチャー' },
  drama: { ar: 'دراما', es: 'Drama', fr: 'Drame', de: 'Drama', pt: 'Drama', hi: 'ड्रामा', ja: 'ドラマ' },
  comedy: { ar: 'كوميديا', es: 'Comedia', fr: 'Comédie', de: 'Komödie', pt: 'Comédia', hi: 'कॉमेडी', ja: 'コメディ' },
  crime: { ar: 'جريمة', es: 'Crimen', fr: 'Policier', de: 'Krimi', pt: 'Crime', hi: 'क्राइम', ja: 'クライム' },
  thriller: { ar: 'إثارة وتشويق', es: 'Suspense', fr: 'Thriller', de: 'Thriller', pt: 'Suspense', hi: 'थ्रिलर', ja: 'スリラー' },
  mystery: { ar: 'غموض', es: 'Misterio', fr: 'Mystère', de: 'Mystery', pt: 'Mistério', hi: 'रहस्य', ja: 'ミステリー' },
  horror: { ar: 'رعب', es: 'Terror', fr: 'Horreur', de: 'Horror', pt: 'Terror', hi: 'हॉरर', ja: 'ホラー' },
  'sci-fi': { ar: 'خيال علمي', es: 'Ciencia ficción', fr: 'Science-fiction', de: 'Sci-Fi', pt: 'Ficção científica', hi: 'साइंस फिक्शन', ja: 'SF' },
  'science fiction': { ar: 'خيال علمي', es: 'Ciencia ficción', fr: 'Science-fiction', de: 'Science-Fiction', pt: 'Ficção científica', hi: 'साइंस फिक्शन', ja: 'SF' },
  fantasy: { ar: 'فانتازيا', es: 'Fantasía', fr: 'Fantastique', de: 'Fantasy', pt: 'Fantasia', hi: 'फैंटेसी', ja: 'ファンタジー' },
  animation: { ar: 'أنيميشن', es: 'Animación', fr: 'Animation', de: 'Animation', pt: 'Animação', hi: 'एनीमेशन', ja: 'アニメ' },
  anime: { ar: 'أنمي', es: 'Anime', fr: 'Anime', de: 'Anime', pt: 'Anime', hi: 'एनीमे', ja: 'アニメ' },
  romance: { ar: 'رومانسي', es: 'Romance', fr: 'Romance', de: 'Romantik', pt: 'Romance', hi: 'रोमांस', ja: 'ロマンス' },
  family: { ar: 'عائلي', es: 'Familiar', fr: 'Famille', de: 'Familie', pt: 'Família', hi: 'पारिवारिक', ja: 'ファミリー' },
  history: { ar: 'تاريخي', es: 'Historia', fr: 'Historique', de: 'Geschichte', pt: 'História', hi: 'ऐतिहासिक', ja: '歴史' },
  documentary: { ar: 'وثائقي', es: 'Documental', fr: 'Documentaire', de: 'Dokumentation', pt: 'Documentário', hi: 'डॉक्यूमेंट्री', ja: 'ドキュメンタリー' },
  war: { ar: 'حرب', es: 'Bélica', fr: 'Guerre', de: 'Krieg', pt: 'Guerra', hi: 'युद्ध', ja: '戦争' },
  rpg: { ar: 'تقمص أدوار', es: 'Rol (RPG)', fr: 'Jeu de rôle', de: 'Rollenspiel', pt: 'RPG', hi: 'आरपीजी', ja: 'RPG' },
  shooter: { ar: 'تصويب', es: 'Disparos', fr: 'Tir', de: 'Shooter', pt: 'Tiro', hi: 'शूटर', ja: 'シューター' },
  strategy: { ar: 'استراتيجية', es: 'Estrategia', fr: 'Stratégie', de: 'Strategie', pt: 'Estratégia', hi: 'रणनीति', ja: 'ストラテジー' },
  puzzle: { ar: 'ألغاز', es: 'Puzles', fr: 'Réflexion', de: 'Rätsel', pt: 'Quebra-cabeça', hi: 'पहेली', ja: 'パズル' },
  indie: { ar: 'إندي مستقل', es: 'Indie', fr: 'Indépendant', de: 'Indie', pt: 'Indie', hi: 'इंडी', ja: 'インディー' },
  literature: { ar: 'أدب', es: 'Literatura', fr: 'Littérature', de: 'Literatur', pt: 'Literatura', hi: 'साहित्य', ja: '文学' },
  classic: { ar: 'كلاسيكي', es: 'Clásico', fr: 'Classique', de: 'Klassiker', pt: 'Clássico', hi: 'क्लासिक', ja: '名作' },
  fiction: { ar: 'خيال أدبي', es: 'Ficción', fr: 'Fiction', de: 'Belletristik', pt: 'Ficção', hi: 'कथा', ja: 'フィクション' },
  cinema: { ar: 'سينما', es: 'Cine', fr: 'Cinéma', de: 'Kino', pt: 'Cinema', hi: 'सिनेमा', ja: '映画' },
  trending: { ar: 'تريند', es: 'Tendencia', fr: 'Tendance', de: 'Im Trend', pt: 'Em alta', hi: 'ट्रेंडिंग', ja: '注目' },
  'pc game': { ar: 'لعبة كمبيوتر', es: 'Juego PC', fr: 'Jeu PC', de: 'PC-Spiel', pt: 'Jogo de PC', hi: 'पीसी गेम', ja: 'PCゲーム' },
  deal: { ar: 'عرض خاص', es: 'Oferta', fr: 'Bon plan', de: 'Angebot', pt: 'Oferta', hi: 'डील', ja: 'セール' },
};

const VERDICT_PREFIX: Record<LangCode, string> = {
  en: 'Worth Your Time',
  ar: 'يستاهل وقتك',
  es: 'Vale tu tiempo',
  fr: 'Vaut votre temps',
  de: 'Lohnt sich',
  pt: 'Vale seu tempo',
  hi: 'देखने लायक',
  ja: '観る価値あり',
};

function translateGenres(genres: string[], lang: LangCode): string[] {
  if (lang === 'en') return genres;
  return genres.map((g) => {
    const hit = GENRE_TRANSLATIONS[g.trim().toLowerCase()]?.[lang];
    return hit || g;
  });
}

export function getLocalizedCopy(item: MediaItem, lang: LangCode): LocalizedCopy & { displayTitle: string } {
  const tr = item.translations?.[lang];
  const enTr = item.translations?.en;
  const isNative = EDITIONS[lang].nativeCountries.includes(item.originCountry);
  const displayTitle =
    tr?.title ||
    (isNative && item.originalTitle ? item.originalTitle : undefined) ||
    enTr?.title ||
    item.title;

  const localizedGenres = translateGenres(item.genres.slice(0, 3), lang).join(' · ');
  const nativeTagline = localizedGenres ? `${localizedGenres} (${item.year})` : `${item.title} (${item.year})`;
  const nativeVerdict =
    lang === 'en'
      ? `${item.worthScore}/100 ${VERDICT_PREFIX.en}`
      : `${VERDICT_PREFIX[lang]} ${item.worthScore}/100`;

  return {
    displayTitle,
    title: tr?.title || (isNative && item.originalTitle ? item.originalTitle : undefined),
    tagline: tr?.tagline || (lang === 'en' ? enTr?.tagline : undefined) || nativeTagline,
    verdict: tr?.verdict || (lang === 'en' ? enTr?.verdict : undefined) || nativeVerdict,
    spoilerFreeHook:
      tr?.spoilerFreeHook ||
      (lang === 'en' ? enTr?.spoilerFreeHook : undefined) ||
      `${item.runtimeLabel} · ${item.creators.slice(0, 2).join(', ')}`,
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
  if (ed.nativeCountries.includes(item.originCountry)) bonus += 500;
  if (item.cultureTags?.includes(lang) && item.cultureTags.length <= 3) bonus += 250;
  if (item.regions.some((r) => ed.regions.includes(r)) && item.regions.length <= 3) bonus += 150;
  if (item.translations?.[lang]?.title || item.translations?.[lang]?.tagline) bonus += 60;
  return item.worthScore + bonus;
}

const FALLBACK_BY_CULTURE = new Map<LangCode, MediaItem[]>();

function getSortedFallback(lang: LangCode): MediaItem[] {
  const cached = FALLBACK_BY_CULTURE.get(lang);
  if (cached) return cached;
  const scored = FALLBACK_CORPUS.map((item) => ({ item, score: culturalRelevanceScore(item, lang) }));
  scored.sort((a, b) => b.score - a.score || b.item.year - a.item.year);
  const sorted = scored.map((s) => s.item);
  FALLBACK_BY_CULTURE.set(lang, sorted);
  return sorted;
}

function buildCulturalOrderClause(lang: LangCode): { sql: string; orderParams: string[] } {
  const ed = EDITIONS[lang];
  const countriesSql = ed.nativeCountries.map((c) => `'${c}'`).join(', ');
  const primaryRegion = ed.defaultRegion;
  const sql = `ORDER BY (
    (CASE WHEN origin_country IN (${countriesSql}) THEN 500 ELSE 0 END) +
    (CASE WHEN culture_tags_json LIKE ? AND LENGTH(culture_tags_json) <= 24 THEN 250 ELSE 0 END) +
    (CASE WHEN regions_json LIKE ? AND LENGTH(regions_json) <= 24 THEN 150 ELSE 0 END) +
    worth_score
  ) DESC, year DESC`;
  return {
    sql,
    orderParams: [`%"${lang}"%`, `%"${primaryRegion}"%`],
  };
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
  skipCount?: boolean;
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
      const whereParams: unknown[] = [];
      if (opts.type) {
        where.push('type = ?');
        whereParams.push(opts.type);
      }
      if (opts.dealsOnly) {
        where.push('deal_json IS NOT NULL');
      }
      if (opts.region) {
        where.push('regions_json LIKE ?');
        whereParams.push(`%"${opts.region}"%`);
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const useCultural = opts.sort === 'cultural' || !opts.sort;
      let orderSql = 'ORDER BY worth_score DESC, year DESC';
      let orderParams: string[] = [];

      if (opts.sort === 'year') {
        orderSql = 'ORDER BY year DESC, worth_score DESC';
      } else if (useCultural) {
        const built = buildCulturalOrderClause(opts.lang);
        orderSql = built.sql;
        orderParams = built.orderParams;
      }

      const fetchCap = opts.familySafeOnly ? 240 : pageSize;
      const fetchOff = opts.familySafeOnly ? 0 : offset;

      let totalCount = 0;
      if (!opts.skipCount && !opts.familySafeOnly) {
        const countRow = await db
          .prepare(`SELECT COUNT(*) AS cnt FROM media_items ${whereSql}`)
          .bind(...whereParams)
          .first<{ cnt: number }>();
        totalCount = Number(countRow?.cnt || 0);
      }

      const rowsRes = await db
        .prepare(`SELECT * FROM media_items ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
        .bind(...whereParams, ...orderParams, fetchCap, fetchOff)
        .all<DbRow>();

      let items = (rowsRes.results || []).map(rowToItem);
      if (opts.familySafeOnly) {
        items = items.filter((i) => (i.emotions?.familySafe ?? 0) >= 75);
        totalCount = items.length;
        return { items: items.slice(offset, offset + pageSize), total: totalCount };
      }

      if (useCultural) {
        items.sort((a, b) => culturalRelevanceScore(b, opts.lang) - culturalRelevanceScore(a, opts.lang));
      }

      return { items, total: totalCount || items.length };
    } catch {
      // Fall back smoothly to embedded corpus
    }
  }

  const useCultural = opts.sort === 'cultural' || !opts.sort;
  let list = useCultural ? [...getSortedFallback(opts.lang)] : [...FALLBACK_CORPUS];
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

async function getPoolForMatching(db: D1DatabaseLike | null, lang: LangCode = 'en'): Promise<MediaItem[]> {
  if (db) {
    try {
      const built = buildCulturalOrderClause(lang);
      const res = await db
        .prepare(`SELECT * FROM media_items ${built.sql} LIMIT 450`)
        .bind(...built.orderParams)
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
  source: MediaItem,
  lang: LangCode = 'en',
  preloadedPool?: MediaItem[]
): Promise<DnaMatchResult[]> {
  const pool = preloadedPool && preloadedPool.length > 20 ? preloadedPool : await getPoolForMatching(db, lang);
  const ed = EDITIONS[lang];
  const otherTypes: MediaType[] = (['movie', 'series', 'anime', 'game', 'book'] as MediaType[]).filter(
    (t) => t !== source.type
  );

  const matches: DnaMatchResult[] = [];
  for (const targetType of otherTypes) {
    let best: { res: DnaMatchResult; rank: number } | null = null;
    for (const candidate of pool) {
      if (candidate.type !== targetType || candidate.slug === source.slug) continue;
      const { matchPercent, sharedTraits } = computePairDnaScore(source, candidate);
      const cultureTieBreak = ed.nativeCountries.includes(candidate.originCountry) ? 2 : candidate.cultureTags?.includes(lang) ? 1 : 0;
      const rank = matchPercent + cultureTieBreak;
      if (!best || rank > best.rank) {
        best = { res: { item: candidate, matchPercent, sharedTraits }, rank };
      }
    }
    if (best) matches.push(best.res);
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
        .prepare('SELECT * FROM media_items ORDER BY year DESC, updated_at DESC, worth_score DESC LIMIT 90')
        .all<DbRow>();
      if (rows.results?.length) {
        const list = rows.results.map(rowToItem);
        list.sort((a, b) => {
          const aNative = EDITIONS[lang].nativeCountries.includes(a.originCountry) ? 4 : 0;
          const bNative = EDITIONS[lang].nativeCountries.includes(b.originCountry) ? 4 : 0;
          return (b.year + bNative) - (a.year + aNative) || culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang);
        });
        return list.slice(0, 36);
      }
    } catch {}
  }
  const items = [...FALLBACK_CORPUS].sort((a, b) => {
    const aNative = EDITIONS[lang].nativeCountries.includes(a.originCountry) ? 4 : 0;
    const bNative = EDITIONS[lang].nativeCountries.includes(b.originCountry) ? 4 : 0;
    return (b.year + bNative) - (a.year + aNative) || culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang);
  });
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
  pageSize = 1000,
  lang: LangCode = 'en'
): Promise<Array<{ slug: string; updatedAt: string; isNative: boolean }>> {
  const offset = (Math.max(1, page) - 1) * pageSize;
  const ed = EDITIONS[lang];
  if (db) {
    try {
      const built = buildCulturalOrderClause(lang);
      const rows = await db
        .prepare(`SELECT slug, updated_at, origin_country, culture_tags_json FROM media_items ${built.sql} LIMIT ? OFFSET ?`)
        .bind(...built.orderParams, pageSize, offset)
        .all<{ slug: string; updated_at: string; origin_country: string; culture_tags_json?: string | null }>();
      if (rows.results?.length) {
        return rows.results.map((r) => ({
          slug: r.slug,
          updatedAt: r.updated_at,
          isNative: ed.nativeCountries.includes(r.origin_country) || (r.culture_tags_json || '').includes(`"${lang}"`),
        }));
      }
    } catch {}
  }
  const sorted = [...FALLBACK_CORPUS].sort(
    (a, b) => culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang)
  );
  return sorted.slice(offset, offset + pageSize).map((i) => ({
    slug: i.slug,
    updatedAt: i.updatedAt,
    isNative: ed.nativeCountries.includes(i.originCountry) || Boolean(i.cultureTags?.includes(lang) && i.cultureTags.length <= 3),
  }));
}

export interface HomePageBundle {
  showcase: MediaItem[];
  regionalItems: MediaItem[];
  catalogItems: MediaItem[];
  dealsItems: MediaItem[];
  vsPairs: Array<{ a: MediaItem; b: MediaItem; pairSlug: string }>;
  dnaOptions: MediaItem[];
  pool: MediaItem[];
}

export async function getHomePageBundle(
  db: D1DatabaseLike | null,
  lang: LangCode,
  defaultRegion: RegionCode
): Promise<HomePageBundle> {
  const fallbackSorted = getSortedFallback(lang);
  let pool: MediaItem[] = [];
  let dealsItems: MediaItem[] = [];

  if (db) {
    try {
      const built = buildCulturalOrderClause(lang);
      const [mainRes, dealsRes] = await Promise.all([
        db.prepare(`SELECT * FROM media_items ${built.sql} LIMIT 120`).bind(...built.orderParams).all<DbRow>(),
        db.prepare('SELECT * FROM media_items WHERE deal_json IS NOT NULL ORDER BY worth_score DESC LIMIT 6').all<DbRow>(),
      ]);
      if (mainRes.results?.length) {
        pool = mainRes.results.map(rowToItem);
        pool.sort((a, b) => culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang));
      }
      if (dealsRes.results?.length) {
        dealsItems = dealsRes.results.map(rowToItem);
        dealsItems.sort((a, b) => (b.dealInfo?.savingsPct || 0) - (a.dealInfo?.savingsPct || 0));
      }
    } catch {
      // Smooth fallback below
    }
  }

  if (pool.length === 0) {
    pool = fallbackSorted;
  }
  if (dealsItems.length === 0) {
    dealsItems = fallbackSorted.filter((i) => Boolean(i.dealInfo) || i.trendStatus === 'deal').slice(0, 4);
  } else {
    dealsItems = dealsItems.slice(0, 4);
  }

  const types: MediaType[] = ['movie', 'series', 'anime', 'game', 'book'];
  const showcase: MediaItem[] = [];
  for (const t of types) {
    const hit = pool.find((i) => i.type === t) || fallbackSorted.find((i) => i.type === t);
    if (hit) showcase.push(hit);
  }

  const regionalItems = pool.filter((i) => i.regions.includes(defaultRegion)).slice(0, 8);
  const catalogItems = pool.slice(0, 24);
  const dnaOptions = pool.slice(0, 40);

  const vsPairs: Array<{ a: MediaItem; b: MediaItem; pairSlug: string }> = [];
  const sliceForPairs = pool.slice(0, 60);
  for (const t of types) {
    const group = sliceForPairs.filter((i) => i.type === t);
    for (let i = 0; i < Math.min(group.length - 1, 5); i++) {
      const a = group[i];
      const b = group[i + 1];
      if (a && b) vsPairs.push({ a, b, pairSlug: `${a.slug}-vs-${b.slug}` });
    }
  }

  return {
    showcase,
    regionalItems,
    catalogItems,
    dealsItems,
    vsPairs: vsPairs.slice(0, 8),
    dnaOptions,
    pool,
  };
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
