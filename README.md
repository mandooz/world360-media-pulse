# World360 Media Pulse

100% Legal, Automated Cross-Media Discovery, Story DNA & Regional Trend Platform across **Movies, Series, Anime, Video Games & Books** in **8 Global Languages** (`en`, `ar`, `es`, `fr`, `de`, `pt`, `hi`, `ja`).

## Competitive Features
- **Cross-Media Story DNA Matcher:** Pick any title or narrative traits and match the top Movie + Series + Anime + Game + Book sharing its emotional soul.
- **Regional Trend Radar:** Real-time coverage for `US`, `EG`, `SA`, `ES`, `FR`, `DE`, `BR`, `IN`, `JP`.
- **Worth Your Time? + Spoiler-Free Emotional Radar:** Hexagonal 6-axis mood profile (`Suspense`, `Intellectual Depth`, `Action`, `Heart`, `Family-Safe`, `Rewatchability`) with zero plot spoilers.
- **100% Legal Official Sources:** TMDB API (with seed catalog for global & Arabic cinema), Jikan/AniList API, FreeToGame API, CheapShark API, Open Library API, and TVMaze.

## Multi-Language & Future Subdomain Support
- Path routes: `/en/`, `/ar/`, `/es/`, `/fr/`, `/de/`, `/pt/`, `/hi/`, `/ja/` with complete `hreflang` tags.
- Subdomain-ready via `functions/_middleware.ts`: attach `ar.media.world360hub.com`, `ja.media.world360hub.com`, etc. as custom domains on the same Cloudflare Pages project with zero code changes.

## Setup & Daily Automation
1. Add optional `TMDB_API_KEY` (free from themoviedb.org) and `GEMINI_API_KEY` in **GitHub Repo → Settings → Secrets and variables → Actions**.
2. Connect `mandooz/world360-media-pulse` to **Cloudflare Pages** (`npm run build`, output `dist`) and attach custom domain `media.world360hub.com`.
3. Daily GitHub Actions updates content (`npm run fetch-media`), validates health (`npm run verify-health`), builds (`npm run build`), and pings IndexNow (`npm run notify-indexnow`).
