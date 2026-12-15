import { defineMiddleware } from 'astro:middleware';
import { EDITIONS, resolveLangFromRequest } from '@/config/editions';

export const onRequest = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);
  const { lang, isSubdomain } = resolveLangFromRequest(
    url,
    context.request.headers.get('accept-language')
  );

  const runtimeEnv = context.locals.runtime?.env;
  context.locals.lang = lang;
  context.locals.edition = EDITIONS[lang];
  context.locals.origin = url.origin;
  context.locals.isSubdomain = isSubdomain;
  context.locals.db = runtimeEnv?.DB ?? null;
  context.locals.kv = runtimeEnv?.SESSION ?? null;
  context.locals.envVars = {
    TMDB_API_KEY: typeof runtimeEnv?.TMDB_API_KEY === 'string' ? runtimeEnv.TMDB_API_KEY : undefined,
    GEMINI_API_KEY: typeof runtimeEnv?.GEMINI_API_KEY === 'string' ? runtimeEnv.GEMINI_API_KEY : undefined,
    INDEXNOW_KEY: typeof runtimeEnv?.INDEXNOW_KEY === 'string' ? runtimeEnv.INDEXNOW_KEY : undefined,
    ADMIN_PASSPHRASE: typeof runtimeEnv?.ADMIN_PASSPHRASE === 'string' ? runtimeEnv.ADMIN_PASSPHRASE : undefined,
  };

  const pathname = url.pathname;
  const isCacheableGet =
    context.request.method === 'GET' &&
    !url.hostname.includes('localhost') &&
    !url.hostname.includes('127.0.0.1') &&
    !pathname.startsWith('/admin') &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/watchlist') &&
    !pathname.startsWith('/search');

  const edgeCache = isCacheableGet
    ? (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default
    : undefined;

  let cacheKey: Request | null = null;
  if (isCacheableGet) {
    const cleanUrl = new URL(url.toString());
    for (const p of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid']) {
      cleanUrl.searchParams.delete(p);
    }
    cacheKey = new Request(cleanUrl.toString(), { method: 'GET' });
  }

  if (edgeCache && cacheKey) {
    try {
      const hit = await edgeCache.match(cacheKey);
      if (hit) {
        return new Response(hit.body, {
          status: hit.status,
          statusText: hit.statusText,
          headers: new Headers(hit.headers),
        });
      }
    } catch {
      // Non-fatal in environments without Cache API support
    }
  }

  const response = await next();

  if (
    context.request.method === 'GET' &&
    response.status === 200 &&
    !pathname.startsWith('/admin') &&
    !pathname.startsWith('/api/')
  ) {
    const headers = new Headers(response.headers);
    if (!headers.has('Cache-Control')) {
      headers.set('Cache-Control', 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400');
    }
    if (!headers.has('Vary')) {
      headers.set('Vary', 'Accept-Encoding');
    }
    const cacheableResponse = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });

    if (edgeCache && cacheKey && isCacheableGet) {
      try {
        const putPromise = edgeCache.put(cacheKey, cacheableResponse.clone()).catch(() => {});
        context.locals.runtime?.ctx?.waitUntil?.(putPromise);
      } catch {
        // Non-fatal
      }
    }

    return cacheableResponse;
  }

  return response;
});
