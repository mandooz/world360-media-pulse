import type { APIRoute } from 'astro';
import { EDITIONS, getSubdomainHreflangs } from '@/config/editions';
import { getSitemapMediaSlugs } from '@/lib/encyclopedia';

export const GET: APIRoute = async (context) => {
  const page = Math.max(1, Number(context.params.page || 1) || 1);
  const { lang, db, kv } = context.locals;
  const base = `https://${EDITIONS[lang].host}`;
  const rows = await getSitemapMediaSlugs(db, page, 500, lang, kv);

  const urls = rows
    .map((r) => {
      const p = `/media/${r.slug}`;
      const alternates = getSubdomainHreflangs(p, r.indexableLangs)
        .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`)
        .join('\n');
      const priority = r.isNative ? '0.90' : '0.75';
      return `  <url>\n    <loc>${base}${p}</loc>\n    <lastmod>${r.updatedAt}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${priority}</priority>\n${alternates}\n  </url>`;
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
