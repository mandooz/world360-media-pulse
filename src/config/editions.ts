import type { LangCode, RegionCode } from '@/types/media';

export const SUPPORTED_LANGS: readonly LangCode[] = ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'] as const;

export interface EditionConfig {
  code: LangCode;
  host: string;
  brandName: string;
  nativeName: string;
  shortCode: string;
  dir: 'ltr' | 'rtl';
  hreflang: string;
  ogLocale: string;
  defaultRegion: RegionCode;
  regions: RegionCode[];
  nativeCountries: string[];
  providerPriority: string[];
  culturalFocusLabel: string;
}

export const EDITIONS: Record<LangCode, EditionConfig> = {
  en: {
    code: 'en',
    host: 'en.media.world360hub.com',
    brandName: 'World360 Media Pulse',
    nativeName: 'English',
    shortCode: 'EN',
    dir: 'ltr',
    hreflang: 'en',
    ogLocale: 'en_US',
    defaultRegion: 'US',
    regions: ['US'],
    nativeCountries: ['US', 'GB', 'AU', 'CA', 'NZ'],
    providerPriority: ['Netflix', 'Max', 'Disney+', 'Amazon Prime Video', 'Apple TV+', 'Steam'],
    culturalFocusLabel: 'US, UK & Global Cinema, Series, Games & Books',
  },
  ar: {
    code: 'ar',
    host: 'ar.media.world360hub.com',
    brandName: 'نبض الميديا',
    nativeName: 'العربية',
    shortCode: 'AR',
    dir: 'rtl',
    hreflang: 'ar',
    ogLocale: 'ar_EG',
    defaultRegion: 'EG',
    regions: ['EG', 'SA'],
    nativeCountries: ['EG', 'SA', 'AE', 'LB', 'MA', 'SY', 'JO', 'KW', 'TN'],
    providerPriority: ['Shahid VIP', 'Watch IT', 'OSN+', 'Yango Play', 'Netflix'],
    culturalFocusLabel: 'مصر والسعودية والخليج — السينما، دراما رمضان، الكتب والأنمي والألعاب',
  },
  es: {
    code: 'es',
    host: 'es.media.world360hub.com',
    brandName: 'Media Pulse Español',
    nativeName: 'Español',
    shortCode: 'ES',
    dir: 'ltr',
    hreflang: 'es',
    ogLocale: 'es_ES',
    defaultRegion: 'ES',
    regions: ['ES'],
    nativeCountries: ['ES', 'MX', 'AR', 'CO', 'CL', 'PE'],
    providerPriority: ['Netflix', 'Movistar+', 'Max', 'ViX', 'Amazon Prime Video'],
    culturalFocusLabel: 'España y Latinoamérica — Cine, Series, Anime, Juegos y Libros',
  },
  fr: {
    code: 'fr',
    host: 'fr.media.world360hub.com',
    brandName: 'Média Pulse France',
    nativeName: 'Français',
    shortCode: 'FR',
    dir: 'ltr',
    hreflang: 'fr',
    ogLocale: 'fr_FR',
    defaultRegion: 'FR',
    regions: ['FR'],
    nativeCountries: ['FR', 'BE', 'CH', 'CA'],
    providerPriority: ['Canal+', 'Netflix', 'Amazon Prime Video', 'Disney+', 'Crunchyroll'],
    culturalFocusLabel: 'France & Francophonie — Cinéma, Séries, Manga, Jeux & Livres',
  },
  de: {
    code: 'de',
    host: 'de.media.world360hub.com',
    brandName: 'Media Pulse Deutsch',
    nativeName: 'Deutsch',
    shortCode: 'DE',
    dir: 'ltr',
    hreflang: 'de',
    ogLocale: 'de_DE',
    defaultRegion: 'DE',
    regions: ['DE'],
    nativeCountries: ['DE', 'AT', 'CH'],
    providerPriority: ['WOW', 'RTL+', 'Amazon Prime Video', 'Netflix', 'Steam'],
    culturalFocusLabel: 'Deutschland, Österreich & Schweiz — Filme, Serien, Games & Bücher',
  },
  pt: {
    code: 'pt',
    host: 'pt.media.world360hub.com',
    brandName: 'Media Pulse Brasil',
    nativeName: 'Português',
    shortCode: 'PT',
    dir: 'ltr',
    hreflang: 'pt',
    ogLocale: 'pt_BR',
    defaultRegion: 'BR',
    regions: ['BR'],
    nativeCountries: ['BR', 'PT'],
    providerPriority: ['Globoplay', 'Netflix', 'Amazon Prime Video', 'Max', 'Crunchyroll'],
    culturalFocusLabel: 'Brasil & Portugal — Filmes, Séries, Animes, Jogos & Livros',
  },
  hi: {
    code: 'hi',
    host: 'hi.media.world360hub.com',
    brandName: 'मीडिया पल्स भारत',
    nativeName: 'हिन्दी',
    shortCode: 'HI',
    dir: 'ltr',
    hreflang: 'hi',
    ogLocale: 'hi_IN',
    defaultRegion: 'IN',
    regions: ['IN'],
    nativeCountries: ['IN'],
    providerPriority: ['JioCinema', 'Disney+ Hotstar', 'Netflix', 'Amazon Prime Video', 'ZEE5'],
    culturalFocusLabel: 'भारत — बॉलीवुड, टॉलीवुड, सीरीज़, एनीमे, गेम्स और किताबें',
  },
  ja: {
    code: 'ja',
    host: 'ja.media.world360hub.com',
    brandName: 'メディアパルス日本',
    nativeName: '日本語',
    shortCode: 'JA',
    dir: 'ltr',
    hreflang: 'ja',
    ogLocale: 'ja_JP',
    defaultRegion: 'JP',
    regions: ['JP'],
    nativeCountries: ['JP'],
    providerPriority: ['U-NEXT', 'Crunchyroll', 'Netflix', 'Amazon Prime Video', 'Steam'],
    culturalFocusLabel: '日本 — アニメ・映画・ドラマ・ゲーム・書籍の総合データベース',
  },
};

export function isValidLang(val: string | null | undefined): val is LangCode {
  return Boolean(val && (SUPPORTED_LANGS as readonly string[]).includes(val));
}

export function resolveLangFromRequest(url: URL, acceptLangHeader: string | null): {
  lang: LangCode;
  isSubdomain: boolean;
} {
  const host = url.hostname.toLowerCase();
  const firstLabel = host.split('.')[0];
  if (isValidLang(firstLabel)) {
    return { lang: firstLabel, isSubdomain: true };
  }

  const queryLang = url.searchParams.get('lang');
  if (isValidLang(queryLang)) {
    return { lang: queryLang, isSubdomain: false };
  }

  // On bare media.world360hub.com, respect Accept-Language prefix softly or default to 'en'
  if (acceptLangHeader) {
    const primary = acceptLangHeader.split(',')[0]?.trim().slice(0, 2).toLowerCase();
    if (isValidLang(primary)) {
      return { lang: primary, isSubdomain: false };
    }
  }

  return { lang: 'en', isSubdomain: false };
}

/**
 * Generates clean internal links within the active subdomain,
 * preserving ?lang= override only when previewing locally or on *.pages.dev.
 */
export function localHref(path: string, lang: LangCode, isSubdomain: boolean): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (isSubdomain || lang === 'en') return clean;
  const sep = clean.includes('?') ? '&' : '?';
  return `${clean}${sep}lang=${lang}`;
}

/**
 * Generates switcher URLs across the 8 completely independent cultural subdomains.
 */
export function editionSwitchUrl(
  targetLang: LangCode,
  cleanPath: string,
  isSubdomain: boolean,
  currentOrigin: string
): string {
  const pathNormalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  if (isSubdomain || currentOrigin.includes('world360hub.com')) {
    return `https://${EDITIONS[targetLang].host}${pathNormalized}`;
  }
  const sep = pathNormalized.includes('?') ? '&' : '?';
  return `${currentOrigin}${pathNormalized}${sep}lang=${targetLang}`;
}

export function getSubdomainHreflangs(
  cleanPath: string,
  allowedLangs?: readonly LangCode[]
): Array<{ hreflang: string; href: string }> {
  const pathNormalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  const activeLangs = allowedLangs && allowedLangs.length > 0 ? allowedLangs : SUPPORTED_LANGS;
  const list = activeLangs.map((code) => ({
    hreflang: EDITIONS[code].hreflang,
    href: `https://${EDITIONS[code].host}${pathNormalized}`,
  }));
  const defaultCode: LangCode = activeLangs.includes('en') ? 'en' : activeLangs[0];
  list.push({
    hreflang: 'x-default',
    href: `https://${EDITIONS[defaultCode].host}${pathNormalized}`,
  });
  return list;
}
