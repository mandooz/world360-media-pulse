import type { APIRoute } from 'astro';
import { EDITIONS } from '@/config/editions';
import { getUi } from '@/i18n/translations';
import { getLocalizedCopy, queryMedia } from '@/lib/encyclopedia';

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const GET: APIRoute = async (context) => {
  const { lang, db, kv } = context.locals;
  const edition = EDITIONS[lang];
  const t = getUi(lang);
  const base = `https://${edition.host}`;

  const { items } = await queryMedia(db, { lang, sort: 'cultural', page: 1, pageSize: 40, skipCount: true }, kv);
  const rssItems = items
    .map((item) => {
      const copy = getLocalizedCopy(item, lang);
      const link = `${base}/media/${item.slug}`;
      return `
    <item>
      <title>${escXml(`${copy.displayTitle} (${item.year}) — ${item.worthScore}/100`)}</title>
      <link>${link}</link>
      <guid>${link}</guid>
      <pubDate>${new Date(item.updatedAt).toUTCString()}</pubDate>
      <description>${escXml(copy.tagline)}</description>
      <category>${escXml(item.type)}</category>
    </item>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escXml(edition.brandName)}</title>
    <link>${base}/</link>
    <description>${escXml(t.tagline)}</description>
    <language>${edition.hreflang}</language>
    <atom:link href="${base}/rss.xml" rel="self" type="application/rss+xml" />
    ${rssItems}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  });
};
