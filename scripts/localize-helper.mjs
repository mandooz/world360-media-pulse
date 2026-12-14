const GENRE_MAP = {
  Action: { ar: 'أكشن', es: 'Acción', fr: 'Action', de: 'Action', pt: 'Ação', hi: 'एक्शन', ja: 'アクション' },
  Adventure: { ar: 'مغامرة', es: 'Aventura', fr: 'Aventure', de: 'Abenteuer', pt: 'Aventura', hi: 'एडवेंचर', ja: 'アドベンチャー' },
  Drama: { ar: 'دراما', es: 'Drama', fr: 'Drame', de: 'Drama', pt: 'Drama', hi: 'ड्रामा', ja: 'ドラマ' },
  Fantasy: { ar: 'فانتازيا', es: 'Fantasía', fr: 'Fantastique', de: 'Fantasy', pt: 'Fantasia', hi: 'फ़ैंटेसी', ja: 'ファンタジー' },
  Mystery: { ar: 'غموض', es: 'Misterio', fr: 'Mystère', de: 'Mystery', pt: 'Mistério', hi: 'रहस्य', ja: 'ミステリー' },
  'Sci-Fi': { ar: 'خيال علمي', es: 'Ciencia Ficción', fr: 'Science-Fiction', de: 'Sci-Fi', pt: 'Ficção Científica', hi: 'साइंस-फ़िक्शन', ja: 'SF' },
  Psychological: { ar: 'نفسي', es: 'Psicológico', fr: 'Psychologique', de: 'Psychologie', pt: 'Psicológico', hi: 'मनोवैज्ञानिक', ja: '心理' },
  Thriller: { ar: 'تشويق', es: 'Thriller', fr: 'Thriller', de: 'Thriller', pt: 'Suspense', hi: 'थ्रिलर', ja: 'サスペンス' },
  RPG: { ar: 'تقمص أدوار RPG', es: 'RPG', fr: 'RPG', de: 'Rollenspiel', pt: 'RPG', hi: 'RPG', ja: 'RPG' },
  History: { ar: 'تاريخ', es: 'Historia', fr: 'Histoire', de: 'Geschichte', pt: 'História', hi: 'इतिहास', ja: '歴史' },
  Classic: { ar: 'كلاسيكي', es: 'Clásico', fr: 'Classique', de: 'Klassiker', pt: 'Clássico', hi: 'क्लासिक', ja: '名作' },
  Comedy: { ar: 'كوميديا', es: 'Comedia', fr: 'Comédie', de: 'Komödie', pt: 'Comédia', hi: 'कॉमेडी', ja: 'コメディ' },
  Horror: { ar: 'رعب', es: 'Terror', fr: 'Horreur', de: 'Horror', pt: 'Terror', hi: 'हॉरर', ja: 'ホラー' },
  Shooter: { ar: 'تصويب', es: 'Shooter', fr: 'Tir', de: 'Shooter', pt: 'Tiro', hi: 'शूटर', ja: 'シューティング' },
  Indie: { ar: 'مستقل', es: 'Indie', fr: 'Indépendant', de: 'Indie', pt: 'Indie', hi: 'इंडी', ja: 'インディー' },
};

const TYPE_NOUN = {
  movie: { en: 'film', ar: 'فيلم', es: 'Película', fr: 'Film', de: 'Film', pt: 'Filme', hi: 'फ़िल्म', ja: '映画' },
  series: { en: 'series', ar: 'مسلسل', es: 'Serie', fr: 'Série', de: 'Serie', pt: 'Série', hi: 'सीरीज़', ja: 'ドラマ' },
  anime: { en: 'anime', ar: 'أنمي', es: 'Anime', fr: 'Anime', de: 'Anime', pt: 'Anime', hi: 'एनीमे', ja: 'アニメ' },
  game: { en: 'game', ar: 'لعبة', es: 'Videojuego', fr: 'Jeu', de: 'Spiel', pt: 'Jogo', hi: 'गेम', ja: 'ゲーム' },
  book: { en: 'book', ar: 'كتاب', es: 'Libro', fr: 'Livre', de: 'Buch', pt: 'Livro', hi: 'किताब', ja: '書籍' },
};

function translateGenres(genres, lang) {
  if (lang === 'en') return genres.slice(0, 2).join(' & ');
  return genres
    .slice(0, 2)
    .map((g) => GENRE_MAP[g]?.[lang] || g)
    .join(' · ');
}

export function buildLocalizedTranslations(item, customHooks = {}) {
  const creator = item.creators?.[0] || item.sourcePlatform;
  const score = item.worthScore;
  const t = TYPE_NOUN[item.type] || TYPE_NOUN.movie;

  const autoHooks = {
    en: `${creator} · ${translateGenres(item.genres, 'en')} ${t.en} (${item.year}) rated ${score}/100 Worth Your Time.`,
    ar: `${t.ar} ${translateGenres(item.genres, 'ar')} من إبداع ${creator} (${item.year}) — تقييم الاستحقاق ${score}/100.`,
    es: `${t.es} de ${translateGenres(item.genres, 'es')} por ${creator} (${item.year}) · Índice ${score}/100.`,
    fr: `${t.fr} (${translateGenres(item.genres, 'fr')}) signé ${creator} (${item.year}) · Note ${score}/100.`,
    de: `${t.de} (${translateGenres(item.genres, 'de')}) von ${creator} (${item.year}) · Zeit-Wert ${score}/100.`,
    pt: `${t.pt} de ${translateGenres(item.genres, 'pt')} por ${creator} (${item.year}) · Nota ${score}/100.`,
    hi: `${creator} की ${translateGenres(item.genres, 'hi')} ${t.hi} (${item.year}) — वर्थ स्कोर ${score}/100।`,
    ja: `${creator}による${translateGenres(item.genres, 'ja')}${t.ja}（${item.year}年）· 満足度 ${score}/100。`,
  };

  const tierMap = {
    'must-experience': {
      en: 'Essential milestone — high emotional & craft return per hour invested.',
      ar: 'عمل استثنائي لا يُفوّت — عائد درامي وفني هائل مقارنة بوقتك.',
      es: 'Imprescindible — retorno narrativo y técnico sobresaliente por cada hora.',
      fr: 'Incontournable — un retour émotionnel et artistique exceptionnel.',
      de: 'Pflichtprogramm — herausragende Erzählkunst pro investierter Stunde.',
      pt: 'Obrigatório — retorno emocional e artístico acima da média.',
      hi: 'बेहद ख़ास — आपके समय का हर मिनट पूरी तरह वसूल करती रचना।',
      ja: '必見の傑作 — 費やした時間に対して圧倒的な余韻と完成度を誇る。',
    },
    'strong-pick': {
      en: 'Strong, tightly crafted pick well worth queuing this week.',
      ar: 'اختيار قوي ومتماسك يستحق أن يكون في قائمتك هذا الأسبوع.',
      es: 'Apuesta muy sólida que merece un lugar prioritario esta semana.',
      fr: 'Un choix solide et maîtrisé qui mérite pleinement votre temps.',
      de: 'Starke, rundum gelungene Empfehlung für diese Woche.',
      pt: 'Escolha forte e muito bem executada para maratonar nesta semana.',
      hi: 'मज़बूत और संतुलित पसंद — इस सप्ताह देखने या खेलने लायक।',
      ja: '完成度の高い良作 — 今週のウォッチリストに自信を持って推せる一作。',
    },
    'niche-gem': {
      en: 'Cult favorite with unforgettable atmosphere for fans of this mood.',
      ar: 'جوهرة لمحبي هذا اللون — أجواء متفردة يصعب تكرارها.',
      es: 'Joya de culto con una atmósfera inolvidable para fans del género.',
      fr: 'Pépite culte à l’atmosphère singulière pour les passionnés du genre.',
      de: 'Geheimtipp mit unverwechselbarer Atmosphäre für Genre-Kenner.',
      pt: 'Joia cult com atmosfera marcante para quem aprecia o estilo.',
      hi: 'खास मिज़ाज वालों के लिए अनमोल रत्न — यादगार माहौल।',
      ja: '通好みの名作 — この空気感が刺さる人には忘れられない一作。',
    },
    'mood-pick': {
      en: 'Best enjoyed when you crave this exact pace and emotional tone.',
      ar: 'أفضل ما يُستمتع به عندما تبحث تحديداً عن هذا الإيقاع والمزاج.',
      es: 'Se disfruta al máximo cuando buscas exactamente este ritmo y tono.',
      fr: 'Idéal lorsque vous recherchez précisément ce rythme et cette tonalité.',
      de: 'Am besten zu genießen, wenn genau diese Stimmung gesucht wird.',
      pt: 'Ideal para quando você busca exatamente esse clima e ritmo.',
      hi: 'सही मूड में देखने पर बेहतरीन अनुभव देती है।',
      ja: 'このテンポと空気感を求めている夜にぴったりの作品。',
    },
  };

  const verdict = tierMap[item.worthTier] || tierMap['strong-pick'];
  const langs = ['en', 'ar', 'es', 'fr', 'de', 'pt', 'hi', 'ja'];
  const out = {};
  for (const lang of langs) {
    const existing = item.translations?.[lang];
    const isFallbackEnglish =
      lang !== 'en' &&
      existing?.tagline &&
      customHooks.en &&
      existing.tagline === customHooks.en;

    out[lang] = {
      title: existing?.title || (lang === 'ja' ? item.originalTitle || item.title : item.title),
      tagline:
        customHooks[lang] ||
        (!isFallbackEnglish && existing?.tagline ? existing.tagline : autoHooks[lang]),
      verdict: verdict[lang],
      spoilerFreeHook: `${translateGenres(item.genres, lang)} · ${item.runtimeLabel}`,
    };
  }
  return out;
}
