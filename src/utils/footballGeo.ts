/**
 * Référentiel géographique et de classification pour le catalogue API-Football V3.
 * Couvre l'ensemble des pays FIFA/API-Sports, continents (Europe, Afrique, Amérique du Sud,
 * Amérique du Nord, Asie, Océanie, International), noms français/anglais, détection féminine
 * et hiérarchie naturelle des divisions au sein de chaque pays.
 */

export type FootballContinent =
  | 'Europe'
  | 'Afrique'
  | 'Amérique du Sud'
  | 'Amérique du Nord'
  | 'Asie'
  | 'Océanie'
  | 'International';

export interface CountryGeoInfo {
  apiName: string;
  nameFr: string;
  continent: FootballContinent;
  iso2?: string;
}

export function normalizeGeoKey(input?: string | null): string {
  return String(input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`\-_.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const COUNTRY_GEO_TABLE: Array<[string, string, FootballContinent, string?]> = [
  // ==================== EUROPE ====================
  ['Albania', 'Albanie', 'Europe', 'al'],
  ['Andorra', 'Andorre', 'Europe', 'ad'],
  ['Armenia', 'Arménie', 'Europe', 'am'],
  ['Austria', 'Autriche', 'Europe', 'at'],
  ['Azerbaijan', 'Azerbaïdjan', 'Europe', 'az'],
  ['Belarus', 'Biélorussie', 'Europe', 'by'],
  ['Belgium', 'Belgique', 'Europe', 'be'],
  ['Bosnia', 'Bosnie-Herzégovine', 'Europe', 'ba'],
  ['Bosnia-and-Herzegovina', 'Bosnie-Herzégovine', 'Europe', 'ba'],
  ['Bulgaria', 'Bulgarie', 'Europe', 'bg'],
  ['Crimea', 'Crimée', 'Europe'],
  ['Croatia', 'Croatie', 'Europe', 'hr'],
  ['Cyprus', 'Chypre', 'Europe', 'cy'],
  ['Czech-Republic', 'République Tchèque', 'Europe', 'cz'],
  ['Czechia', 'République Tchèque', 'Europe', 'cz'],
  ['Denmark', 'Danemark', 'Europe', 'dk'],
  ['England', 'Angleterre', 'Europe', 'gb-eng'],
  ['Estonia', 'Estonie', 'Europe', 'ee'],
  ['Faroe-Islands', 'Îles Féroé', 'Europe', 'fo'],
  ['Finland', 'Finlande', 'Europe', 'fi'],
  ['France', 'France', 'Europe', 'fr'],
  ['Georgia', 'Géorgie', 'Europe', 'ge'],
  ['Germany', 'Allemagne', 'Europe', 'de'],
  ['Gibraltar', 'Gibraltar', 'Europe', 'gi'],
  ['Greece', 'Grèce', 'Europe', 'gr'],
  ['Hungary', 'Hongrie', 'Europe', 'hu'],
  ['Iceland', 'Islande', 'Europe', 'is'],
  ['Ireland', 'Irlande', 'Europe', 'ie'],
  ['Israel', 'Israël', 'Europe', 'il'],
  ['Italy', 'Italie', 'Europe', 'it'],
  ['Kazakhstan', 'Kazakhstan', 'Europe', 'kz'],
  ['Kosovo', 'Kosovo', 'Europe', 'xk'],
  ['Latvia', 'Lettonie', 'Europe', 'lv'],
  ['Liechtenstein', 'Liechtenstein', 'Europe', 'li'],
  ['Lithuania', 'Lituanie', 'Europe', 'lt'],
  ['Luxembourg', 'Luxembourg', 'Europe', 'lu'],
  ['Macedonia', 'Macédoine du Nord', 'Europe', 'mk'],
  ['North-Macedonia', 'Macédoine du Nord', 'Europe', 'mk'],
  ['Malta', 'Malte', 'Europe', 'mt'],
  ['Moldova', 'Moldavie', 'Europe', 'md'],
  ['Montenegro', 'Monténégro', 'Europe', 'me'],
  ['Netherlands', 'Pays-Bas', 'Europe', 'nl'],
  ['Northern-Ireland', 'Irlande du Nord', 'Europe', 'gb-nir'],
  ['Norway', 'Norvège', 'Europe', 'no'],
  ['Poland', 'Pologne', 'Europe', 'pl'],
  ['Portugal', 'Portugal', 'Europe', 'pt'],
  ['Romania', 'Roumanie', 'Europe', 'ro'],
  ['Russia', 'Russie', 'Europe', 'ru'],
  ['San-Marino', 'Saint-Marin', 'Europe', 'sm'],
  ['Scotland', 'Écosse', 'Europe', 'gb-sct'],
  ['Serbia', 'Serbie', 'Europe', 'rs'],
  ['Slovakia', 'Slovaquie', 'Europe', 'sk'],
  ['Slovenia', 'Slovénie', 'Europe', 'si'],
  ['Spain', 'Espagne', 'Europe', 'es'],
  ['Sweden', 'Suède', 'Europe', 'se'],
  ['Switzerland', 'Suisse', 'Europe', 'ch'],
  ['Turkey', 'Turquie', 'Europe', 'tr'],
  ['Turkiye', 'Turquie', 'Europe', 'tr'],
  ['Ukraine', 'Ukraine', 'Europe', 'ua'],
  ['Wales', 'Pays de Galles', 'Europe', 'gb-wls'],

  // ==================== AFRIQUE ====================
  ['Algeria', 'Algérie', 'Afrique', 'dz'],
  ['Angola', 'Angola', 'Afrique', 'ao'],
  ['Benin', 'Bénin', 'Afrique', 'bj'],
  ['Botswana', 'Botswana', 'Afrique', 'bw'],
  ['Burkina-Faso', 'Burkina Faso', 'Afrique', 'bf'],
  ['Burundi', 'Burundi', 'Afrique', 'bi'],
  ['Cameroon', 'Cameroun', 'Afrique', 'cm'],
  ['Cape-Verde', 'Cap-Vert', 'Afrique', 'cv'],
  ['Central-African-Republic', 'Centrafrique', 'Afrique', 'cf'],
  ['Chad', 'Tchad', 'Afrique', 'td'],
  ['Comoros', 'Comores', 'Afrique', 'km'],
  ['Congo', 'Congo', 'Afrique', 'cg'],
  ['Congo-DR', 'RD Congo', 'Afrique', 'cd'],
  ['DR-Congo', 'RD Congo', 'Afrique', 'cd'],
  ['Djibouti', 'Djibouti', 'Afrique', 'dj'],
  ['Egypt', 'Égypte', 'Afrique', 'eg'],
  ['Equatorial-Guinea', 'Guinée équatoriale', 'Afrique', 'gq'],
  ['Eritrea', 'Érythrée', 'Afrique', 'er'],
  ['Eswatini', 'Eswatini', 'Afrique', 'sz'],
  ['Swaziland', 'Eswatini', 'Afrique', 'sz'],
  ['Ethiopia', 'Éthiopie', 'Afrique', 'et'],
  ['Gabon', 'Gabon', 'Afrique', 'ga'],
  ['Gambia', 'Gambie', 'Afrique', 'gm'],
  ['Ghana', 'Ghana', 'Afrique', 'gh'],
  ['Guinea', 'Guinée', 'Afrique', 'gn'],
  ['Guinea-Bissau', 'Guinée-Bissau', 'Afrique', 'gw'],
  ['Ivory-Coast', "Côte d'Ivoire", 'Afrique', 'ci'],
  ['Kenya', 'Kenya', 'Afrique', 'ke'],
  ['Lesotho', 'Lesotho', 'Afrique', 'ls'],
  ['Liberia', 'Liberia', 'Afrique', 'lr'],
  ['Libya', 'Libye', 'Afrique', 'ly'],
  ['Madagascar', 'Madagascar', 'Afrique', 'mg'],
  ['Malawi', 'Malawi', 'Afrique', 'mw'],
  ['Mali', 'Mali', 'Afrique', 'ml'],
  ['Mauritania', 'Mauritanie', 'Afrique', 'mr'],
  ['Mauritius', 'Maurice', 'Afrique', 'mu'],
  ['Morocco', 'Maroc', 'Afrique', 'ma'],
  ['Mozambique', 'Mozambique', 'Afrique', 'mz'],
  ['Namibia', 'Namibie', 'Afrique', 'na'],
  ['Niger', 'Niger', 'Afrique', 'ne'],
  ['Nigeria', 'Nigeria', 'Afrique', 'ng'],
  ['Reunion', 'La Réunion', 'Afrique', 're'],
  ['Rwanda', 'Rwanda', 'Afrique', 'rw'],
  ['Sao-Tome-and-Principe', 'Sao Tomé-et-Principe', 'Afrique', 'st'],
  ['Senegal', 'Sénégal', 'Afrique', 'sn'],
  ['Seychelles', 'Seychelles', 'Afrique', 'sc'],
  ['Sierra-Leone', 'Sierra Leone', 'Afrique', 'sl'],
  ['Somalia', 'Somalie', 'Afrique', 'so'],
  ['South-Africa', 'Afrique du Sud', 'Afrique', 'za'],
  ['South-Sudan', 'Soudan du Sud', 'Afrique', 'ss'],
  ['Sudan', 'Soudan', 'Afrique', 'sd'],
  ['Tanzania', 'Tanzanie', 'Afrique', 'tz'],
  ['Togo', 'Togo', 'Afrique', 'tg'],
  ['Tunisia', 'Tunisie', 'Afrique', 'tn'],
  ['Uganda', 'Ouganda', 'Afrique', 'ug'],
  ['Zambia', 'Zambie', 'Afrique', 'zm'],
  ['Zanzibar', 'Zanzibar', 'Afrique', 'tz'],
  ['Zimbabwe', 'Zimbabwe', 'Afrique', 'zw'],

  // ==================== AMÉRIQUE DU SUD ====================
  ['Argentina', 'Argentine', 'Amérique du Sud', 'ar'],
  ['Bolivia', 'Bolivie', 'Amérique du Sud', 'bo'],
  ['Brazil', 'Brésil', 'Amérique du Sud', 'br'],
  ['Chile', 'Chili', 'Amérique du Sud', 'cl'],
  ['Colombia', 'Colombie', 'Amérique du Sud', 'co'],
  ['Ecuador', 'Équateur', 'Amérique du Sud', 'ec'],
  ['Guyana', 'Guyana', 'Amérique du Sud', 'gy'],
  ['Paraguay', 'Paraguay', 'Amérique du Sud', 'py'],
  ['Peru', 'Pérou', 'Amérique du Sud', 'pe'],
  ['Surinam', 'Suriname', 'Amérique du Sud', 'sr'],
  ['Suriname', 'Suriname', 'Amérique du Sud', 'sr'],
  ['Uruguay', 'Uruguay', 'Amérique du Sud', 'uy'],
  ['Venezuela', 'Venezuela', 'Amérique du Sud', 've'],

  // ==================== AMÉRIQUE DU NORD & CENTRALE / CARAÏBES ====================
  ['Antigua-And-Barbuda', 'Antigua-et-Barbuda', 'Amérique du Nord', 'ag'],
  ['Aruba', 'Aruba', 'Amérique du Nord', 'aw'],
  ['Bahamas', 'Bahamas', 'Amérique du Nord', 'bs'],
  ['Barbados', 'Barbade', 'Amérique du Nord', 'bb'],
  ['Belize', 'Belize', 'Amérique du Nord', 'bz'],
  ['Bermuda', 'Bermudes', 'Amérique du Nord', 'bm'],
  ['Canada', 'Canada', 'Amérique du Nord', 'ca'],
  ['Cayman-Islands', 'Îles Caïmans', 'Amérique du Nord', 'ky'],
  ['Costa-Rica', 'Costa Rica', 'Amérique du Nord', 'cr'],
  ['Cuba', 'Cuba', 'Amérique du Nord', 'cu'],
  ['Curacao', 'Curaçao', 'Amérique du Nord', 'cw'],
  ['Dominica', 'Dominique', 'Amérique du Nord', 'dm'],
  ['Dominican-Republic', 'République dominicaine', 'Amérique du Nord', 'do'],
  ['El-Salvador', 'Salvador', 'Amérique du Nord', 'sv'],
  ['Grenada', 'Grenade', 'Amérique du Nord', 'gd'],
  ['Guadeloupe', 'Guadeloupe', 'Amérique du Nord', 'gp'],
  ['Guatemala', 'Guatemala', 'Amérique du Nord', 'gt'],
  ['Haiti', 'Haïti', 'Amérique du Nord', 'ht'],
  ['Honduras', 'Honduras', 'Amérique du Nord', 'hn'],
  ['Jamaica', 'Jamaïque', 'Amérique du Nord', 'jm'],
  ['Martinique', 'Martinique', 'Amérique du Nord', 'mq'],
  ['Mexico', 'Mexique', 'Amérique du Nord', 'mx'],
  ['Nicaragua', 'Nicaragua', 'Amérique du Nord', 'ni'],
  ['Panama', 'Panama', 'Amérique du Nord', 'pa'],
  ['Puerto-Rico', 'Porto Rico', 'Amérique du Nord', 'pr'],
  ['Saint-Kitts-and-Nevis', 'Saint-Christophe-et-Niévès', 'Amérique du Nord', 'kn'],
  ['Saint-Lucia', 'Sainte-Lucie', 'Amérique du Nord', 'lc'],
  ['Trinidad-And-Tobago', 'Trinité-et-Tobago', 'Amérique du Nord', 'tt'],
  ['USA', 'États-Unis', 'Amérique du Nord', 'us'],
  ['United-States', 'États-Unis', 'Amérique du Nord', 'us'],

  // ==================== ASIE ====================
  ['Afghanistan', 'Afghanistan', 'Asie', 'af'],
  ['Bahrain', 'Bahreïn', 'Asie', 'bh'],
  ['Bangladesh', 'Bangladesh', 'Asie', 'bd'],
  ['Bhutan', 'Bhoutan', 'Asie', 'bt'],
  ['Brunei', 'Brunei', 'Asie', 'bn'],
  ['Cambodia', 'Cambodge', 'Asie', 'kh'],
  ['China', 'Chine', 'Asie', 'cn'],
  ['Chinese-Taipei', 'Taïwan', 'Asie', 'tw'],
  ['Taiwan', 'Taïwan', 'Asie', 'tw'],
  ['Hong-Kong', 'Hong Kong', 'Asie', 'hk'],
  ['India', 'Inde', 'Asie', 'in'],
  ['Indonesia', 'Indonésie', 'Asie', 'id'],
  ['Iran', 'Iran', 'Asie', 'ir'],
  ['Iraq', 'Irak', 'Asie', 'iq'],
  ['Japan', 'Japon', 'Asie', 'jp'],
  ['Jordan', 'Jordanie', 'Asie', 'jo'],
  ['Kuwait', 'Koweït', 'Asie', 'kw'],
  ['Kyrgyzstan', 'Kirghizistan', 'Asie', 'kg'],
  ['Laos', 'Laos', 'Asie', 'la'],
  ['Lebanon', 'Liban', 'Asie', 'lb'],
  ['Macao', 'Macao', 'Asie', 'mo'],
  ['Malaysia', 'Malaisie', 'Asie', 'my'],
  ['Maldives', 'Maldives', 'Asie', 'mv'],
  ['Mongolia', 'Mongolie', 'Asie', 'mn'],
  ['Myanmar', 'Myanmar', 'Asie', 'mm'],
  ['Nepal', 'Népal', 'Asie', 'np'],
  ['North-Korea', 'Corée du Nord', 'Asie', 'kp'],
  ['Oman', 'Oman', 'Asie', 'om'],
  ['Pakistan', 'Pakistan', 'Asie', 'pk'],
  ['Palestine', 'Palestine', 'Asie', 'ps'],
  ['Philippines', 'Philippines', 'Asie', 'ph'],
  ['Qatar', 'Qatar', 'Asie', 'qa'],
  ['Saudi-Arabia', 'Arabie saoudite', 'Asie', 'sa'],
  ['Singapore', 'Singapour', 'Asie', 'sg'],
  ['South-Korea', 'Corée du Sud', 'Asie', 'kr'],
  ['Sri-Lanka', 'Sri Lanka', 'Asie', 'lk'],
  ['Syria', 'Syrie', 'Asie', 'sy'],
  ['Tajikistan', 'Tadjikistan', 'Asie', 'tj'],
  ['Thailand', 'Thaïlande', 'Asie', 'th'],
  ['Turkmenistan', 'Turkménistan', 'Asie', 'tm'],
  ['United-Arab-Emirates', 'Émirats arabes unis', 'Asie', 'ae'],
  ['UAE', 'Émirats arabes unis', 'Asie', 'ae'],
  ['Uzbekistan', 'Ouzbékistan', 'Asie', 'uz'],
  ['Vietnam', 'Viêt Nam', 'Asie', 'vn'],
  ['Yemen', 'Yémen', 'Asie', 'ye'],

  // ==================== OCÉANIE ====================
  ['Australia', 'Australie', 'Océanie', 'au'],
  ['Fiji', 'Fidji', 'Océanie', 'fj'],
  ['New-Caledonia', 'Nouvelle-Calédonie', 'Océanie', 'nc'],
  ['New-Zealand', 'Nouvelle-Zélande', 'Océanie', 'nz'],
  ['Papua-New-Guinea', 'Papouasie-Nouvelle-Guinée', 'Océanie', 'pg'],
  ['Samoa', 'Samoa', 'Océanie', 'ws'],
  ['Solomon-Islands', 'Îles Salomon', 'Océanie', 'sb'],
  ['Tahiti', 'Tahiti', 'Océanie', 'pf'],
  ['Vanuatu', 'Vanuatu', 'Océanie', 'vu'],

  // ==================== INTERNATIONAL / MONDE ====================
  ['World', 'International', 'International'],
  ['International', 'International', 'International'],
];

const GEO_BY_KEY = new Map<string, CountryGeoInfo>();

for (const [apiName, nameFr, continent, iso2] of COUNTRY_GEO_TABLE) {
  const info: CountryGeoInfo = { apiName, nameFr, continent, iso2 };
  GEO_BY_KEY.set(normalizeGeoKey(apiName), info);
  GEO_BY_KEY.set(normalizeGeoKey(nameFr), info);
}

// Aliases supplémentaires usuels (FR / EN)
const EXTRA_ALIASES: Array<[string, string]> = [
  ['usa', 'USA'],
  ['etats unis', 'USA'],
  ['united states of america', 'USA'],
  ['cote divoire', 'Ivory-Coast'],
  ['rd congo', 'Congo-DR'],
  ['rdc', 'Congo-DR'],
  ['republique democratique du congo', 'Congo-DR'],
  ['democratic republic of congo', 'Congo-DR'],
  ['korea republic', 'South-Korea'],
  ['coree du sud', 'South-Korea'],
  ['emirats arabes unis', 'United-Arab-Emirates'],
  ['arabie saoudite', 'Saudi-Arabia'],
  ['afrique du sud', 'South-Africa'],
  ['pays bas', 'Netherlands'],
  ['hollande', 'Netherlands'],
  ['ecosse', 'Scotland'],
  ['pays de galles', 'Wales'],
  ['irlande du nord', 'Northern-Ireland'],
  ['republique tcheque', 'Czech-Republic'],
  ['tchequie', 'Czech-Republic'],
  ['bosnie', 'Bosnia'],
  ['nouvelle zelande', 'New-Zealand'],
  ['europe', 'World'],
];

for (const [alias, targetApiName] of EXTRA_ALIASES) {
  const target = GEO_BY_KEY.get(normalizeGeoKey(targetApiName));
  if (target) {
    GEO_BY_KEY.set(normalizeGeoKey(alias), target);
  }
}

export function getCountryGeoInfo(countryName?: string | null): CountryGeoInfo | null {
  if (!countryName) return null;
  const key = normalizeGeoKey(countryName);
  if (!key) return null;
  return GEO_BY_KEY.get(key) || null;
}

export function getFrenchCountryName(countryName?: string | null): string {
  if (!countryName) return 'International';
  const info = getCountryGeoInfo(countryName);
  return info ? info.nameFr : countryName;
}

export function getFallbackCountryFlag(countryName?: string | null, countryCode?: string | null): string | null {
  const info = getCountryGeoInfo(countryName);
  if (info?.iso2) {
    return `https://flagcdn.com/w80/${info.iso2.toLowerCase()}.png`;
  }
  const code = String(countryCode || '').trim().toLowerCase();
  if (code.length === 2) {
    return `https://flagcdn.com/w80/${code}.png`;
  }
  return null;
}

/**
 * Détermine le continent d'une compétition (y compris les compétitions continentales
 * dont country.name === "World", telles que UEFA, CAF, CONMEBOL, CONCACAF, AFC, OFC).
 */
export function resolveCompetitionContinent(
  countryName?: string | null,
  leagueName?: string | null
): FootballContinent {
  const countryNorm = normalizeGeoKey(countryName);
  const leagueNorm = normalizeGeoKey(leagueName);

  // Compétitions internationales / continentales marquées "World" par API-Football
  if (!countryNorm || countryNorm === 'world' || countryNorm === 'international') {
    if (
      leagueNorm.includes('uefa') ||
      leagueNorm.includes('euro ') ||
      leagueNorm.startsWith('euro') ||
      leagueNorm.includes('europa') ||
      leagueNorm.includes('european') ||
      leagueNorm.includes('baltic') ||
      leagueNorm.includes('nordic')
    ) {
      return 'Europe';
    }
    if (
      leagueNorm.includes('caf') ||
      leagueNorm.includes('africa') ||
      leagueNorm.includes('afrique') ||
      leagueNorm.includes('afcon') ||
      leagueNorm.includes('cosafa') ||
      leagueNorm.includes('cecafa') ||
      leagueNorm.includes('wafu') ||
      leagueNorm.includes('african nations')
    ) {
      return 'Afrique';
    }
    if (
      leagueNorm.includes('conmebol') ||
      leagueNorm.includes('libertadores') ||
      leagueNorm.includes('sudamericana') ||
      leagueNorm.includes('recopa') ||
      leagueNorm.includes('copa america') ||
      leagueNorm.includes('south america')
    ) {
      return 'Amérique du Sud';
    }
    if (
      leagueNorm.includes('concacaf') ||
      leagueNorm.includes('gold cup') ||
      leagueNorm.includes('leagues cup') ||
      leagueNorm.includes('caribbean') ||
      leagueNorm.includes('central america') ||
      leagueNorm.includes('north america')
    ) {
      return 'Amérique du Nord';
    }
    if (
      leagueNorm.includes('afc') ||
      leagueNorm.includes('asian') ||
      leagueNorm.includes('asia') ||
      leagueNorm.includes('asean') ||
      leagueNorm.includes('aff ') ||
      leagueNorm.includes('eaff') ||
      leagueNorm.includes('gulf cup') ||
      leagueNorm.includes('arab ') ||
      leagueNorm.includes('saff')
    ) {
      return 'Asie';
    }
    if (
      leagueNorm.includes('ofc') ||
      leagueNorm.includes('oceania') ||
      leagueNorm.includes('pacific games')
    ) {
      return 'Océanie';
    }
    return 'International';
  }

  const info = GEO_BY_KEY.get(countryNorm);
  if (info) return info.continent;

  if (countryNorm.includes('europe')) return 'Europe';
  if (countryNorm.includes('afri')) return 'Afrique';
  if (countryNorm.includes('asia') || countryNorm.includes('asie')) return 'Asie';
  if (countryNorm.includes('oceani')) return 'Océanie';
  if (countryNorm.includes('south america') || countryNorm.includes('amerique du sud')) {
    return 'Amérique du Sud';
  }
  if (countryNorm.includes('north america') || countryNorm.includes('amerique du nord')) {
    return 'Amérique du Nord';
  }

  return 'International';
}

/**
 * Détecte si une compétition API-Football est féminine.
 */
export function isWomenCompetition(leagueName?: string | null): boolean {
  const norm = normalizeGeoKey(leagueName);
  if (!norm) return false;
  return (
    /\b(women|woman|womens|femmes|feminin|feminine|feminines|frauen|femminile|femenina|feminino|femenino|vrouwen|damallsvenskan|elitedivisionen|kvindeliga|toppserien|nwsl|wsl|w league|we league|arkema|premiere ligue femmes|division 1 feminines|serie a women|bundesliga women|liga f)\b/.test(
      norm
    ) ||
    /\(f\)|\bw\b/.test(String(leagueName || '').toLowerCase())
  );
}

/**
 * Calcule un rang de division naturel (1 = D1, 2 = D2, 3 = D3, 4 = D4+, 10 = Coupe, 30 = Féminin, 60 = Jeunes/Réserves)
 * uniquement pour le tri professionnel au sein de chaque pays (aucune compétition n'est exclue).
 */
export function inferDivisionTier(
  leagueName: string,
  leagueType: string,
  leagueId?: number
): number {
  const norm = normalizeGeoKey(leagueName);
  const isCup = String(leagueType || '').toLowerCase() === 'cup';
  const isWomen = isWomenCompetition(leagueName);

  // Grands championnats mondiaux/continentaux prioritaires
  const TOP_TIER_IDS = new Set([
    1, 2, 3, 4, 5, 6, 9, 12, 13, 15, 16, 17, 19, 20, 21, 22, 39, 61, 71, 78, 88, 94, 128, 135, 140,
    144, 179, 188, 200, 202, 203, 207, 233, 253, 262, 288, 292, 307, 357, 411, 848,
  ]);
  if (leagueId && TOP_TIER_IDS.has(leagueId)) {
    return isWomen ? 12 : 1;
  }

  // Jeunes / réserves / amateurs classés après les compétitions seniors
  if (/\b(u17|u18|u19|u20|u21|u23|youth|junior|junioren|primavera|reserve|reserves|amateur|non league)\b/.test(norm)) {
    return 60;
  }

  // Compétitions féminines
  if (isWomen) {
    if (isCup) return 35;
    if (/\b(2|second|segunda|championship|division 2|serie b|2 bundesliga)\b/.test(norm)) return 32;
    return 30;
  }

  // Coupes
  if (isCup || /\b(cup|coupe|copa|coppa|pokal|taça|taca|beker|super cup|supercopa|supercoppa|trophee|shield|trophy)\b/.test(norm)) {
    return 20;
  }

  // 1ère division (D1)
  if (
    /\b(premier league|la liga|laliga|primera division|ligue 1|serie a|bundesliga|eredivisie|primeira liga|pro league|super lig|super league|premiership|allsvenskan|eliteserien|ekstraklasa|elite one|elite 1|botola pro|major league soccer|mls|j1 league|k league 1|a league|liga mx|saudi pro league|first division a|prva hnl|superliga)\b/.test(
      norm
    ) &&
    !/\b(2|ii|b|two|deux|second|segunda|tercera|federacion|3|three|national)\b/.test(norm)
  ) {
    return 1;
  }

  // 2ème division (D2)
  if (
    /\b(championship|segunda division|la liga 2|laliga2|hypermotion|ligue 2|serie b|2 bundesliga|eerste divisie|liga portugal 2|segunda liga|elite two|elite 2|j2 league|k league 2|challenger pro league|1 lig|first division|division 2|2 division|2 liga|liga 2|primera b|nacional b|usl championship)\b/.test(
      norm
    )
  ) {
    return 2;
  }

  // 3ème division (D3)
  if (
    /\b(league one|primera federacion|primera rfef|national 1|national|3 liga|serie c|liga 3|j3 league|k3 league|division 3|3 division|tercera|2 lig|usl league one)\b/.test(
      norm
    ) &&
    !norm.includes('national league') &&
    !norm.includes('national 2') &&
    !norm.includes('national 3')
  ) {
    return 3;
  }

  // 4ème division et au-delà
  if (
    /\b(league two|national league|national 2|national 3|segunda federacion|segunda rfef|serie d|regionalliga|oberliga|tercera federacion|division 4|4 division)\b/.test(
      norm
    )
  ) {
    return 4;
  }

  return 15;
}

/**
 * Pays mis en avant dans le tri "Par Pays" (ordre logique footballistique, puis alphabétique complet).
 */
export const FEATURED_COUNTRY_ORDER: Record<string, number> = {
  England: 1,
  Spain: 2,
  France: 3,
  Germany: 4,
  Italy: 5,
  Portugal: 6,
  Netherlands: 7,
  Belgium: 8,
  Turkey: 9,
  Scotland: 10,
  Cameroon: 11,
  Morocco: 12,
  Algeria: 13,
  Tunisia: 14,
  Egypt: 15,
  'Ivory-Coast': 16,
  Senegal: 17,
  Nigeria: 18,
  'South-Africa': 19,
  Brazil: 20,
  Argentina: 21,
  USA: 22,
  Mexico: 23,
  'Saudi-Arabia': 24,
  Japan: 25,
  'South-Korea': 26,
  Australia: 27,
  World: 28,
};

export function compareCountryDisplayOrder(aApiName: string, bApiName: string): number {
  const rankA = FEATURED_COUNTRY_ORDER[aApiName] ?? 999;
  const rankB = FEATURED_COUNTRY_ORDER[bApiName] ?? 999;
  if (rankA !== rankB) return rankA - rankB;
  return getFrenchCountryName(aApiName).localeCompare(getFrenchCountryName(bApiName), 'fr');
}
