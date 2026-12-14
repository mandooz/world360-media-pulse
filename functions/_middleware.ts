/**
 * Cloudflare Pages Edge Middleware
 * Supports both path-based routing (media.world360hub.com/ar/...)
 * and seamless per-language subdomains (ar.media.world360hub.com/...)
 * on the same Cloudflare Pages deployment without duplicating assets.
 */
const SUPPORTED_LANGS = new Set(['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja']);

const STATIC_ASSET_PREFIXES = ['/images/', '/_astro/', '/assets/'];
const ROOT_FILES = new Set([
  '/robots.txt',
  '/ads.txt',
  '/manifest.webmanifest',
  '/sw.js',
  '/search-index.json',
  '/dna-index.json',
  '/rss.xml',
  '/sitemap-index.xml',
  '/e8a4c9f1b2d740368a5c7e3f9b1d4027.txt',
]);

interface PagesEnv {
  ASSETS: { fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> };
}

export async function onRequest(context: {
  request: Request;
  env: PagesEnv;
  next: () => Promise<Response>;
}): Promise<Response> {
  const url = new URL(context.request.url);
  const hostParts = url.hostname.toLowerCase().split('.');
  const subLang = hostParts[0];

  if (!SUPPORTED_LANGS.has(subLang)) {
    return context.next();
  }

  const pathname = url.pathname;
  if (
    ROOT_FILES.has(pathname) ||
    pathname.startsWith('/sitemap') ||
    STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return context.next();
  }

  const firstSeg = pathname.split('/').filter(Boolean)[0];
  if (firstSeg && SUPPORTED_LANGS.has(firstSeg)) {
    return context.next();
  }

  const rewrittenPath = pathname === '/' ? `/${subLang}` : `/${subLang}${pathname}`;
  const rewrittenUrl = new URL(rewrittenPath + url.search, url.origin);
  return context.env.ASSETS.fetch(rewrittenUrl.toString(), context.request);
}
