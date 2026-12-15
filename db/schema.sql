CREATE TABLE IF NOT EXISTS media_items (
  slug TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  original_title TEXT,
  year INTEGER NOT NULL,
  release_date TEXT,
  runtime_label TEXT NOT NULL,
  poster_url TEXT NOT NULL,
  backdrop_url TEXT,
  trailer_youtube_id TEXT,
  trailer_search_url TEXT,
  genres_json TEXT NOT NULL,
  creators_json TEXT NOT NULL,
  origin_country TEXT NOT NULL,
  worth_score INTEGER NOT NULL,
  community_score INTEGER NOT NULL,
  worth_tier TEXT NOT NULL,
  time_verdict TEXT NOT NULL,
  age_rating TEXT DEFAULT 'PG-13',
  family_advisory TEXT,
  emotions_json TEXT NOT NULL,
  dna_traits_json TEXT NOT NULL,
  pacing TEXT NOT NULL,
  tone TEXT NOT NULL,
  regions_json TEXT NOT NULL,
  regional_rank_json TEXT,
  culture_tags_json TEXT,
  trend_status TEXT NOT NULL,
  deal_json TEXT,
  providers_json TEXT NOT NULL,
  source_platform TEXT NOT NULL,
  source_id TEXT,
  source_url TEXT NOT NULL,
  translations_json TEXT NOT NULL,
  search_text TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_media_type_worth ON media_items (type, worth_score DESC);
CREATE INDEX IF NOT EXISTS idx_media_trend_worth ON media_items (trend_status, worth_score DESC);
CREATE INDEX IF NOT EXISTS idx_media_updated ON media_items (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_country_worth ON media_items (origin_country, worth_score DESC);
CREATE INDEX IF NOT EXISTS idx_media_worth ON media_items (worth_score DESC, year DESC);

CREATE TABLE IF NOT EXISTS crawl_state (
  source_key TEXT PRIMARY KEY,
  cursor_page INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  items_ingested INTEGER NOT NULL DEFAULT 0
);
