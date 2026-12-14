import fs from 'node:fs';
import path from 'node:path';
import type {
  DnaTrait,
  EmotionalProfile,
  LangCode,
  LocalizedCopy,
  MediaItem,
  MediaType,
  RegionCode,
} from '@/types/media';

const MEDIA_DIR = path.resolve(process.cwd(), 'src/data/media');

let cachedMedia: MediaItem[] | null = null;

export function getAllMedia(): MediaItem[] {
  if (cachedMedia) return cachedMedia;
  if (!fs.existsSync(MEDIA_DIR)) return [];
  const files = fs.readdirSync(MEDIA_DIR).filter((f) => f.endsWith('.json'));
  const items: MediaItem[] = [];
  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(MEDIA_DIR, file), 'utf8');
      items.push(JSON.parse(raw) as MediaItem);
    } catch {
      // Skip malformed entry gracefully
    }
  }
  items.sort((a, b) => b.worthScore - a.worthScore || b.year - a.year);
  cachedMedia = items;
  return items;
}

export function getMediaBySlug(slug: string): MediaItem | undefined {
  return getAllMedia().find((item) => item.slug === slug);
}

export function getMediaByType(type: MediaType): MediaItem[] {
  return getAllMedia().filter((item) => item.type === type);
}

export function getMediaByRegion(region: RegionCode): MediaItem[] {
  return getAllMedia()
    .filter((item) => item.regions.includes(region))
    .sort((a, b) => {
      const rankA = a.regionalRank?.[region] ?? 999;
      const rankB = b.regionalRank?.[region] ?? 999;
      if (rankA !== rankB) return rankA - rankB;
      return b.worthScore - a.worthScore;
    });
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
  const dist = Math.sqrt(sumSq / keys.length);
  return Math.max(0, 1 - dist);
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

/**
 * Returns the strongest Story DNA match in EACH of the other 4 media types.
 */
export function getCrossMediaDnaMatches(source: MediaItem): DnaMatchResult[] {
  const all = getAllMedia();
  const otherTypes: MediaType[] = (['movie', 'series', 'anime', 'game', 'book'] as MediaType[]).filter(
    (t) => t !== source.type
  );

  const matches: DnaMatchResult[] = [];
  for (const targetType of otherTypes) {
    const candidates = all.filter((item) => item.type === targetType && item.slug !== source.slug);
    let best: DnaMatchResult | null = null;
    for (const candidate of candidates) {
      const { matchPercent, sharedTraits } = computePairDnaScore(source, candidate);
      if (!best || matchPercent > best.matchPercent) {
        best = { item: candidate, matchPercent, sharedTraits };
      }
    }
    if (best) matches.push(best);
  }
  return matches.sort((a, b) => b.matchPercent - a.matchPercent);
}
