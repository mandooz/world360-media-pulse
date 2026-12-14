import type { APIRoute } from 'astro';
import { SUPPORTED_LANGS } from '@/config/i18n';
import { getAllMedia, getLocalizedCopy } from '@/lib/media';

export const GET: APIRoute = () => {
  const payload = getAllMedia().map((item) => {
    const titles: Record<string, string> = {};
    const titleWords: string[] = [item.title, item.originalTitle || ''];
    for (const lang of SUPPORTED_LANGS) {
      const c = getLocalizedCopy(item, lang);
      titles[lang] = c.displayTitle;
      titleWords.push(c.displayTitle, c.tagline);
    }

    return {
      slug: item.slug,
      type: item.type,
      year: item.year,
      worthScore: item.worthScore,
      posterUrl: item.posterUrl,
      titles,
      taglineEn: getLocalizedCopy(item, 'en').tagline,
      keywords: [...titleWords, ...item.genres, ...item.creators, ...item.dnaTraits, ...item.regions]
        .join(' ')
        .toLowerCase(),
    };
  });

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
