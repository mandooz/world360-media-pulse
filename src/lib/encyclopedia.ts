import corpusData from '@/data/corpus.min.json';
import { EDITIONS, SUPPORTED_LANGS } from '@/config/editions';
import type { D1DatabaseLike, KVNamespaceLike } from '@/env';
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
  if (ed.nativeCountries.includes(item.originCountry)) bonus += 420;
  if (item.cultureTags?.includes(lang) && item.cultureTags.length <= 3) bonus += 210;
  if (item.regions.some((r) => ed.regions.includes(r)) && item.regions.length <= 3) bonus += 120;
  if (item.translations?.[lang]?.title || item.translations?.[lang]?.tagline) bonus += 75;
  // Recency boost so 2025-2026 releases surface ahead of decades-old classics
  if (item.year >= 2026) bonus += 240;
  else if (item.year === 2025) bonus += 165;
  else if (item.year === 2024) bonus += 80;
  else if (item.year < 2015) bonus -= 40;
  if (item.trendStatus === 'rising' || item.trendStatus === 'deal') bonus += 60;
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

const ALL_TYPES: MediaType[] = ['movie', 'series', 'anime', 'game', 'book'];
const MEM_CACHE = new Map<string, { value: unknown; expiresAt: number }>();
let d1CooldownUntil = 0;

function isD1Available(db: D1DatabaseLike | null): db is D1DatabaseLike {
  return Boolean(db) && Date.now() >= d1CooldownUntil;
}

export function isD1Degraded(db: D1DatabaseLike | null): boolean {
  return Boolean(db) && Date.now() < d1CooldownUntil;
}

function isTrivialTagline(tagline: string, title: string, year: number): boolean {
  const clean = tagline.trim().toLowerCase();
  if (!clean) return true;
  if (clean === `${title.trim().toLowerCase()} (${year})`) return true;
  if (/^[a-z\s·]+ \(\d{4}\)$/.test(clean) && clean.length < 36) return true;
  if (/\bby author\.?$/i.test(clean) && clean.length < 40) return true;
  return false;
}

/**
 * Quality gate to prevent Thin / Scaled Content across the 8 language subdomains.
 * Only allows indexing on a language subdomain when the item has genuine localized copy
 * for that language (not an untranslated 1-line fallback stub).
 */
export function isIndexableForLang(item: MediaItem, lang: LangCode): boolean {
  if (!item || !item.slug || !item.title || !item.posterUrl) return false;
  if (item.title.length > 90) return false;

  const tr = item.translations?.[lang];
  const tagline = (tr?.tagline || '').trim();
  const hasRealLocalizedTagline =
    tagline.length >= 36 && !isTrivialTagline(tagline, tr?.title || item.title, item.year);

  if (lang === 'en') {
    if (hasRealLocalizedTagline) return true;
    const isNativeEn = EDITIONS.en.nativeCountries.includes(item.originCountry);
    return isNativeEn && tagline.length >= 28 && !isTrivialTagline(tagline, item.title, item.year);
  }

  if (hasRealLocalizedTagline) return true;

  const isNativeCulture = EDITIONS[lang].nativeCountries.includes(item.originCountry);
  return isNativeCulture && tagline.length >= 24 && !isTrivialTagline(tagline, tr?.title || item.title, item.year);
}

export function getIndexableLangsForItem(item: MediaItem): LangCode[] {
  return SUPPORTED_LANGS.filter((code) => isIndexableForLang(item, code));
}

export function isValidComparisonPair(a: MediaItem, b: MediaItem, lang: LangCode): boolean {
  if (!a || !b || a.slug === b.slug) return false;
  if (a.type !== b.type) return false;
  if (a.worthScore < 78 || b.worthScore < 78) return false;
  if (!isIndexableForLang(a, lang) || !isIndexableForLang(b, lang)) return false;
  const genresA = new Set(a.genres.map((g) => g.toLowerCase()));
  const traitsA = new Set(a.dnaTraits);
  const sharesGenre = b.genres.some((g) => genresA.has(g.toLowerCase()));
  const sharesTrait = b.dnaTraits.some((t) => traitsA.has(t));
  return sharesGenre || sharesTrait;
}

function noteD1Failure(err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (/7500|limit|quota/i.test(msg)) {
    d1CooldownUntil = Date.now() + 5 * 60_000;
  }
}

function memGet<T>(key: string): T | null {
  const hit = MEM_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    MEM_CACHE.delete(key);
    return null;
  }
  return hit.value as T;
}

function memSet<T>(key: string, value: T, ttlMs: number): void {
  if (MEM_CACHE.size > 80) {
    const firstKey = MEM_CACHE.keys().next().value;
    if (firstKey) MEM_CACHE.delete(firstKey);
  }
  MEM_CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function kvGetSafe<T>(kv: KVNamespaceLike | null | undefined, key: string): Promise<T | null> {
  if (!kv) return null;
  try {
    return await kv.get<T>(key, 'json');
  } catch {
    return null;
  }
}

async function kvPutSafe(
  kv: KVNamespaceLike | null | undefined,
  key: string,
  value: unknown,
  expirationTtl: number
): Promise<void> {
  if (!kv) return;
  try {
    await kv.put(key, JSON.stringify(value), { expirationTtl });
  } catch {
    // Non-fatal
  }
}

/**
 * Builds a culturally ranked pool using ONLY indexed D1 queries (zero full table scans):
 * - Native countries via idx_media_country_worth (<=60 rows)
 * - Top items per medium via idx_media_type_worth (24 * 5 = <=120 rows)
 * Cached in memory (10m) and Cloudflare KV (1h) so hot traffic reads 0 D1 rows.
 */
async function fetchIndexedCulturalPool(
  db: D1DatabaseLike | null,
  lang: LangCode,
  kv?: KVNamespaceLike | null
): Promise<MediaItem[]> {
  const cacheKey = `v5:pool:${lang}`;
  const memHit = memGet<MediaItem[]>(cacheKey);
  if (memHit && memHit.length > 0) return memHit;

  const kvHit = await kvGetSafe<MediaItem[]>(kv, cacheKey);
  if (kvHit && kvHit.length > 0) {
    memSet(cacheKey, kvHit, 10 * 60_000);
    return kvHit;
  }

  if (isD1Available(db)) {
    try {
      const ed = EDITIONS[lang];
      const placeholders = ed.nativeCountries.map(() => '?').join(', ');
      const [nativeRes, recentRes, ...typeRes] = await Promise.all([
        db
          .prepare(`SELECT * FROM media_items WHERE origin_country IN (${placeholders}) ORDER BY worth_score DESC LIMIT 50`)
          .bind(...ed.nativeCountries)
          .all<DbRow>(),
        db
          .prepare('SELECT * FROM media_items WHERE year >= 2025 ORDER BY year DESC, worth_score DESC LIMIT 60')
          .all<DbRow>(),
        ...ALL_TYPES.map((t) =>
          db
            .prepare('SELECT * FROM media_items WHERE type = ? ORDER BY year DESC, worth_score DESC LIMIT 20')
            .bind(t)
            .all<DbRow>()
        ),
        ...ALL_TYPES.map((t) =>
          db
            .prepare('SELECT * FROM media_items WHERE type = ? ORDER BY worth_score DESC LIMIT 12')
            .bind(t)
            .all<DbRow>()
        ),
      ]);

      const seen = new Set<string>();
      const merged: MediaItem[] = [];
      const allRows = [
        ...(recentRes.results || []),
        ...(nativeRes.results || []),
        ...typeRes.flatMap((r) => r.results || []),
      ];
      for (const row of allRows) {
        if (seen.has(row.slug)) continue;
        seen.add(row.slug);
        merged.push(rowToItem(row));
      }

      if (merged.length > 0) {
        merged.sort((a, b) => culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang) || b.year - a.year);
        memSet(cacheKey, merged, 10 * 60_000);
        await kvPutSafe(kv, cacheKey, merged, 1800);
        return merged;
      }
    } catch (err) {
      noteD1Failure(err);
    }
  }

  return getSortedFallback(lang);
}

async function fetchIndexedDeals(
  db: D1DatabaseLike | null,
  limit = 24,
  offset = 0,
  kv?: KVNamespaceLike | null
): Promise<MediaItem[]> {
  const cacheKey = offset === 0 && limit <= 24 ? 'v3:deals:top' : '';
  if (cacheKey) {
    const memHit = memGet<MediaItem[]>(cacheKey);
    if (memHit && memHit.length > 0) return memHit.slice(0, limit);
    const kvHit = await kvGetSafe<MediaItem[]>(kv, cacheKey);
    if (kvHit && kvHit.length > 0) {
      memSet(cacheKey, kvHit, 10 * 60_000);
      return kvHit.slice(0, limit);
    }
  }

  if (isD1Available(db)) {
    try {
      const fetchLimit = cacheKey ? 24 : limit;
      const res = await db
        .prepare("SELECT * FROM media_items WHERE trend_status = 'deal' ORDER BY worth_score DESC LIMIT ? OFFSET ?")
        .bind(fetchLimit, offset)
        .all<DbRow>();
      if (res.results?.length) {
        const items = res.results.map(rowToItem);
        items.sort((a, b) => (b.dealInfo?.savingsPct || 0) - (a.dealInfo?.savingsPct || 0) || b.worthScore - a.worthScore);
        if (cacheKey) {
          memSet(cacheKey, items, 10 * 60_000);
          await kvPutSafe(kv, cacheKey, items, 3600);
        }
        return items.slice(0, limit);
      }
    } catch (err) {
      noteD1Failure(err);
    }
  }

  const fb = FALLBACK_CORPUS.filter((i) => Boolean(i.dealInfo) || i.trendStatus === 'deal').sort(
    (a, b) => (b.dealInfo?.savingsPct || 0) - (a.dealInfo?.savingsPct || 0) || b.worthScore - a.worthScore
  );
  return fb.slice(offset, offset + limit);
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
  opts: QueryOptions,
  kv?: KVNamespaceLike | null
): Promise<{ items: MediaItem[]; total: number }> {
  const page = Math.max(1, opts.page || 1);
  const pageSize = Math.max(1, Math.min(60, opts.pageSize || 24));
  const offset = (page - 1) * pageSize;

  // 1. Deals path — strictly indexed via idx_media_trend_worth
  if (opts.dealsOnly) {
    const deals = await fetchIndexedDeals(db, pageSize, offset, kv);
    const total = offset + deals.length + (deals.length === pageSize ? pageSize : 0);
    return { items: deals, total: Math.max(deals.length, total) };
  }

  // 2. Region path — strictly indexed via idx_media_country_worth + cached pool (no LIKE full scan)
  if (opts.region) {
    const reg = opts.region;
    const cacheKey = `v3:region:${opts.lang}:${reg}`;
    let regionalPool = memGet<MediaItem[]>(cacheKey) || (await kvGetSafe<MediaItem[]>(kv, cacheKey));
    if (!regionalPool || regionalPool.length === 0) {
      const seen = new Set<string>();
      const collected: MediaItem[] = [];
      if (isD1Available(db)) {
        try {
          const directRes = await db
            .prepare('SELECT * FROM media_items WHERE origin_country = ? ORDER BY worth_score DESC LIMIT 60')
            .bind(reg)
            .all<DbRow>();
          for (const r of directRes.results || []) {
            seen.add(r.slug);
            collected.push(rowToItem(r));
          }
        } catch (err) {
          noteD1Failure(err);
        }
      }
      const culturalPool = await fetchIndexedCulturalPool(db, opts.lang, kv);
      for (const item of culturalPool) {
        if (!seen.has(item.slug) && (item.originCountry === reg || item.regions.includes(reg))) {
          seen.add(item.slug);
          collected.push(item);
        }
      }
      if (collected.length > 0) {
        collected.sort((a, b) => culturalRelevanceScore(b, opts.lang) - culturalRelevanceScore(a, opts.lang));
        memSet(cacheKey, collected, 10 * 60_000);
        if (isD1Available(db)) await kvPutSafe(kv, cacheKey, collected, 3600);
        regionalPool = collected;
      }
    }
    if (regionalPool && regionalPool.length > 0) {
      let list = opts.type ? regionalPool.filter((i) => i.type === opts.type) : regionalPool;
      if (opts.familySafeOnly) list = list.filter((i) => (i.emotions?.familySafe ?? 0) >= 75);
      return { items: list.slice(offset, offset + pageSize), total: list.length };
    }
  }

  // 3. Medium category path — strictly indexed via idx_media_type_worth + idx_media_country_worth
  if (opts.type && isD1Available(db)) {
    try {
      const counts = await getCatalogCounts(db, kv);
      const totalForType = counts.byType[opts.type] || 0;
      const useCultural = opts.sort === 'cultural' || !opts.sort;
      const fetchCap = opts.familySafeOnly ? 120 : pageSize;
      const fetchOff = opts.familySafeOnly ? 0 : offset;

      const queries: Array<Promise<{ results?: DbRow[] }>> = [
        db
          .prepare(
            opts.sort === 'worth'
              ? 'SELECT * FROM media_items WHERE type = ? ORDER BY worth_score DESC LIMIT ? OFFSET ?'
              : 'SELECT * FROM media_items WHERE type = ? ORDER BY year DESC, worth_score DESC LIMIT ? OFFSET ?'
          )
          .bind(opts.type, fetchCap, fetchOff)
          .all<DbRow>(),
      ];

      if (useCultural && page === 1) {
        const ed = EDITIONS[opts.lang];
        const placeholders = ed.nativeCountries.map(() => '?').join(', ');
        queries.unshift(
          db
            .prepare(`SELECT * FROM media_items WHERE origin_country IN (${placeholders}) ORDER BY worth_score DESC LIMIT 50`)
            .bind(...ed.nativeCountries)
            .all<DbRow>()
        );
        queries.push(
          db
            .prepare('SELECT * FROM media_items WHERE type = ? ORDER BY worth_score DESC LIMIT 16')
            .bind(opts.type)
            .all<DbRow>()
        );
      }

      const settled = await Promise.all(queries);
      const seen = new Set<string>();
      let items: MediaItem[] = [];
      for (const res of settled) {
        for (const r of res.results || []) {
          if (r.type !== opts.type || seen.has(r.slug)) continue;
          seen.add(r.slug);
          items.push(rowToItem(r));
        }
      }

      if (items.length > 0) {
        if (opts.familySafeOnly) {
          items = items.filter((i) => (i.emotions?.familySafe ?? 0) >= 75);
          return { items: items.slice(offset, offset + pageSize), total: items.length };
        }
        if (opts.sort === 'year') {
          items.sort((a, b) => b.year - a.year || b.worthScore - a.worthScore);
        } else if (useCultural) {
          items.sort((a, b) => culturalRelevanceScore(b, opts.lang) - culturalRelevanceScore(a, opts.lang) || b.year - a.year);
        }
        return { items: items.slice(0, pageSize), total: totalForType || items.length };
      }
    } catch (err) {
      noteD1Failure(err);
    }
  }

  // 4. General catalog path — reuse cached indexed cultural pool (0 D1 reads when warm!)
  if (!opts.type) {
    const pool = await fetchIndexedCulturalPool(db, opts.lang, kv);
    let list = [...pool];
    if (opts.familySafeOnly) list = list.filter((i) => (i.emotions?.familySafe ?? 0) >= 75);
    if (opts.sort === 'year') {
      list.sort((a, b) => b.year - a.year || b.worthScore - a.worthScore);
    } else if (opts.sort === 'worth') {
      list.sort((a, b) => b.worthScore - a.worthScore || b.year - a.year);
    }
    const counts = opts.skipCount ? null : await getCatalogCounts(db, kv);
    return {
      items: list.slice(offset, offset + pageSize),
      total: opts.familySafeOnly ? list.length : Math.max(list.length, counts?.total || list.length),
    };
  }

  // 5. Fallback corpus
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

export async function lookupMediaBySlug(
  db: D1DatabaseLike | null,
  slug: string,
  tmdbApiKey?: string
): Promise<{ item: MediaItem | null; degraded: boolean }> {
  let d1Failed = Boolean(db) && !isD1Available(db);

  if (isD1Available(db)) {
    try {
      const row = await db.prepare('SELECT * FROM media_items WHERE slug = ? LIMIT 1').bind(slug).first<DbRow>();
      if (row) return { item: rowToItem(row), degraded: false };
    } catch (err) {
      noteD1Failure(err);
      d1Failed = true;
    }
  }

  const localHit = FALLBACK_CORPUS.find((i) => i.slug === slug);
  if (localHit) return { item: localHit, degraded: false };

  if (slug.startsWith('live-')) {
    const liveItem = await fetchLiveItemBySlug(slug, tmdbApiKey);
    if (liveItem) {
      await upsertMediaToD1(db, liveItem);
      return { item: liveItem, degraded: false };
    }
  }
  return { item: null, degraded: d1Failed };
}

export async function getMediaBySlug(
  db: D1DatabaseLike | null,
  slug: string,
  tmdbApiKey?: string
): Promise<MediaItem | null> {
  const res = await lookupMediaBySlug(db, slug, tmdbApiKey);
  return res.item;
}

export async function searchEncyclopedia(
  db: D1DatabaseLike | null,
  query: string,
  lang: LangCode,
  limit = 24,
  includeLive = true,
  tmdbApiKey?: string,
  kv?: KVNamespaceLike | null
): Promise<MediaItem[]> {
  const clean = query.trim().toLowerCase();
  if (!clean) {
    const pool = await fetchIndexedCulturalPool(db, lang, kv);
    return pool.slice(0, limit);
  }

  // Search cached pool + embedded fallback first (0 D1 reads)
  const pool = await fetchIndexedCulturalPool(db, lang, kv);
  const seen = new Set<string>();
  const localPool: MediaItem[] = [];
  for (const item of [...pool, ...FALLBACK_CORPUS]) {
    if (!seen.has(item.slug)) {
      seen.add(item.slug);
      localPool.push(item);
    }
  }

  let storedMatches = localPool
    .filter((item) => {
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
    })
    .slice(0, limit);

  if (storedMatches.length < 6 && clean.length >= 3 && isD1Available(db)) {
    try {
      const rows = await db
        .prepare('SELECT * FROM media_items WHERE search_text LIKE ? ORDER BY worth_score DESC LIMIT ?')
        .bind(`%${clean}%`, limit)
        .all<DbRow>();
      const existing = new Set(storedMatches.map((m) => m.slug));
      for (const r of rows.results || []) {
        if (!existing.has(r.slug)) {
          existing.add(r.slug);
          storedMatches.push(rowToItem(r));
        }
      }
      storedMatches = storedMatches.slice(0, limit);
    } catch (err) {
      noteD1Failure(err);
    }
  }

  if (!includeLive || storedMatches.length >= 12) {
    return storedMatches.slice(0, limit);
  }

  const liveHits = await searchLiveApis(clean, lang, tmdbApiKey);
  const seenTitles = new Set(storedMatches.map((m) => m.title.toLowerCase()));
  const merged = [...storedMatches];
  for (const h of liveHits) {
    if (!seenTitles.has(h.title.toLowerCase())) {
      seenTitles.add(h.title.toLowerCase());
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

async function getPoolForMatching(
  db: D1DatabaseLike | null,
  lang: LangCode = 'en',
  kv?: KVNamespaceLike | null
): Promise<MediaItem[]> {
  return fetchIndexedCulturalPool(db, lang, kv);
}

export async function getCrossMediaDnaMatches(
  db: D1DatabaseLike | null,
  source: MediaItem,
  lang: LangCode = 'en',
  preloadedPool?: MediaItem[],
  kv?: KVNamespaceLike | null
): Promise<DnaMatchResult[]> {
  const pool = preloadedPool && preloadedPool.length > 20 ? preloadedPool : await getPoolForMatching(db, lang, kv);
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
  traits: DnaTrait[],
  lang: LangCode = 'en',
  kv?: KVNamespaceLike | null
): Promise<DnaMatchResult[]> {
  const pool = await getPoolForMatching(db, lang, kv);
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
  limit = 12,
  lang: LangCode = 'en',
  kv?: KVNamespaceLike | null
): Promise<DnaMatchResult[]> {
  const pool = await getPoolForMatching(db, lang, kv);
  const scored: DnaMatchResult[] = [];
  for (const cand of pool) {
    if (cand.slug === source.slug) continue;
    const { matchPercent, sharedTraits } = computePairDnaScore(source, cand);
    scored.push({ item: cand, matchPercent, sharedTraits });
  }
  return scored.sort((a, b) => b.matchPercent - a.matchPercent).slice(0, limit);
}

export async function getDnaSelectorOptions(
  db: D1DatabaseLike | null,
  lang: LangCode,
  kv?: KVNamespaceLike | null
): Promise<MediaItem[]> {
  const pool = await fetchIndexedCulturalPool(db, lang, kv);
  return pool.slice(0, 80);
}

export async function getTodayPulse(
  db: D1DatabaseLike | null,
  lang: LangCode,
  kv?: KVNamespaceLike | null
): Promise<MediaItem[]> {
  const cacheKey = `v3:today:${lang}`;
  const memHit = memGet<MediaItem[]>(cacheKey);
  if (memHit && memHit.length > 0) return memHit;
  const kvHit = await kvGetSafe<MediaItem[]>(kv, cacheKey);
  if (kvHit && kvHit.length > 0) {
    memSet(cacheKey, kvHit, 10 * 60_000);
    return kvHit;
  }

  if (isD1Available(db)) {
    try {
      const rows = await db
        .prepare('SELECT * FROM media_items ORDER BY updated_at DESC LIMIT 90')
        .all<DbRow>();
      if (rows.results?.length) {
        const list = rows.results.map(rowToItem);
        list.sort((a, b) => {
          const aNative = EDITIONS[lang].nativeCountries.includes(a.originCountry) ? 4 : 0;
          const bNative = EDITIONS[lang].nativeCountries.includes(b.originCountry) ? 4 : 0;
          return (b.year + bNative) - (a.year + aNative) || culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang);
        });
        const top = list.slice(0, 36);
        memSet(cacheKey, top, 10 * 60_000);
        await kvPutSafe(kv, cacheKey, top, 3600);
        return top;
      }
    } catch (err) {
      noteD1Failure(err);
    }
  }
  const items = [...FALLBACK_CORPUS].sort((a, b) => {
    const aNative = EDITIONS[lang].nativeCountries.includes(a.originCountry) ? 4 : 0;
    const bNative = EDITIONS[lang].nativeCountries.includes(b.originCountry) ? 4 : 0;
    return (b.year + bNative) - (a.year + aNative) || culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang);
  });
  return items.slice(0, 36);
}

export async function getCatalogCounts(
  db: D1DatabaseLike | null,
  kv?: KVNamespaceLike | null
): Promise<{
  total: number;
  byType: Record<MediaType, number>;
  usingD1: boolean;
}> {
  const cacheKey = 'v3:counts';
  const memHit = memGet<{ total: number; byType: Record<MediaType, number>; usingD1: boolean }>(cacheKey);
  if (memHit) return memHit;
  const kvHit = await kvGetSafe<{ total: number; byType: Record<MediaType, number>; usingD1: boolean }>(kv, cacheKey);
  if (kvHit && kvHit.total > 0) {
    memSet(cacheKey, kvHit, 10 * 60_000);
    return kvHit;
  }

  if (isD1Available(db)) {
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
        const res = { total, byType, usingD1: true };
        memSet(cacheKey, res, 15 * 60_000);
        await kvPutSafe(kv, cacheKey, res, 7200);
        return res;
      }
    } catch (err) {
      noteD1Failure(err);
    }
  }

  const byType: Record<MediaType, number> = { movie: 0, series: 0, anime: 0, game: 0, book: 0 };
  for (const item of FALLBACK_CORPUS) {
    byType[item.type]++;
  }
  return { total: FALLBACK_CORPUS.length, byType, usingD1: false };
}

export interface SitemapMediaEntry {
  slug: string;
  updatedAt: string;
  isNative: boolean;
  indexableLangs: LangCode[];
}

const MAX_SITEMAP_ITEMS_PER_LANG = 1500;

export async function getSitemapMediaSlugs(
  db: D1DatabaseLike | null,
  page: number,
  pageSize = 500,
  lang: LangCode = 'en',
  kv?: KVNamespaceLike | null
): Promise<SitemapMediaEntry[]> {
  const cacheKey = `v4:sitemap:${lang}`;
  let allQualified = memGet<SitemapMediaEntry[]>(cacheKey) || (await kvGetSafe<SitemapMediaEntry[]>(kv, cacheKey));

  if (!allQualified) {
    const ed = EDITIONS[lang];
    const seen = new Set<string>();
    const collected: SitemapMediaEntry[] = [];

    const consider = (item: MediaItem) => {
      if (seen.has(item.slug)) return;
      if (!isIndexableForLang(item, lang)) return;
      seen.add(item.slug);
      collected.push({
        slug: item.slug,
        updatedAt: item.updatedAt,
        isNative:
          ed.nativeCountries.includes(item.originCountry) ||
          Boolean(item.cultureTags?.includes(lang) && item.cultureTags.length <= 3),
        indexableLangs: getIndexableLangsForItem(item),
      });
    };

    // 1. Always include qualified curated fallback items first (guaranteed localized quality)
    const sortedFallback = [...FALLBACK_CORPUS].sort(
      (a, b) => culturalRelevanceScore(b, lang) - culturalRelevanceScore(a, lang)
    );
    for (const item of sortedFallback) {
      consider(item);
      if (collected.length >= MAX_SITEMAP_ITEMS_PER_LANG) break;
    }

    // 2. Add top native/localized D1 items using indexed queries only (no full-table spam)
    if (isD1Available(db) && collected.length < MAX_SITEMAP_ITEMS_PER_LANG) {
      try {
        const placeholders = ed.nativeCountries.map(() => '?').join(', ');
        const [nativeRes, topRes] = await Promise.all([
          db
            .prepare(
              `SELECT * FROM media_items WHERE origin_country IN (${placeholders}) ORDER BY worth_score DESC LIMIT 400`
            )
            .bind(...ed.nativeCountries)
            .all<DbRow>(),
          db
            .prepare('SELECT * FROM media_items ORDER BY worth_score DESC LIMIT 600')
            .all<DbRow>(),
        ]);
        for (const r of [...(nativeRes.results || []), ...(topRes.results || [])]) {
          consider(rowToItem(r));
          if (collected.length >= MAX_SITEMAP_ITEMS_PER_LANG) break;
        }
      } catch (err) {
        noteD1Failure(err);
      }
    }

    allQualified = collected;
    memSet(cacheKey, allQualified, 30 * 60_000);
    await kvPutSafe(kv, cacheKey, allQualified, 7200);
  }

  const offset = (Math.max(1, page) - 1) * pageSize;
  return allQualified.slice(offset, offset + pageSize);
}

export async function getSitemapMediaShardCount(
  db: D1DatabaseLike | null,
  lang: LangCode,
  pageSize = 500,
  kv?: KVNamespaceLike | null
): Promise<number> {
  const firstBatch = await getSitemapMediaSlugs(db, 1, MAX_SITEMAP_ITEMS_PER_LANG, lang, kv);
  return Math.max(1, Math.ceil(firstBatch.length / pageSize));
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
  defaultRegion: RegionCode,
  kv?: KVNamespaceLike | null
): Promise<HomePageBundle> {
  const fallbackSorted = getSortedFallback(lang);
  const [pool, dealsRaw] = await Promise.all([
    fetchIndexedCulturalPool(db, lang, kv),
    fetchIndexedDeals(db, 6, 0, kv),
  ]);

  const dealsItems = dealsRaw.slice(0, 4);
  const types: MediaType[] = ['movie', 'series', 'anime', 'game', 'book'];
  const showcase: MediaItem[] = [];
  for (const t of types) {
    const hit =
      pool.find((i) => i.type === t && i.year >= 2025) ||
      pool.find((i) => i.type === t) ||
      fallbackSorted.find((i) => i.type === t);
    if (hit) showcase.push(hit);
  }

  const regionalItems = pool.filter((i) => i.regions.includes(defaultRegion)).slice(0, 12);
  const catalogItems = pool.slice(0, 36);
  const dnaOptions = pool.slice(0, 40);

  const vsPairs: Array<{ a: MediaItem; b: MediaItem; pairSlug: string }> = [];
  const sliceForPairs = pool.filter((i) => isIndexableForLang(i, lang) && i.worthScore >= 80).slice(0, 60);
  for (const t of types) {
    const group = sliceForPairs.filter((i) => i.type === t);
    for (let i = 0; i < Math.min(group.length - 1, 4); i++) {
      const a = group[i];
      const b = group.slice(i + 1).find((cand) => isValidComparisonPair(a, cand, lang));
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
  limit = 20,
  kv?: KVNamespaceLike | null
): Promise<Array<{ a: MediaItem; b: MediaItem; pairSlug: string; indexableLangs: LangCode[] }>> {
  const pool = (await fetchIndexedCulturalPool(db, lang, kv))
    .filter((i) => isIndexableForLang(i, lang) && i.worthScore >= 80)
    .slice(0, 60);
  const pairs: Array<{ a: MediaItem; b: MediaItem; pairSlug: string; indexableLangs: LangCode[] }> = [];
  const seenPairs = new Set<string>();
  const types: MediaType[] = ['movie', 'series', 'anime', 'game', 'book'];
  for (const t of types) {
    const group = pool.filter((i) => i.type === t);
    for (let i = 0; i < Math.min(group.length - 1, 5); i++) {
      const a = group[i];
      const b = group.slice(i + 1).find((cand) => isValidComparisonPair(a, cand, lang));
      if (a && b) {
        const pairSlug = `${a.slug}-vs-${b.slug}`;
        if (seenPairs.has(pairSlug)) continue;
        seenPairs.add(pairSlug);
        const indexableLangs = SUPPORTED_LANGS.filter((code) => isValidComparisonPair(a, b, code));
        pairs.push({ a, b, pairSlug, indexableLangs });
      }
    }
  }
  return pairs.slice(0, limit);
}
