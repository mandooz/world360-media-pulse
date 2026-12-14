import type { LangCode, RegionCode } from '@/types/media';

export const SUPPORTED_LANGS: readonly LangCode[] = ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'] as const;

export interface LangMeta {
  code: LangCode;
  nativeName: string;
  englishName: string;
  shortCode: string;
  dir: 'ltr' | 'rtl';
  hreflang: string;
  defaultRegion: RegionCode;
  subdomain: string;
}

export const LANG_META: Record<LangCode, LangMeta> = {
  en: {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    shortCode: 'EN',
    dir: 'ltr',
    hreflang: 'en',
    defaultRegion: 'US',
    subdomain: 'en.media.world360hub.com',
  },
  ar: {
    code: 'ar',
    nativeName: 'العربية',
    englishName: 'Arabic',
    shortCode: 'AR',
    dir: 'rtl',
    hreflang: 'ar',
    defaultRegion: 'EG',
    subdomain: 'ar.media.world360hub.com',
  },
  es: {
    code: 'es',
    nativeName: 'Español',
    englishName: 'Spanish',
    shortCode: 'ES',
    dir: 'ltr',
    hreflang: 'es',
    defaultRegion: 'ES',
    subdomain: 'es.media.world360hub.com',
  },
  fr: {
    code: 'fr',
    nativeName: 'Français',
    englishName: 'French',
    shortCode: 'FR',
    dir: 'ltr',
    hreflang: 'fr',
    defaultRegion: 'FR',
    subdomain: 'fr.media.world360hub.com',
  },
  de: {
    code: 'de',
    nativeName: 'Deutsch',
    englishName: 'German',
    shortCode: 'DE',
    dir: 'ltr',
    hreflang: 'de',
    defaultRegion: 'DE',
    subdomain: 'de.media.world360hub.com',
  },
  pt: {
    code: 'pt',
    nativeName: 'Português',
    englishName: 'Portuguese',
    shortCode: 'PT',
    dir: 'ltr',
    hreflang: 'pt',
    defaultRegion: 'BR',
    subdomain: 'pt.media.world360hub.com',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    shortCode: 'HI',
    dir: 'ltr',
    hreflang: 'hi',
    defaultRegion: 'IN',
    subdomain: 'hi.media.world360hub.com',
  },
  ja: {
    code: 'ja',
    nativeName: '日本語',
    englishName: 'Japanese',
    shortCode: 'JA',
    dir: 'ltr',
    hreflang: 'ja',
    defaultRegion: 'JP',
    subdomain: 'ja.media.world360hub.com',
  },
};

export function isValidLang(value: string | undefined): value is LangCode {
  return Boolean(value && (SUPPORTED_LANGS as readonly string[]).includes(value));
}

export function localePath(lang: LangCode, path = ''): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return clean ? `/${lang}/${clean}` : `/${lang}`;
}

export function stripLangPrefix(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length > 0 && isValidLang(parts[0])) {
    const rest = parts.slice(1).join('/');
    return rest ? `/${rest}` : '';
  }
  return pathname === '/' ? '' : pathname;
}

export function getHreflangLinks(siteUrl: string, pathWithoutLang: string): Array<{ hreflang: string; href: string }> {
  const cleanRest = pathWithoutLang.replace(/^\/+|\/+$/g, '');
  const links = SUPPORTED_LANGS.map((code) => {
    const subPath = cleanRest ? `/${code}/${cleanRest}` : `/${code}`;
    return {
      hreflang: LANG_META[code].hreflang,
      href: `${siteUrl}${subPath}`,
    };
  });
  links.push({
    hreflang: 'x-default',
    href: `${siteUrl}${cleanRest ? `/en/${cleanRest}` : '/en'}`,
  });
  return links;
}
