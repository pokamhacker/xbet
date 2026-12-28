/**
 * Détection stricte des 6 principaux championnats (UCL, EPL, LaLiga, Serie A, Europa League, UECL)
 * et règles d'éligibilité au "Bonus, Bonus pari combiné" (combinés >= 3 événements hors FIFA/Poker).
 */

export type PrincipalLeagueCode =
  | 'UCL'
  | 'EPL'
  | 'LaLiga'
  | 'Serie A'
  | 'Europa League'
  | 'UECL';

const stripAccents = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const isBonusEventLike = (ev: any): boolean => {
  if (!ev) return false;
  if (ev.isBonus) return true;
  const sport = stripAccents(String(ev.sport || ''));
  const league = stripAccents(String(ev.league || ''));
  const pred = stripAccents(String(ev.prediction || ev.market || ''));
  const home = stripAccents(
    typeof ev.homeTeam === 'string' ? ev.homeTeam : String(ev.homeTeam?.name || '')
  );
  return (
    sport === 'bonus' ||
    league === 'bonus' ||
    home === 'bonus' ||
    pred.includes('bonus pari combin')
  );
};

export const isPokerEventLike = (ev: any): boolean => {
  if (!ev) return false;
  if (ev.isPoker) return true;
  const cat = stripAccents(String(ev.gameCategory || ''));
  const sport = stripAccents(String(ev.sport || ''));
  const league = stripAccents(String(ev.league || ''));
  const badge = stripAccents(String(ev.badge || ''));
  return (
    cat === 'poker' ||
    sport.includes('poker') ||
    sport.includes('tvbet') ||
    league.includes('poker') ||
    league.includes('tvbet') ||
    badge === 'poke' ||
    badge === 'poker'
  );
};

export const isFifaEventLike = (ev: any): boolean => {
  if (!ev || isBonusEventLike(ev) || isPokerEventLike(ev)) return false;
  if (ev.isFifa) return true;
  const cat = stripAccents(String(ev.gameCategory || ''));
  const sport = stripAccents(String(ev.sport || ''));
  const league = stripAccents(String(ev.league || ''));
  const home = stripAccents(
    typeof ev.homeTeam === 'string' ? ev.homeTeam : String(ev.homeTeam?.name || '')
  );
  const away = stripAccents(
    typeof ev.awayTeam === 'string' ? ev.awayTeam : String(ev.awayTeam?.name || '')
  );
  // Exclure la "Coupe du Monde FIFA" réelle (football international) qui n'est pas eSport FIFA
  const isRealWorldCup =
    (league.includes('coupe du monde fifa') || league.includes('fifa world cup')) &&
    !sport.includes('fifa') &&
    cat !== 'esports';
  if (isRealWorldCup) return false;

  return (
    cat === 'esports' ||
    sport.includes('fifa') ||
    league.startsWith('fifa') ||
    league.includes('fifa.') ||
    league.includes('fifa ') ||
    league.includes('fc 24') ||
    league.includes('fc 25') ||
    league.includes('fc 26') ||
    league.includes('5x5 rush') ||
    league.includes('3x3') ||
    league.includes('4x4') ||
    home.includes('fifa') ||
    away.includes('fifa')
  );
};

export const isFifaCouponLike = (coupon: any, events?: any[]): boolean => {
  if (!coupon && (!events || events.length === 0)) return false;
  const list = events && events.length > 0 ? events : coupon?.events || [];
  const nonBonus = list.filter((e: any) => !isBonusEventLike(e));
  if (nonBonus.length > 0 && nonBonus.some((e: any) => isFifaEventLike(e))) {
    return true;
  }
  if (coupon && isFifaEventLike(coupon)) {
    return true;
  }
  const typeStr = stripAccents(String(coupon?.type || ''));
  if (typeStr.includes('fifa')) return true;
  return false;
};

export const isPokerCouponLike = (coupon: any, events?: any[]): boolean => {
  if (!coupon && (!events || events.length === 0)) return false;
  const list = events && events.length > 0 ? events : coupon?.events || [];
  if (list.some((e: any) => isPokerEventLike(e))) return true;
  if (coupon && isPokerEventLike(coupon)) return true;
  return false;
};

/**
 * Retourne le badge court parmi les 6 principaux championnats :
 * UCL, EPL, LaLiga, Serie A, Europa League, UECL.
 * Retourne null pour FIFA, Poker, Bonus, compétitions féminines/jeunes/D2 ou autres ligues.
 */
export const getPrincipalLeagueBadge = (
  evOrLeague: any
): PrincipalLeagueCode | null => {
  if (!evOrLeague) return null;

  if (typeof evOrLeague === 'object') {
    if (
      isBonusEventLike(evOrLeague) ||
      isPokerEventLike(evOrLeague) ||
      isFifaEventLike(evOrLeague)
    ) {
      return null;
    }
  }

  const rawLeague =
    typeof evOrLeague === 'string'
      ? evOrLeague
      : String(evOrLeague.league || evOrLeague.tournamentName || evOrLeague.badge || '');
  const rawBadge =
    typeof evOrLeague === 'object' ? String(evOrLeague.badge || '') : '';

  const text = stripAccents(rawLeague);
  const badgeNorm = stripAccents(rawBadge);
  if (!text && !badgeNorm) return null;

  // Exclusions globales (FIFA eSport, femmes, jeunes, coupes nationales, D2)
  const excludedKeywords = [
    'femmes',
    'feminin',
    'women',
    'femminile',
    'youth',
    'u17',
    'u19',
    'u20',
    'u21',
    'u23',
    'primavera',
    'reserves',
    'amateur',
    'futsal',
    'beach',
    'cyber',
    'esport',
    'fc 24',
    'fc 25',
    'fc 26',
    '3x3',
    '4x4',
    '5x5',
  ];
  if (excludedKeywords.some((kw) => text.includes(kw))) {
    return null;
  }

  // 1. UECL (vérifier AVANT Europa League car "Europa Conference League" contient "europa")
  if (
    text.includes('conference league') ||
    text.includes('ligue de conference') ||
    text.includes('ligue conference') ||
    text.includes('ligue europa conference') ||
    text.includes('europa conference') ||
    /\buecl\b/.test(text) ||
    badgeNorm === 'uecl'
  ) {
    if (!text.includes('fifa')) return 'UECL';
  }

  // 2. Europa League
  if (
    (text.includes('europa league') || text.includes('ligue europa')) &&
    !text.includes('conference') &&
    !text.includes('fifa')
  ) {
    return 'Europa League';
  }
  if (badgeNorm === 'europa league' || badgeNorm === 'uel') {
    return 'Europa League';
  }

  // 3. UCL (UEFA Champions League)
  if (
    (text.includes('champions league') ||
      text.includes('ligue des champions') ||
      /\bucl\b/.test(text) ||
      badgeNorm === 'ucl') &&
    !text.includes('afc ') &&
    !text.includes('caf ') &&
    !text.includes('concacaf') &&
    !text.includes('ofc ') &&
    !text.includes('asie') &&
    !text.includes('afrique') &&
    !text.includes('fifa')
  ) {
    return 'UCL';
  }

  // 4. EPL (Angleterre. Premier League uniquement — pas Russie, Écosse, Égypte, Premier League 2, etc.)
  const nonEnglishCountries = [
    'russie',
    'russia',
    'ecosse',
    'scotland',
    'ukraine',
    'egypt',
    'egypte',
    'ghana',
    'kenya',
    'nigeria',
    'canada',
    'bielorussie',
    'belarus',
    'armenie',
    'kazakhstan',
    'azerbaidjan',
    'israel',
    'irlande',
    'ireland',
    'galles',
    'wales',
    'malte',
    'malta',
    'singapour',
    'hong kong',
    'thailande',
    'jamaique',
    'afrique du sud',
    'south africa',
    'indonesie',
    'inde',
    'premiere ligue',
    'premier league 2',
    'championship',
    'league one',
    'league two',
    'coupe',
    'cup',
    'trophy',
  ];
  const isNonEnglishPL = nonEnglishCountries.some((c) => text.includes(c));
  if (
    !isNonEnglishPL &&
    (text.includes('premier league') || /\bepl\b/.test(text) || badgeNorm === 'epl')
  ) {
    return 'EPL';
  }

  // 5. LaLiga (Espagne. La Liga — pas LaLiga 2 / Hypermotion / Segunda / Copa)
  const isLaLigaExcluded =
    text.includes('laliga 2') ||
    text.includes('la liga 2') ||
    text.includes('laliga2') ||
    text.includes('hypermotion') ||
    text.includes('segunda') ||
    text.includes('copa') ||
    text.includes('coupe') ||
    text.includes('supercopa');
  if (
    !isLaLigaExcluded &&
    (text.includes('la liga') ||
      text.includes('laliga') ||
      (text.includes('espagne') && text.includes('primera')) ||
      (text.includes('spain') && text.includes('primera')) ||
      badgeNorm === 'laliga' ||
      badgeNorm === 'la liga')
  ) {
    return 'LaLiga';
  }

  // 6. Serie A (Italie. Série A — pas Brésil, Équateur, Serie B, Coppa)
  const isSerieAExcluded =
    text.includes('bresil') ||
    text.includes('brazil') ||
    text.includes('brasileir') ||
    text.includes('equateur') ||
    text.includes('ecuador') ||
    text.includes('serie b') ||
    text.includes('serie c') ||
    text.includes('coppa') ||
    text.includes('coupe') ||
    text.includes('supercoppa');
  if (
    !isSerieAExcluded &&
    (/\bserie a\b/.test(text) || badgeNorm === 'serie a')
  ) {
    return 'Serie A';
  }

  return null;
};

/**
 * Calcule le badge principal affiché sur l'en-tête d'un ticket (Historique et Détail).
 * - Si plusieurs championnats principaux distincts figurent dans le combiné -> "Principaux événements : N"
 * - Si un seul championnat principal distinct figure -> son nom court (ex: "EPL", "LaLiga", "Serie A", "UCL", "Europa League", "UECL")
 * - Si aucun -> null
 */
export const getCouponPrincipalBadge = (
  coupon: any,
  eventsOverride?: any[]
): string | null => {
  if (!coupon && (!eventsOverride || eventsOverride.length === 0)) return null;
  const isSpecialArcadeGame = (x: any): boolean => {
    if (!x) return false;
    const txt = `${x.sport || ''} ${x.league || ''} ${x.gameCategory || ''} ${x.badge || ''}`.toLowerCase();
    return (
      Boolean(x.isYahtzee) ||
      Boolean(x.isIndianPoker) ||
      txt.includes('yahtzee') ||
      txt.includes("poker d'as") ||
      txt.includes('indianpoker') ||
      txt.includes('indian poker') ||
      txt.includes('cyber poker')
    );
  };

  const rawEvents: any[] =
    eventsOverride && eventsOverride.length > 0
      ? eventsOverride
      : coupon?.events || [];

  // Sur un combiné mixte (ex: Football EPL + Yahtzee), on évalue chaque événement individuellement
  // au lieu de rejeter tout le ticket si l'un d'eux est spécial.
  if (rawEvents.length === 0) {
    if (isFifaCouponLike(coupon) || isPokerCouponLike(coupon) || isSpecialArcadeGame(coupon)) {
      return null;
    }
    const fallback = getPrincipalLeagueBadge(coupon?.league || coupon?.badge);
    return fallback || null;
  }

  const distinctLeagues = new Set<PrincipalLeagueCode>();
  for (const ev of rawEvents) {
    if (
      isBonusEventLike(ev) ||
      isPokerEventLike(ev) ||
      isFifaEventLike(ev) ||
      isSpecialArcadeGame(ev)
    ) {
      continue;
    }
    const code = getPrincipalLeagueBadge(ev);
    if (code) distinctLeagues.add(code);
  }

  if (distinctLeagues.size === 0) return null;
  if (distinctLeagues.size === 1) {
    return Array.from(distinctLeagues)[0];
  }
  return `Principaux événements : ${distinctLeagues.size}`;
};

/**
 * Indique si un combiné doit afficher la carte "Bonus, Bonus pari combiné" dans l'interface Détail :
 * Présent sur tous les combinés à partir de 3 événements, à l'exception des FIFA (et Poker/TVBet).
 */
export const shouldShowCombineBonus = (
  coupon: any,
  eventsOverride?: any[]
): boolean => {
  if (!coupon && (!eventsOverride || eventsOverride.length === 0)) return false;
  if (isFifaCouponLike(coupon, eventsOverride)) return false;
  if (isPokerCouponLike(coupon, eventsOverride)) return false;
  const checkSpecial = (x: any): boolean => {
    if (!x) return false;
    const txt = `${x.sport || ''} ${x.league || ''} ${x.gameCategory || ''} ${x.badge || ''}`.toLowerCase();
    return (
      Boolean(x.isYahtzee) ||
      Boolean(x.isIndianPoker) ||
      txt.includes('yahtzee') ||
      txt.includes("poker d'as") ||
      txt.includes('indianpoker') ||
      txt.includes('indian poker') ||
      txt.includes('cyber poker')
    );
  };
  const list: any[] =
    eventsOverride && eventsOverride.length > 0
      ? eventsOverride
      : coupon?.events || [];
  if (list.length > 0 ? list.every(checkSpecial) : checkSpecial(coupon)) return false;
  const realMatchEvents = list.filter((e: any) => !isBonusEventLike(e));

  const isCombine =
    realMatchEvents.length >= 3 ||
    ((coupon?.type === 'Combiné' ||
      String(coupon?.type || '').toLowerCase().includes('combin')) &&
      realMatchEvents.length >= 3);

  return isCombine && realMatchEvents.length >= 3;
};

/**
 * Multiplicateur standard du Bonus pari combiné 1xBet :
 * 3 évts -> 1.03, 4 -> 1.04, ..., 9 -> 1.09, 10+ -> 1.1
 */
export const computeCombineBonusOdd = (matchCount: number): number => {
  if (matchCount < 3) return 1;
  if (matchCount >= 10) return 1.1;
  return Number((1 + matchCount * 0.01).toFixed(2));
};
