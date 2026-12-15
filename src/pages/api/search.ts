import type { APIRoute } from 'astro';
import { isValidLang } from '@/config/editions';
import { getLocalizedCopy, searchEncyclopedia } from '@/lib/encyclopedia';

export const GET: APIRoute = async (context) => {
  const url = new URL(context.request.url);
  const q = url.searchParams.get('q') || '';
  const langParam = url.searchParams.get('lang');
  const lang = isValidLang(langParam) ? langParam : context.locals.lang;

  const hits = await searchEncyclopedia(
    context.locals.db,
    q,
    lang,
    14,
    q.trim().length >= 3,
    context.locals.envVars.TMDB_API_KEY,
    context.locals.kv
  );

  const payload = hits.map((item) => {
    const copy = getLocalizedCopy(item, lang);
    return {
      slug: item.slug,
      type: item.type,
      year: item.year,
      worthScore: item.worthScore,
      posterUrl: item.posterUrl,
      title: copy.displayTitle,
      tagline: copy.tagline,
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=120',
    },
  });
};
