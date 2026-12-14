import type { APIRoute } from 'astro';
import { EDITIONS, getSubdomainHreflangs } from '@/config/editions';

const HUB_PATHS = [
  '/',
  '/movies',
  '/series',
  '/anime',
  '/games',
  '/books',
  '/deals',
  '/today',
  '/dna',
  '/trending',
  '/about',
  '/editorial-policy',
  '/privacy-policy',
  '/terms',
  '/contact',
];

export const GET: APIRoute = (context) => {
  const { lang } = context.locals;
  const base = `https://${EDITIONS[lang].host}`;
  const now = new Date().toISOString();

  const urls = HUB_PATHS.map((p) => {
    const loc = `${base}${p}`;
    const alternates = getSubdomainHreflangs(p)
      .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`)
      .join('\n');
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${now}</lastmod>\n    <changefreq>hourly</changefreq>\n    <priority>${p === '/' ? '1.0' : '0.8'}</priority>\n${alternates}\n  </url>`;
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
};
