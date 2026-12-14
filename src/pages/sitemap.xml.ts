import type { APIRoute } from 'astro';
import { EDITIONS } from '@/config/editions';
import { getCatalogCounts } from '@/lib/encyclopedia';

export const GET: APIRoute = async (context) => {
  const { lang, origin, db } = context.locals;
  const base = origin.includes('localhost') || origin.includes('127.0.0.1')
    ? origin
    : `https://${EDITIONS[lang].host}`;

  const { total } = await getCatalogCounts(db);
  const mediaShards = Math.max(1, Math.ceil(total / 1000));
  const now = new Date().toISOString();

  const entries = [`${base}/sitemap-hubs.xml`];
  for (let i = 1; i <= mediaShards; i++) {
    entries.push(`${base}/sitemap-media-${i}.xml`);
  }
  entries.push(`${base}/sitemap-seo-1.xml`);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((loc) => `  <sitemap><loc>${loc}</loc><lastmod>${now}</lastmod></sitemap>`).join('\n')}
</sitemapindex>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
};
