import type { APIRoute } from 'astro';
import { EDITIONS } from '@/config/editions';

export const GET: APIRoute = (context) => {
  const { lang, origin } = context.locals;
  const base = origin.includes('localhost') || origin.includes('127.0.0.1')
    ? origin
    : `https://${EDITIONS[lang].host}`;

  const body = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /stats
Disallow: /api/
Disallow: /search
Disallow: /watchlist
Disallow: /*?q=
Disallow: /*?region=

Sitemap: ${base}/sitemap.xml
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
