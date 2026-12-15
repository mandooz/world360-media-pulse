import type { APIRoute } from 'astro';
import { isValidLang } from '@/config/editions';
import { DNA_TRAIT_LABELS } from '@/config/site';
import { getLocalizedCopy, matchBySourceOrTraits } from '@/lib/encyclopedia';
import type { DnaTrait } from '@/types/media';

export const GET: APIRoute = async (context) => {
  const url = new URL(context.request.url);
  const langParam = url.searchParams.get('lang');
  const lang = isValidLang(langParam) ? langParam : context.locals.lang;
  const source = url.searchParams.get('source');
  const rawTraits = (url.searchParams.get('traits') || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is DnaTrait => s in DNA_TRAIT_LABELS);

  const matches = await matchBySourceOrTraits(context.locals.db, source, rawTraits, lang, context.locals.kv);
  const payload = matches.map((m) => ({
    slug: m.item.slug,
    type: m.item.type,
    title: getLocalizedCopy(m.item, lang).displayTitle,
    posterUrl: m.item.posterUrl,
    matchPercent: m.matchPercent,
    sharedTraits: m.sharedTraits.length ? m.sharedTraits : m.item.dnaTraits,
  }));

  return new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
