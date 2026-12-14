import type { APIRoute } from 'astro';
import { SUPPORTED_LANGS } from '@/config/i18n';
import { getAllMedia, getLocalizedCopy } from '@/lib/media';

export const GET: APIRoute = () => {
  const payload = getAllMedia().map((item) => {
    const titles: Record<string, string> = {};
    for (const lang of SUPPORTED_LANGS) {
      titles[lang] = getLocalizedCopy(item, lang).displayTitle;
    }
    return {
      slug: item.slug,
      type: item.type,
      year: item.year,
      posterUrl: item.posterUrl,
      worthScore: item.worthScore,
      dnaTraits: item.dnaTraits,
      tone: item.tone,
      pacing: item.pacing,
      emotions: item.emotions,
      titles,
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
