import type { APIRoute } from 'astro';
import { SITE_CONFIG } from '@/config/site';
import { getAllMedia, getLocalizedCopy } from '@/lib/media';

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const GET: APIRoute = () => {
  const items = getAllMedia().slice(0, 35);
  const rssItems = items
    .map((item) => {
      const copy = getLocalizedCopy(item, 'en');
      const link = `${SITE_CONFIG.url}/en/media/${item.slug}`;
      return `
    <item>
      <title>${escXml(`${copy.displayTitle} (${item.year}) — Worth Score ${item.worthScore}/100`)}</title>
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
    <title>${escXml(SITE_CONFIG.name)}</title>
    <link>${SITE_CONFIG.url}/en</link>
    <description>${escXml('Cross-Media Story DNA, Spoiler-Free Emotional Radar & Legal Global Trends')}</description>
    <language>en-us</language>
    <atom:link href="${SITE_CONFIG.url}/rss.xml" rel="self" type="application/rss+xml" />
    ${rssItems}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
