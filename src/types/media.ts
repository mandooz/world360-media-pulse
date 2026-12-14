export type MediaType = 'movie' | 'series' | 'anime' | 'game' | 'book';

export type LangCode = 'en' | 'ar' | 'es' | 'fr' | 'de' | 'pt' | 'hi' | 'ja';

export type RegionCode = 'US' | 'EG' | 'SA' | 'ES' | 'FR' | 'DE' | 'BR' | 'IN' | 'JP';

export type DnaTrait =
  | 'dystopian-rebellion'
  | 'mind-bending-mystery'
  | 'moral-ambiguity'
  | 'found-family'
  | 'epic-worldbuilding'
  | 'historical-intrigue'
  | 'psychological-thriller'
  | 'redemption-arc'
  | 'cyberpunk-noir'
  | 'cozy-healing'
  | 'underdog-triumph'
  | 'cosmic-awe';

export interface EmotionalProfile {
  suspense: number;
  depth: number;
  action: number;
  heart: number;
  familySafe: number;
  rewatchability: number;
}

export interface WatchProvider {
  name: string;
  type: 'stream' | 'rent' | 'buy' | 'free' | 'play' | 'read';
  url: string;
  regions?: RegionCode[];
  badge?: string;
}

export interface LocalizedCopy {
  title?: string;
  tagline: string;
  verdict: string;
  spoilerFreeHook: string;
}

export interface MediaItem {
  slug: string;
  type: MediaType;
  title: string;
  originalTitle?: string;
  year: number;
  releaseDate?: string;
  runtimeLabel: string;
  posterUrl: string;
  backdropUrl?: string;
  trailerYoutubeId?: string;
  trailerSearchUrl?: string;
  genres: string[];
  creators: string[];
  originCountry: string;
  worthScore: number;
  communityScore: number;
  worthTier: 'must-experience' | 'strong-pick' | 'niche-gem' | 'mood-pick';
  timeVerdict: 'high-return' | 'binge-worthy' | 'slow-reward' | 'quick-hit';
  ageRating?: string;
  familyAdvisory?: string;
  emotions: EmotionalProfile;
  dnaTraits: DnaTrait[];
  pacing: 'slow-burn' | 'balanced' | 'relentless';
  tone: 'dark' | 'bittersweet' | 'uplifting' | 'satirical' | 'epic';
  regions: RegionCode[];
  regionalRank?: Partial<Record<RegionCode, number>>;
  cultureTags?: LangCode[];
  trendStatus: 'rising' | 'peak' | 'acclaimed' | 'deal';
  dealInfo?: {
    salePrice: string;
    normalPrice: string;
    savingsPct: number;
    storeName: string;
  };
  providers: WatchProvider[];
  sourcePlatform: 'TMDB' | 'Jikan' | 'AniList' | 'FreeToGame' | 'CheapShark' | 'OpenLibrary' | 'TVMaze' | 'Editorial';
  sourceId?: string;
  sourceUrl: string;
  updatedAt: string;
  translations?: Partial<Record<LangCode, LocalizedCopy>>;
}
