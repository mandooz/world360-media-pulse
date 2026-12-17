import type { APIRoute } from 'astro';
import { EDITIONS, getSubdomainHreflangs } from '@/config/editions';
import { getSitemapMediaSlugs, getTopComparisonPairs } from '@/lib/encyclopedia';

export const GET: APIRoute = async (context) => {
  const { lang, db, kv } = context.locals;
  const base = `https://${EDITIONS[lang].host}`;
  const topSlugs = await getSitemapMediaSlugs(db, 1, 45, lang, kv);
  const vsPairs = await getTopComparisonPairs(db, lang, 20, kv);
  const now = new Date().toISOString();

  const entries = [
    ...topSlugs.map((s) => ({ path: `/similar-to/${s.slug}`, langs: s.indexableLangs })),
    ...vsPairs.map((v) => ({ path: `/vs/${v.pairSlug}`, langs: v.indexableLangs })),
  ];

  const urls = entries
    .map((entry) => {
      const alternates = getSubdomainHreflangs(entry.path, entry.langs)
        .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`)
        .join('\n');
      return `  <url>\n    <loc>${base}${entry.path}</loc>\n    <lastmod>${now}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n${alternates}\n  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=14400, stale-while-revalidate=86400',
    },
  });
};
