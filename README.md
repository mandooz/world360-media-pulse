# World360 Media Pulse (v2 — 8-Subdomain Live Cultural Media Encyclopedia)

100% Legal, 24/7 Automated Cross-Media Encyclopedia across **Movies, Series, Anime, Video Games & Books** running on **Astro 5 SSR + Cloudflare Pages + Cloudflare D1 + Hourly Cron Worker**.

## 8 Independent Cultural Subdomains
Each subdomain runs as a distinct cultural media portal from a single codebase (`src/config/editions.ts` + `src/middleware.ts`):
- `en.media.world360hub.com` (US/UK/Global)
- `ar.media.world360hub.com` (Egypt, Saudi & Gulf — RTL, Shahid/Watch IT/OSN+ priority)
- `es.media.world360hub.com` (Spain & LatAm)
- `fr.media.world360hub.com` (France & Francophonie)
- `de.media.world360hub.com` (Germany, Austria & Switzerland)
- `pt.media.world360hub.com` (Brazil & Portugal)
- `hi.media.world360hub.com` (India — JioCinema, Hotstar, ZEE5 priority)
- `ja.media.world360hub.com` (Japan — U-NEXT, Crunchyroll priority)

## Key Features & SEO Engine
- **Cross-Media Story DNA Matcher + Viral PNG Taste Card (`/dna`):** Matches Movie + Series + Anime + Game + Book by narrative motifs and 6-axis Emotional Radar.
- **Family-Safe Watch Guide:** Age guidance & spoiler-free family safety meter on every title + `?family=1` filter.
- **Programmatic SEO:** Dynamic sharded `/sitemap.xml` per subdomain, `/similar-to/[slug]`, and `/vs/[slugA]-vs-[slugB]` head-to-head pages with `Schema.org` JSON-LD & cross-subdomain `hreflang`.
- **Hourly 24/7 Worker (`workers/hourly-harvester`):** Paginates TMDB, AniList/Jikan, CheapShark, FreeToGame, TVMaze, and Open Library into Cloudflare D1 every hour without burning Cloudflare Pages builds, then pings IndexNow.

## Deployment Commands (Cloudflare D1 + Pages + Hourly Worker)
```bash
# 1. Authenticate Wrangler once
npx wrangler login

# 2. Create D1 database and apply schema + full seed (1,900+ items)
npx wrangler d1 create world360-media-db
# Paste returned database_id into wrangler.toml and workers/hourly-harvester/wrangler.toml
npx wrangler d1 execute world360-media-db --remote --file=db/schema.sql
npx wrangler d1 execute world360-media-db --remote --file=db/seed.sql

# 3. Deploy the 24/7 Hourly Cron Harvester Worker
cd workers/hourly-harvester
npx wrangler secret put TMDB_API_KEY
npx wrangler deploy
```
Then connect `mandooz/world360-media-pulse` in **Cloudflare Pages** (`npm run build`, output `dist`), bind `DB` (`world360-media-db`), and attach the 8 subdomains under **Custom domains**.
