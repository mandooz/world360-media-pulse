import type { LangCode } from '@/types/media';

export interface UiDictionary {
  siteName: string;
  tagline: string;
  heroBadge: string;
  heroTitleStart: string;
  heroTitleHighlight: string;
  heroSub: string;
  navHome: string;
  navMovies: string;
  navSeries: string;
  navAnime: string;
  navGames: string;
  navBooks: string;
  navDeals: string;
  navToday: string;
  navDna: string;
  navTrending: string;
  navWatchlist: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchEmpty: string;
  searchLiveHint: string;
  dnaPreviewTitle: string;
  dnaPreviewSub: string;
  dnaOpenStudio: string;
  dnaPickTitle: string;
  dnaPickTraits: string;
  dnaMatchPercent: string;
  dnaMatchedAcross: string;
  dnaSharedSignals: string;
  tasteCardTitle: string;
  tasteCardSub: string;
  tasteCardBtn: string;
  tasteCardDownload: string;
  radarTitle: string;
  radarSub: string;
  radarViewAll: string;
  worthTitle: string;
  worthScoreLabel: string;
  communityScoreLabel: string;
  timeCommitmentLabel: string;
  tierMustExperience: string;
  tierStrongPick: string;
  tierNicheGem: string;
  tierMoodPick: string;
  familyTitle: string;
  familyAgeLabel: string;
  familyFilterLabel: string;
  emoTitle: string;
  emoSpoilerFree: string;
  emoSuspense: string;
  emoDepth: string;
  emoAction: string;
  emoHeart: string;
  emoFamily: string;
  emoRewatch: string;
  whereToTitle: string;
  whereToSub: string;
  legalNotice: string;
  trailerWatch: string;
  sourceLabel: string;
  creatorsLabel: string;
  exploreBtn: string;
  allMediaTitle: string;
  filterAll: string;
  sortCultural: string;
  sortWorth: string;
  sortYear: string;
  dealBadge: string;
  dealsTitle: string;
  dealsSub: string;
  todayTitle: string;
  todaySub: string;
  watchlistTitle: string;
  watchlistSub: string;
  watchlistAdd: string;
  watchlistAdded: string;
  watchlistEmpty: string;
  similarHeading: string;
  similarSub: string;
  similarCta: string;
  vsHeading: string;
  vsCta: string;
  vsWinner: string;
  prevPage: string;
  nextPage: string;
  pageLabel: string;
  shareTitle: string;
  copyLink: string;
  copiedText: string;
  footerTag: string;
  footerAbout: string;
  footerEditorial: string;
  footerPrivacy: string;
  footerTerms: string;
  footerContact: string;
  breadcrumbHome: string;
  noItemsFound: string;
  languageLabel: string;
  themeToggleLabel: string;
  trustAboutTitle: string;
  trustAboutBody: string;
  trustEditorialTitle: string;
  trustEditorialBody: string;
  trustPrivacyTitle: string;
  trustPrivacyBody: string;
  trustTermsTitle: string;
  trustTermsBody: string;
  trustContactTitle: string;
  trustContactBody: string;
}

const EN_DICT: UiDictionary = {
  siteName: 'World360 Media Pulse',
  tagline: 'Cross-Media Story DNA, Family-Safe Guide, Spoiler-Free Emotional Radar & Legal Trends',
  heroBadge: '24/7 Live Media Encyclopedia · 5 Mediums · 100% Legal Official APIs',
  heroTitleStart: 'One Story Mood,',
  heroTitleHighlight: 'Five Worlds to Explore',
  heroSub:
    'Match Movies, Series, Anime, Games & Books by narrative DNA. Check Worth Your Time scores, Family-Safe ratings, spoiler-free Emotional Radars, live deals, and official platforms.',
  navHome: 'Pulse',
  navMovies: 'Movies',
  navSeries: 'Series',
  navAnime: 'Anime',
  navGames: 'Games',
  navBooks: 'Books',
  navDeals: 'Deals',
  navToday: 'Today',
  navDna: 'Story DNA',
  navTrending: 'Trending',
  navWatchlist: 'Watchlist',
  searchLabel: 'Search',
  searchPlaceholder: 'Search thousands of movies, series, anime, games, books...',
  searchEmpty: 'No matching titles found. Try another keyword.',
  searchLiveHint: 'Live Encyclopedia Search (D1 + Official APIs)',
  dnaPreviewTitle: 'Cross-Media Story DNA Matcher',
  dnaPreviewSub:
    'Loved one story? Instantly uncover the Movie, Series, Anime, Game & Book sharing its exact emotional soul and pacing.',
  dnaOpenStudio: 'Open DNA Studio',
  dnaPickTitle: 'Pick a Reference Title',
  dnaPickTraits: 'Or Filter by Narrative Traits (up to 3)',
  dnaMatchPercent: 'DNA Match',
  dnaMatchedAcross: 'Cross-Media Story DNA Matches',
  dnaSharedSignals: 'Shared DNA',
  tasteCardTitle: 'Story DNA Taste Card Generator',
  tasteCardSub: 'Pick 3 favorites to generate a shareable cinematic taste card image.',
  tasteCardBtn: 'Generate Taste Card',
  tasteCardDownload: 'Download PNG Card',
  radarTitle: 'Regional Trend Radar',
  radarSub: 'Real-time buzz across USA, Egypt, Saudi & Gulf, Spain, France, Germany, Brazil, India & Japan.',
  radarViewAll: 'Full Country Radar',
  worthTitle: 'Worth Your Time?',
  worthScoreLabel: 'Worth Score',
  communityScoreLabel: 'Audience Pulse',
  timeCommitmentLabel: 'Time Investment',
  tierMustExperience: 'Must Experience',
  tierStrongPick: 'Strong Pick',
  tierNicheGem: 'Cult / Niche Gem',
  tierMoodPick: 'Mood Dependent',
  familyTitle: 'Family-Safe Watch Guide',
  familyAgeLabel: 'Age Guidance',
  familyFilterLabel: 'Family Safe Only',
  emoTitle: 'Spoiler-Free Emotional Radar',
  emoSpoilerFree: 'Zero Spoilers · Calibrated Mood Profile',
  emoSuspense: 'Suspense',
  emoDepth: 'Intellectual Depth',
  emoAction: 'Thrill & Action',
  emoHeart: 'Emotional Heart',
  emoFamily: 'Family Safe',
  emoRewatch: 'Replay / Rewatch',
  whereToTitle: 'Where to Watch, Play or Read Legally',
  whereToSub: '100% verified official platforms, streaming partners, and legal digital stores.',
  legalNotice: 'World360 Media Pulse indexes only official APIs and licensed platforms. Zero piracy.',
  trailerWatch: 'Watch Official Trailer',
  sourceLabel: 'Verified Source',
  creatorsLabel: 'Creators',
  exploreBtn: 'Inspect Pulse',
  allMediaTitle: 'Cultural Cross-Media Encyclopedia',
  filterAll: 'All Mediums',
  sortCultural: 'Sort: Cultural Relevance',
  sortWorth: 'Sort: Worth Score',
  sortYear: 'Sort: Release Year',
  dealBadge: 'Store Deal',
  dealsTitle: 'Hourly PC Game Deals & Free-to-Play Hub',
  dealsSub: 'Live verified Steam discounts via CheapShark + 100% free official games via FreeToGame.',
  todayTitle: 'Latest Releases & Airing Radar',
  todaySub: 'Freshly released movies, series, anime, games, and trending books updated hourly.',
  watchlistTitle: 'Personal Watchlist & Backlog',
  watchlistSub: 'Saved locally in your browser with zero login required.',
  watchlistAdd: 'Save to Watchlist',
  watchlistAdded: 'In Watchlist',
  watchlistEmpty: 'Your watchlist is empty. Save any movie, series, anime, game or book to track it here.',
  similarHeading: 'Best Movies, Series, Anime, Games & Books Similar To',
  similarSub: 'Ranked across all 5 media worlds by shared Story DNA traits and Emotional Radar closeness.',
  similarCta: 'Explore All 12 Similar Titles',
  vsHeading: 'Head-to-Head Verdict',
  vsCta: 'Compare Head-to-Head',
  vsWinner: 'Worth-Your-Time Edge',
  prevPage: 'Previous',
  nextPage: 'Next',
  pageLabel: 'Page',
  shareTitle: 'Share this Pulse:',
  copyLink: 'Copy Link',
  copiedText: 'Copied!',
  footerTag: 'Independent Cultural Media Encyclopedia · Legal APIs Only',
  footerAbout: 'About',
  footerEditorial: 'Editorial Policy',
  footerPrivacy: 'Privacy Policy',
  footerTerms: 'Terms',
  footerContact: 'Contact',
  breadcrumbHome: 'Home',
  noItemsFound: 'No matching titles found for this filter.',
  languageLabel: 'Editions',
  themeToggleLabel: 'Toggle Theme',
  trustAboutTitle: 'About World360 Media Pulse',
  trustAboutBody:
    'World360 Media Pulse is an 8-edition cross-media encyclopedia connecting Movies, Series, Anime, Video Games, and Books through Story DNA matching, spoiler-free Emotional Radars, and Family-Safe guides — updated hourly from official legal APIs.',
  trustEditorialTitle: 'Editorial & Worth-Your-Time Methodology',
  trustEditorialBody:
    'Every Worth Your Time score evaluates narrative payoff, pacing, audience reception, and family suitability without plot spoilers. Every watch/play/read link routes solely to licensed platforms.',
  trustPrivacyTitle: 'Privacy Policy',
  trustPrivacyBody:
    'Watchlists, theme choices, and preferences stay strictly inside your browser localStorage. No invasive tracking or account wall.',
  trustTermsTitle: 'Terms of Use',
  trustTermsBody:
    'Metadata, covers, and live store prices come from official public APIs for editorial discovery. Copyrights belong to their respective owners.',
  trustContactTitle: 'Contact & Editorial Desk',
  trustContactBody: 'Reach our editorial desk at contact@world360hub.com.',
};

const AR_DICT: UiDictionary = {
  siteName: 'نبض الميديا',
  tagline: 'موسوعة الميديا الشاملة: الحمض القصصي، دليل المشاهدة العائلية، ورادار التريند العربي والعالمي',
  heroBadge: 'موسوعة حية على مدار الساعة · 5 وسائط · مصادر قانونية 100%',
  heroTitleStart: 'مزاج قصصي واحد،',
  heroTitleHighlight: 'خمسة عوالم للاستكشاف',
  heroSub:
    'اعثر فوراً على الفيلم والمسلسل والأنمي واللعبة والكتاب أصحاب نفس الروح. تقييم "يستاهل وقتك؟"، دليل المشاهدة العائلية الآمنة، رادار مشاعر بدون حرق، وعروض الألعاب ساعة بساعة.',
  navHome: 'الرئيسية',
  navMovies: 'أفلام',
  navSeries: 'مسلسلات',
  navAnime: 'أنمي',
  navGames: 'ألعاب',
  navBooks: 'كتب',
  navDeals: 'العروض',
  navToday: 'نزل اليوم',
  navDna: 'الحمض القصصي',
  navTrending: 'التريند',
  navWatchlist: 'قائمتي',
  searchLabel: 'بحث',
  searchPlaceholder: 'ابحث في آلاف الأفلام والمسلسلات والأنمي والألعاب والكتب...',
  searchEmpty: 'لم نجد نتائج مطابقة. جرّب كلمة أخرى.',
  searchLiveHint: 'بحث حي في الموسوعة الكاملة + واجهات API الرسمية',
  dnaPreviewTitle: 'محرك الحمض النووي القصصي العابر للميديا',
  dnaPreviewSub:
    'أحببت عملاً معيناً؟ نرشح لك فوراً الفيلم والمسلسل والأنمي واللعبة والكتاب التي تشاركه نفس الروح والإيقاع.',
  dnaOpenStudio: 'افتح استوديو DNA',
  dnaPickTitle: 'اختر عملاً مرجعياً',
  dnaPickTraits: 'أو اختر بصمات القصة (حتى 3)',
  dnaMatchPercent: 'تطابق DNA',
  dnaMatchedAcross: 'أعمال مطابقة في الحمض النووي القصصي',
  dnaSharedSignals: 'السمات المشتركة',
  tasteCardTitle: 'صانع بطاقة ذوقك القصصي (للستوري)',
  tasteCardSub: 'اختر 3 أعمال مفضلة واحصل فوراً على صورة سينمائية جاهزة للمشاركة.',
  tasteCardBtn: 'اصنع بطاقتي الآن',
  tasteCardDownload: 'تحميل الصورة PNG',
  radarTitle: 'رادار التريند في مصر والسعودية والعالم',
  radarSub: 'نبض التريند المحدّث تلقائياً في مصر والسعودية والخليج وأمريكا وأوروبا واليابان والهند.',
  radarViewAll: 'رادار الدول الكامل',
  worthTitle: 'هل يستاهل وقتك؟',
  worthScoreLabel: 'تقييم الاستحقاق',
  communityScoreLabel: 'نبض الجمهور',
  timeCommitmentLabel: 'الوقت المطلوب',
  tierMustExperience: 'تجربة لا تُفوّت',
  tierStrongPick: 'اختيار قوي جداً',
  tierNicheGem: 'جوهرة لمحبي النوع',
  tierMoodPick: 'حسب المزاج',
  familyTitle: 'دليل المشاهدة العائلية الآمنة',
  familyAgeLabel: 'التصنيف العمري',
  familyFilterLabel: 'مناسب للعائلة فقط',
  emoTitle: 'رادار المشاعر (بدون حرق)',
  emoSpoilerFree: 'صفر حرق · تحليل نفسي وإيقاعي متوازن',
  emoSuspense: 'تشويق',
  emoDepth: 'عمق فكري',
  emoAction: 'إثارة وحماس',
  emoHeart: 'مشاعر وإنسانية',
  emoFamily: 'مناسب للعائلة',
  emoRewatch: 'قابلية الإعادة',
  whereToTitle: 'أين تشاهده أو تلعبه أو تقرأه قانونياً؟',
  whereToSub: 'منصات رسمية موثوقة 100% — Shahid وWatch IT وOSN+ وNetflix وSteam.',
  legalNotice: 'موسوعة نبض الميديا تعتمد فقط على واجهات API الرسمية والمنصات المرخصة. صفر قرصنة.',
  trailerWatch: 'مشاهدة الإعلان الرسمي',
  sourceLabel: 'المصدر الموثق',
  creatorsLabel: 'الصنّاع',
  exploreBtn: 'افتح التحليل',
  allMediaTitle: 'الموسوعة الثقافية الشاملة',
  filterAll: 'كل الوسائط',
  sortCultural: 'الترتيب: الأنسب لثقافتك',
  sortWorth: 'الترتيب: يستاهل وقتك',
  sortYear: 'الترتيب: الأحدث',
  dealBadge: 'عرض رسمي',
  dealsTitle: 'عروض ألعاب PC ساعة بساعة والألعاب المجانية',
  dealsSub: 'تخفيضات Steam الحية عبر CheapShark + مكتبة الألعاب المجانية الرسمية من FreeToGame.',
  todayTitle: 'رادار إصدارات اليوم والأحدث',
  todaySub: 'أحدث الأفلام والمسلسلات والأنمي والألعاب والكتب المتجددة كل ساعة.',
  watchlistTitle: 'قائمة المتابعة الشخصية',
  watchlistSub: 'تُحفظ محلياً في متصفحك فوراً بدون أي تسجيل دخول.',
  watchlistAdd: 'أضف لقائمتي',
  watchlistAdded: 'في قائمتك',
  watchlistEmpty: 'قائمتك فارغة حالياً. احفظ أي عمل للرجوع إليه لاحقاً.',
  similarHeading: 'أفضل 12 عمل (أفلام ومسلسلات وأنمي وألعاب وكتب) شبيهة بـ',
  similarSub: 'مرتبة عبر الوسائط الخمسة حسب تطابق الحمض القصصي ورادار المشاعر.',
  similarCta: 'استكشف كل الأعمال الشبيهة',
  vsHeading: 'مقارنة وجهاً لوجه',
  vsCta: 'قارن الآن',
  vsWinner: 'الأفضل لاستثمار وقتك',
  prevPage: 'السابق',
  nextPage: 'التالي',
  pageLabel: 'صفحة',
  shareTitle: 'شارك هذا التحليل:',
  copyLink: 'نسخ الرابط',
  copiedText: 'تم النسخ!',
  footerTag: 'موسوعة ميديا مستقلة للعالم العربي · مصادر قانونية فقط',
  footerAbout: 'من نحن',
  footerEditorial: 'سياسة التحرير',
  footerPrivacy: 'الخصوصية',
  footerTerms: 'الشروط',
  footerContact: 'تواصل معنا',
  breadcrumbHome: 'الرئيسية',
  noItemsFound: 'لا توجد أعمال مطابقة لهذا الفلتر حالياً.',
  languageLabel: 'النسخ الدولية',
  themeToggleLabel: 'تبديل المظهر',
  trustAboutTitle: 'عن موسوعة نبض الميديا العربية',
  trustAboutBody:
    'نسخة مستقلة مخصصة للمشاهد والقارئ العربي في مصر والسعودية والخليج، تربط بين السينما والدراما والأنمي والألعاب والكتب بمحرك الحمض القصصي ودليل المشاهدة العائلية بتحديث مستمر على مدار الساعة.',
  trustEditorialTitle: 'منهجية التقييم "يستاهل وقتك؟"',
  trustEditorialBody:
    'يجمع التقييم بين جودة السرد ورضا الجمهور والملاءمة العائلية دون كشف أي أحداث، مع توجيه الزائر للمنصات القانونية المرخصة فقط.',
  trustPrivacyTitle: 'سياسة الخصوصية',
  trustPrivacyBody: 'يتم حفظ قائمة المتابعة وتفضيلات المظهر في متصفحك فقط دون تتبع بيانات شخصية.',
  trustTermsTitle: 'شروط الاستخدام',
  trustTermsBody: 'تُجلب البيانات والبوسترات والأسعار من واجهات API عامة رسمية لأغراض التحليل والتعريف.',
  trustContactTitle: 'التواصل والتحرير',
  trustContactBody: 'للملاحظات أو الشراكات الرسمية: contact@world360hub.com',
};

const PARTIAL_EDITIONS: Record<Exclude<LangCode, 'en' | 'ar'>, Partial<UiDictionary>> = {
  es: {
    siteName: 'Media Pulse Español',
    tagline: 'Enciclopedia Cross-Media, ADN Narrativo y Guía Familiar sin Spoilers',
    navHome: 'Inicio',
    navMovies: 'Películas',
    navSeries: 'Series',
    navAnime: 'Anime',
    navGames: 'Juegos',
    navBooks: 'Libros',
    navDeals: 'Ofertas',
    navToday: 'Hoy',
    navDna: 'ADN Narrativo',
    navTrending: 'Tendencias',
    navWatchlist: 'Mi Lista',
    searchLabel: 'Buscar',
    heroTitleStart: 'Una Misma Esencia,',
    heroTitleHighlight: 'Cinco Mundos por Descubrir',
    worthTitle: '¿Vale tu Tiempo?',
    familyTitle: 'Guía de Visualización Familiar',
    familyFilterLabel: 'Solo Apto Familiar',
    emoTitle: 'Radar Emocional sin Spoilers',
    whereToTitle: 'Dónde Ver, Jugar o Leer Legalmente',
    dealsTitle: 'Ofertas de Videojuegos cada Hora y Gratis',
    todayTitle: 'Estrenos y Radar de Hoy',
    watchlistTitle: 'Tu Lista Personal',
    similarHeading: 'Obras Similares a',
    prevPage: 'Anterior',
    nextPage: 'Siguiente',
    copyLink: 'Copiar Enlace',
    copiedText: '¡Copiado!',
  },
  fr: {
    siteName: 'Média Pulse France',
    tagline: 'Encyclopédie Cross-Média, ADN Narratif & Radar Émotionnel sans Spoiler',
    navHome: 'Accueil',
    navMovies: 'Films',
    navSeries: 'Séries',
    navAnime: 'Anime',
    navGames: 'Jeux',
    navBooks: 'Livres',
    navDeals: 'Bons Plans',
    navToday: 'Sorties',
    navDna: 'ADN Narratif',
    navTrending: 'Tendances',
    navWatchlist: 'Ma Liste',
    searchLabel: 'Rechercher',
    heroTitleStart: 'Une Seule Émotion,',
    heroTitleHighlight: 'Cinq Univers à Explorer',
    worthTitle: 'Vaut-il votre Temps ?',
    familyTitle: 'Guide Famille & Âge',
    familyFilterLabel: 'Tout Public Uniquement',
    emoTitle: 'Radar Émotionnel sans Spoiler',
    whereToTitle: 'Où Regarder, Jouer ou Lire Légalement',
    dealsTitle: 'Promos Jeux Vidéo & Gratuits en Direct',
    todayTitle: 'Sorties & Radar du Jour',
    watchlistTitle: 'Ma Watchlist Personnelle',
    similarHeading: 'Œuvres Similaires à',
    prevPage: 'Précédent',
    nextPage: 'Suivant',
    copyLink: 'Copier le Lien',
    copiedText: 'Copié !',
  },
  de: {
    siteName: 'Media Pulse Deutsch',
    tagline: 'Cross-Media-Enzyklopädie, Story-DNA & Familien-Guide ohne Spoiler',
    navHome: 'Start',
    navMovies: 'Filme',
    navSeries: 'Serien',
    navAnime: 'Anime',
    navGames: 'Spiele',
    navBooks: 'Bücher',
    navDeals: 'Deals',
    navToday: 'Heute',
    navDna: 'Story-DNA',
    navTrending: 'Trends',
    navWatchlist: 'Merkliste',
    searchLabel: 'Suche',
    heroTitleStart: 'Ein Erzählgefühl,',
    heroTitleHighlight: 'Fünf Welten zum Entdecken',
    worthTitle: 'Lohnt sich deine Zeit?',
    familyTitle: 'Familien- & Altersfreigabe-Guide',
    familyFilterLabel: 'Nur Familientauglich',
    emoTitle: 'Spoilerfreies Emotions-Radar',
    whereToTitle: 'Wo legal streamen, spielen oder lesen',
    dealsTitle: 'Stündliche Game-Deals & Free-to-Play',
    todayTitle: 'Neuerscheinungen & Tages-Radar',
    watchlistTitle: 'Persönliche Merkliste',
    similarHeading: 'Ähnliche Werke wie',
    prevPage: 'Zurück',
    nextPage: 'Weiter',
    copyLink: 'Link kopieren',
    copiedText: 'Kopiert!',
  },
  pt: {
    siteName: 'Media Pulse Brasil',
    tagline: 'Enciclopédia Cross-Media, DNA Narrativo e Guia Familiar sem Spoilers',
    navHome: 'Início',
    navMovies: 'Filmes',
    navSeries: 'Séries',
    navAnime: 'Animes',
    navGames: 'Jogos',
    navBooks: 'Livros',
    navDeals: 'Ofertas',
    navToday: 'Hoje',
    navDna: 'DNA Narrativo',
    navTrending: 'Em Alta',
    navWatchlist: 'Minha Lista',
    searchLabel: 'Buscar',
    heroTitleStart: 'Uma Mesma Atmosfera,',
    heroTitleHighlight: 'Cinco Universos para Explorar',
    worthTitle: 'Vale o Seu Tempo?',
    familyTitle: 'Guia Familiar e Classificação',
    familyFilterLabel: 'Somente Para a Família',
    emoTitle: 'Radar Emocional sem Spoilers',
    whereToTitle: 'Onde Assistir, Jogar ou Ler Legalmente',
    dealsTitle: 'Promoções de Jogos e Grátis em Tempo Real',
    todayTitle: 'Lançamentos e Radar de Hoje',
    watchlistTitle: 'Sua Lista Pessoal',
    similarHeading: 'Obras Parecidas com',
    prevPage: 'Anterior',
    nextPage: 'Próximo',
    copyLink: 'Copiar Link',
    copiedText: 'Copiado!',
  },
  hi: {
    siteName: 'मीडिया पल्स भारत',
    tagline: 'क्रॉस-मीडिया विश्वकोश, स्टोरी DNA और स्पॉइलर-फ्री पारिवारिक गाइड',
    navHome: 'होम',
    navMovies: 'फ़िल्में',
    navSeries: 'सीरीज़',
    navAnime: 'एनीमे',
    navGames: 'गेम्स',
    navBooks: 'किताबें',
    navDeals: 'डील्स',
    navToday: 'आज नया',
    navDna: 'स्टोरी DNA',
    navTrending: 'ट्रेंडिंग',
    navWatchlist: 'वॉचलिस्ट',
    searchLabel: 'खोजें',
    heroTitleStart: 'एक कहानी का मिज़ाज,',
    heroTitleHighlight: 'पाँच दुनियाएँ खोजने को',
    worthTitle: 'क्या यह आपका समय लायक है?',
    familyTitle: 'पारिवारिक देखने की सुरक्षा गाइड',
    familyFilterLabel: 'केवल पारिवारिक',
    emoTitle: 'स्पॉइलर-फ्री इमोशनल रडार',
    whereToTitle: 'कानूनी रूप से कहाँ देखें, खेलें या पढ़ें',
    dealsTitle: 'हर घंटे गेम डील्स और मुफ़्त गेम्स',
    todayTitle: 'आज के नए रिलीज़ रडार',
    watchlistTitle: 'आपकी निजी वॉचलिस्ट',
    similarHeading: 'इससे मिलती-जुलती सर्वश्रेष्ठ रचनाएँ:',
    prevPage: 'पिछला',
    nextPage: 'अगला',
    copyLink: 'लिंक कॉपी करें',
    copiedText: 'कॉपी हो गया!',
  },
  ja: {
    siteName: 'メディアパルス日本',
    tagline: 'クロスメディア総合百科・物語DNA・ネタバレなし感情レーダー',
    navHome: 'ホーム',
    navMovies: '映画',
    navSeries: 'ドラマ',
    navAnime: 'アニメ',
    navGames: 'ゲーム',
    navBooks: '書籍',
    navDeals: 'セール',
    navToday: '新着',
    navDna: '物語DNA',
    navTrending: 'トレンド',
    navWatchlist: 'リスト',
    searchLabel: '検索',
    heroTitleStart: 'ひとつの物語の魂で、',
    heroTitleHighlight: '5つのメディアを旅する',
    worthTitle: 'あなたの時間に値する？',
    familyTitle: 'ファミリー視聴・年齢ガイド',
    familyFilterLabel: '全年齢・家族向けのみ',
    emoTitle: 'ネタバレなし感情レーダー',
    whereToTitle: '公式に視聴・プレイ・購読できる場所',
    dealsTitle: '毎時更新ゲームセール＆無料タイトル',
    todayTitle: '本日の新作・放送レーダー',
    watchlistTitle: 'マイ・ウォッチリスト',
    similarHeading: '同じ物語DNAを持つおすすめ作品:',
    prevPage: '前へ',
    nextPage: '次へ',
    copyLink: 'リンクをコピー',
    copiedText: 'コピー完了!',
  },
};

export function getUi(lang: LangCode): UiDictionary {
  if (lang === 'ar') return AR_DICT;
  if (lang === 'en') return EN_DICT;
  return { ...EN_DICT, ...PARTIAL_EDITIONS[lang] };
}
