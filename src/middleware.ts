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
  context.locals.envVars = {
    TMDB_API_KEY: typeof runtimeEnv?.TMDB_API_KEY === 'string' ? runtimeEnv.TMDB_API_KEY : undefined,
    GEMINI_API_KEY: typeof runtimeEnv?.GEMINI_API_KEY === 'string' ? runtimeEnv.GEMINI_API_KEY : undefined,
    INDEXNOW_KEY: typeof runtimeEnv?.INDEXNOW_KEY === 'string' ? runtimeEnv.INDEXNOW_KEY : undefined,
    ADMIN_PASSPHRASE: typeof runtimeEnv?.ADMIN_PASSPHRASE === 'string' ? runtimeEnv.ADMIN_PASSPHRASE : undefined,
  };

  const response = await next();

  const pathname = url.pathname;
  if (
    context.request.method === 'GET' &&
    response.status === 200 &&
    !pathname.startsWith('/admin') &&
    !pathname.startsWith('/api/')
  ) {
    const headers = new Headers(response.headers);
    if (!headers.has('Cache-Control')) {
      headers.set('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
});
