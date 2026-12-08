/**
 * Fournisseur Football Ouvert & 100 % Gratuit (Sans abonnement ni clé API-Football)
 * Combine proprement 3 sources publiques fiables avec logos officiels haute résolution :
 * 1. ESPN Public Edge API (site.api.espn.com — CDN Akamai rapide et stable, 0 clé requise) :
 *    Catalogue mondial complet (~175+ championnats & coupes : Angleterre D1-D5 + Coupes + WSL,
 *    Espagne D1-D2 + Copa + Liga F, France D1-D2 + Coupe + D1F, Allemagne D1-D2 + Pokal,
 *    Italie D1-D2 + Coppa, Portugal, Pays-Bas, Belgique, Turquie, Écosse, Nordiques,
 *    Brésil D1-D2 + Copa + Estaduais, Argentine D1-D3, Colombie, Chili, Uruguay, Pérou, Paraguay, Équateur,
 *    USA MLS/USL/NWSL, Mexique D1-D2/Femenil, Canada, Japon, Arabie Saoudite, Chine, Inde, Australie,
 *    Afrique du Sud, UEFA, CAF, CONMEBOL, CONCACAF, AFC, OFC, FIFA) + logos PNG 500×500 + matchs live.
 * 2. TheSportsDB Public API (clé publique officielle "123", cadencée sans 429) :
 *    Complément sur les championnats africains (Cameroun Elite One, Maroc Botola 1/2, Algérie Ligue 1/2,
 *    Tunisie, Égypte, Nigeria, Sénégal, Côte d'Ivoire, Ghana, Kenya, RD Congo, Angola, Zambie, etc.).
 * 3. Catalogue vérifié local (EXTENDED_LEAGUES_DATA) :
 *    Complément africain & international sans doublon (logos CDN media.api-sports.io HTTP 200).
 */

import { EXTENDED_LEAGUES_DATA } from '../constants/sportsData';
import {
  getCountryGeoInfo,
  getFallbackCountryFlag,
  isWomenCompetition,
  normalizeGeoKey,
} from '../utils/footballGeo';

const ESPN_SITE_BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const TSDB_FREE_BASE = 'https://www.thesportsdb.com/api/v1/json/123';

export interface OpenLeagueRecord {
  id: number;
  name: string;
  type: 'League' | 'Cup';
  logo: string | null;
  countryName: string;
  countryCode: string | null;
  countryFlag: string | null;
  seasons: Array<{ year: number; start: string; end: string; current: boolean; coverage?: any }>;
  source: 'espn' | 'thesportsdb' | 'local-verified';
  externalKey: string;
  isNational: boolean;
  isWomen: boolean;
  preloadedTeams?: OpenTeamRecord[];
}

export interface OpenTeamRecord {
  id: number;
  name: string;
  code: string | null;
  country: string | null;
  founded: number | null;
  national: boolean;
  logo: string | null;
  venue?: {
    id: number | null;
    name: string | null;
    address: string | null;
    city: string | null;
    capacity: number | null;
    surface: string | null;
    image: string | null;
  };
}

// Catalogue vérifié des slugs officiels ESPN Soccer (issue de /v2/sports/soccer/leagues)
// Utilisé en repli instantané si sports.core.api.espn.com subit un timeout réseau.
const VERIFIED_ESPN_SOCCER_SLUGS: string[] = [
  // Angleterre (D1 -> D5 + Coupes + Féminin)
  'eng.1', 'eng.2', 'eng.3', 'eng.4', 'eng.5', 'eng.fa', 'eng.league_cup', 'eng.trophy', 'eng.charity',
  'eng.w.1', 'eng.w.fa', 'eng.w.league_cup',
  // Espagne (D1, D2, Coupes, Féminin)
  'esp.1', 'esp.2', 'esp.copa_del_rey', 'esp.super_cup', 'esp.w.1', 'esp.copa_de_la_reina',
  // France (Ligue 1, Ligue 2, Coupes, Féminin)
  'fra.1', 'fra.2', 'fra.coupe_de_france', 'fra.super_cup', 'fra.w.1',
  // Allemagne (Bundesliga 1 & 2, Pokal, Super Cup)
  'ger.1', 'ger.2', 'ger.dfb_pokal', 'ger.super_cup',
  // Italie (Serie A, Serie B, Coppa, Super Cup)
  'ita.1', 'ita.2', 'ita.coppa_italia', 'ita.super_cup',
  // Europe (Autres pays)
  'por.1', 'por.taca.portugal', 'ned.1', 'ned.2', 'ned.cup', 'ned.supercup', 'ned.w.1', 'ned.w.knvb_cup',
  'bel.1', 'tur.1', 'sco.1', 'sco.2', 'sco.tennents', 'sco.cis', 'sco.challenge',
  'aut.1', 'gre.1', 'rus.1', 'swe.1', 'den.1', 'nor.1', 'irl.1', 'nir.1', 'wal.1',
  // UEFA (Clubs & Sélections + Féminin)
  'uefa.champions', 'uefa.europa', 'uefa.europa.conf', 'uefa.super_cup',
  'uefa.wchampions', 'uefa.w.europa',
  'uefa.euro', 'uefa.weuro', 'uefa.nations', 'uefa.w.nations', 'uefa.euro_u21',
  // Afrique & CAF
  'caf.nations', 'caf.w.nations', 'caf.champions', 'caf.confed', 'caf.championship', 'caf.cosafa',
  'rsa.1',
  // Amérique du Sud & CONMEBOL
  'conmebol.libertadores', 'conmebol.sudamericana', 'conmebol.recopa', 'conmebol.america', 'conmebol.america.femenina',
  'bra.1', 'bra.2', 'bra.copa_do_brazil', 'bra.supercopa_do_brazil',
  'bra.camp.carioca', 'bra.camp.paulista', 'bra.camp.gaucho', 'bra.camp.mineiro',
  'arg.1', 'arg.2', 'arg.3', 'arg.copa', 'arg.supercopa', 'arg.copa_de_la_superliga',
  'col.1', 'col.copa', 'col.superliga',
  'chi.1', 'chi.copa_chi', 'chi.super_cup',
  'uru.1', 'uru.2', 'per.1', 'par.1', 'ecu.1', 'ven.1', 'bol.1', 'bol.copa',
  // Amérique du Nord & Centrale / CONCACAF
  'concacaf.champions', 'concacaf.champions_cup', 'concacaf.w.champions_cup',
  'concacaf.gold', 'concacaf.w.gold', 'concacaf.nations.league', 'concacaf.leagues.cup',
  'concacaf.central.american.cup', 'concacaf.womens.championship',
  'usa.1', 'usa.nwsl', 'usa.usl.1', 'usa.usl.l1', 'usa.open', 'usa.w.usl.1', 'usa.nwsl.cup',
  'can.w.nsl',
  'mex.1', 'mex.2', 'mex.w.1', 'mex.campeon',
  'hon.1', 'crc.1', 'gua.1', 'slv.1',
  // Asie & AFC
  'afc.champions', 'afc.cup', 'afc.asian.cup', 'afc.w.asian.cup', 'aff.championship', 'afc.saff.championship', 'global.gulf_cup',
  'ksa.1', 'ksa.kings.cup', 'jpn.1', 'chn.1', 'ind.1', 'ind.2', 'tha.1', 'idn.1', 'mys.1', 'sgp.1',
  // Océanie & OFC
  'aus.1', 'aus.w.1', 'fifa.worldq.ofc',
  // International / FIFA
  'fifa.world', 'fifa.wwc', 'fifa.cwc', 'fifa.intercontinental_cup',
  'fifa.olympics', 'fifa.w.olympics', 'fifa.world.u20', 'fifa.world.u17',
  'fifa.friendly', 'fifa.friendly.w', 'fifa.shebelieves', 'global.finalissima',
  'fifa.worldq.uefa', 'fifa.worldq.caf', 'fifa.worldq.conmebol', 'fifa.worldq.concacaf', 'fifa.worldq.afc',
];

// Correspondance slugs ESPN -> IDs canoniques API-Football V3 (compatibilité maximale + logos CDN officiels)
const ESPN_SLUG_TO_CANONICAL_ID: Record<string, number> = {
  'fifa.world': 1,
  'uefa.champions': 2,
  'uefa.europa': 3,
  'uefa.euro': 4,
  'uefa.nations': 5,
  'caf.nations': 6,
  'afc.asian.cup': 7,
  'fifa.wwc': 8,
  'conmebol.america': 9,
  'conmebol.sudamericana': 11,
  'caf.champions': 12,
  'conmebol.libertadores': 13,
  'fifa.cwc': 15,
  'concacaf.champions': 16,
  'afc.champions': 17,
  'afc.cup': 18,
  'caf.championship': 19,
  'caf.confed': 20,
  'concacaf.gold': 22,
  'eng.1': 39,
  'eng.2': 40,
  'eng.3': 41,
  'eng.4': 42,
  'eng.5': 43,
  'eng.w.1': 44,
  'eng.fa': 45,
  'eng.trophy': 46,
  'eng.league_cup': 48,
  'fra.1': 61,
  'fra.2': 62,
  'fra.w.1': 64,
  'fra.coupe_de_france': 66,
  'bra.1': 71,
  'bra.2': 72,
  'bra.copa_do_brazil': 73,
  'ger.1': 78,
  'ger.2': 79,
  'ger.dfb_pokal': 81,
  'ned.1': 88,
  'ned.2': 89,
  'ned.cup': 90,
  'por.1': 94,
  'por.taca.portugal': 96,
  'jpn.1': 98,
  'nor.1': 103,
  'swe.1': 113,
  'den.1': 119,
  'arg.1': 128,
  'arg.2': 129,
  'arg.copa': 130,
  'ita.1': 135,
  'ita.2': 136,
  'ita.coppa_italia': 137,
  'esp.1': 140,
  'esp.2': 141,
  'esp.w.1': 142,
  'esp.copa_del_rey': 143,
  'bel.1': 144,
  'chn.1': 169,
  'sco.1': 179,
  'sco.2': 180,
  'aus.1': 188,
  'gre.1': 197,
  'tur.1': 203,
  'aut.1': 218,
  'rus.1': 235,
  'col.1': 239,
  'ecu.1': 242,
  'par.1': 250,
  'usa.1': 253,
  'usa.nwsl': 254,
  'usa.usl.1': 255,
  'usa.open': 257,
  'mex.1': 262,
  'chi.1': 265,
  'uru.1': 268,
  'per.1': 281,
  'rsa.1': 288,
  'ven.1': 299,
  'ksa.1': 307,
  'ind.1': 323,
  'bol.1': 344,
  'uefa.wchampions': 525,
  'uefa.europa.conf': 848,
};

const ESPN_PREFIX_TO_COUNTRY: Record<string, string> = {
  eng: 'England',
  esp: 'Spain',
  fra: 'France',
  ger: 'Germany',
  ita: 'Italy',
  por: 'Portugal',
  ned: 'Netherlands',
  bel: 'Belgium',
  tur: 'Turkey',
  sco: 'Scotland',
  aut: 'Austria',
  gre: 'Greece',
  rus: 'Russia',
  swe: 'Sweden',
  den: 'Denmark',
  nor: 'Norway',
  sui: 'Switzerland',
  pol: 'Poland',
  ukr: 'Ukraine',
  cze: 'Czech-Republic',
  cro: 'Croatia',
  srb: 'Serbia',
  rou: 'Romania',
  hun: 'Hungary',
  irl: 'Ireland',
  wal: 'Wales',
  nir: 'Northern-Ireland',
  bra: 'Brazil',
  arg: 'Argentina',
  col: 'Colombia',
  chi: 'Chile',
  uru: 'Uruguay',
  per: 'Peru',
  par: 'Paraguay',
  ecu: 'Ecuador',
  ven: 'Venezuela',
  bol: 'Bolivia',
  usa: 'USA',
  can: 'Canada',
  mex: 'Mexico',
  hon: 'Honduras',
  crc: 'Costa-Rica',
  gua: 'Guatemala',
  slv: 'El-Salvador',
  jam: 'Jamaica',
  pan: 'Panama',
  ksa: 'Saudi-Arabia',
  jpn: 'Japan',
  kor: 'South-Korea',
  chn: 'China',
  ind: 'India',
  qat: 'Qatar',
  uae: 'United-Arab-Emirates',
  tha: 'Thailand',
  idn: 'Indonesia',
  mys: 'Malaysia',
  sgp: 'Singapore',
  aus: 'Australia',
  nzl: 'New-Zealand',
  rsa: 'South-Africa',
  egy: 'Egypt',
  mar: 'Morocco',
  alg: 'Algeria',
  tun: 'Tunisia',
  cmr: 'Cameroon',
  nga: 'Nigeria',
  gha: 'Ghana',
  sen: 'Senegal',
  civ: 'Ivory-Coast',
  ken: 'Kenya',
  tza: 'Tanzania',
  uefa: 'World',
  caf: 'World',
  conmebol: 'World',
  concacaf: 'World',
  afc: 'World',
  ofc: 'World',
  fifa: 'World',
  global: 'World',
  aff: 'World',
  club: 'World',
  nonfifa: 'World',
  campeones: 'World',
  friendly: 'World',
};

const NATIONAL_TEAM_SLUG_PATTERNS = [
  /^fifa\.world($|\.|q)/,
  /^fifa\.wwc/,
  /^fifa\.wcq/,
  /^fifa\.wwcq/,
  /^fifa\.friendly/,
  /^fifa\.olympics/,
  /^fifa\.w\.olympics/,
  /^fifa\.shebelieves/,
  /^fifa\..*olympicsq/,
  /^uefa\.euro/,
  /^uefa\.weuro/,
  /^uefa\.nations/,
  /^uefa\.w\.nations/,
  /^caf\.nations/,
  /^caf\.w\.nations/,
  /^caf\.championship/,
  /^caf\.cosafa/,
  /^conmebol\.america/,
  /^concacaf\.gold/,
  /^concacaf\.w\.gold/,
  /^concacaf\.nations/,
  /^concacaf\.womens\.championship/,
  /^concacaf\.u23/,
  /^afc\.asian\.cup/,
  /^afc\.w\.asian\.cup/,
  /^afc\.saff/,
  /^aff\.championship/,
  /^global\.finalissima/,
  /^global\.w\.finalissima/,
  /^global\.gulf_cup/,
  /^global\.pinatar_cup/,
  /^global\.arnold\.clark_cup/,
];

export function isNationalCompetitionSlug(slug: string, name: string = ''): boolean {
  const s = slug.toLowerCase();
  if (NATIONAL_TEAM_SLUG_PATTERNS.some((re) => re.test(s))) {
    return true;
  }
  const n = name.toLowerCase();
  if (
    (n.includes('world cup') && !n.includes('club world cup')) ||
    n.includes('nations league') ||
    n.includes('africa cup of nations') ||
    n.includes('copa america') ||
    n.includes('gold cup') ||
    n.includes('asian cup') ||
    n.includes('olympic')
  ) {
    return true;
  }
  return false;
}

function inferCountryFromEspnSlug(slug: string): string {
  const prefix = slug.split('.')[0]?.toLowerCase() || '';
  return ESPN_PREFIX_TO_COUNTRY[prefix] || 'World';
}

function inferTypeFromEspn(slug: string, name: string, isTournament?: boolean): 'League' | 'Cup' {
  const combined = `${slug} ${name}`.toLowerCase();
  if (
    isTournament ||
    /\b(cup|copa|coppa|coupe|pokal|taca|taça|trophy|shield|charity|super_cup|supercup|supercopa|champions|europa|libertadores|sudamericana|recopa|nations|euro|world|gold|olympics|friendly|finalissima|challenge|playoff|cosafa|reina|kings|open|campeon)\b/.test(
      combined
    )
  ) {
    return 'Cup';
  }
  return 'League';
}

function stableHashInt(str: string, baseOffset: number): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return baseOffset + (h % 90000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry<T>(
  url: string,
  options: { timeoutMs?: number; retries?: number; retryDelayMs?: number } = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 12000;
  const retries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? 1500;

  let lastErr: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (res.status === 429 && attempt < retries) {
        clearTimeout(timer);
        const retryAfterHeader = res.headers.get('retry-after');
        const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
        const delayMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 30000)
            : retryDelayMs * (attempt + 2);
        await sleep(delayMs);
        continue;
      }
      if (res.status === 400 || res.status === 404) {
        const err = new Error(`HTTP ${res.status} on ${url}`);
        (err as any).noRetry = true;
        throw err;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} on ${url}`);
      }
      return (await res.json()) as T;
    } catch (err: any) {
      lastErr = err;
      if (err?.noRetry) break;
      if (attempt < retries) {
        await sleep(retryDelayMs * (attempt + 1));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  });

  await Promise.all(runners);
  return results;
}

function parseEspnTeamsPayload(json: any, leagueCountry: string, isNational: boolean): OpenTeamRecord[] {
  const rawTeams: any[] = json?.sports?.[0]?.leagues?.[0]?.teams || [];
  const results: OpenTeamRecord[] = [];
  const seen = new Set<number>();

  for (const wrapper of rawTeams) {
    const t = wrapper?.team || wrapper;
    if (!t?.id || !(t?.displayName || t?.name)) continue;
    const rawId = Number(t.id);
    if (!Number.isFinite(rawId) || rawId <= 0) continue;

    // Séparation stricte des IDs clubs (200000+) vs sélections nationales (300000+)
    const teamId = (isNational ? 300000 : 200000) + rawId;
    if (seen.has(teamId)) continue;
    seen.add(teamId);

    const logo =
      t.logos?.find((l: any) => l?.href && (l.rel || []).includes('default'))?.href ||
      t.logos?.[0]?.href ||
      null;

    results.push({
      id: teamId,
      name: String(t.displayName || t.name).trim(),
      code: t.abbreviation ? String(t.abbreviation).trim().slice(0, 5) : null,
      country: leagueCountry !== 'World' ? leagueCountry : null,
      founded: null,
      national: isNational,
      logo,
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// 1. ESPN Public Edge API (site.api.espn.com) : Championnats + Équipes + Logos 500px
// ---------------------------------------------------------------------------

export async function fetchEspnLeaguesCatalog(concurrency: number = 4): Promise<{
  leagues: OpenLeagueRecord[];
  requestsUsed: number;
}> {
  let requestsUsed = 0;
  // On s'appuie sur le catalogue mondial vérifié des championnats professionnels, coupes,
  // divisions inférieures, compétitions continentales, féminines et sélections nationales
  // (sans polluer la base avec les ligues universitaires NCAA ou "Club Friendly" de 1000+ équipes).
  const allSlugs = Array.from(new Set(VERIFIED_ESPN_SOCCER_SLUGS));
  const currentYear = new Date().getUTCFullYear();
  const usedIds = new Set<number>();
  let completed = 0;

  const fetched = await mapWithConcurrency(allSlugs, concurrency, async (slug) => {
    try {
      requestsUsed++;
      const teamsUrl = `${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/teams?limit=200`;
      const teamsJson = await fetchJsonWithRetry<any>(teamsUrl, { timeoutMs: 18000, retries: 2, retryDelayMs: 900 });
      const lg = teamsJson?.sports?.[0]?.leagues?.[0];
      if (!lg?.name) return null;

      const countryName = inferCountryFromEspnSlug(slug);
      const isNational = isNationalCompetitionSlug(slug, lg.name);
      const teams = parseEspnTeamsPayload(teamsJson, countryName, isNational);

      // Récupérer le logo officiel de la ligue :
      // 1) Pour les ligues canoniques API-Football -> CDN media.api-sports.io vérifié (rapide, 0 req ESPN sup.)
      // 2) Pour toutes les autres ligues -> endpoint /scoreboard ESPN officiel (PNG 500x500 exact)
      const canonicalId = ESPN_SLUG_TO_CANONICAL_ID[slug];
      let leagueLogo: string | null = canonicalId
        ? `https://media.api-sports.io/football/leagues/${canonicalId}.png`
        : null;

      if (!leagueLogo) {
        try {
          requestsUsed++;
          const sbJson = await fetchJsonWithRetry<any>(
            `${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/scoreboard`,
            { timeoutMs: 10000, retries: 1, retryDelayMs: 600 }
          );
          leagueLogo =
            sbJson?.leagues?.[0]?.logos?.find((l: any) => l?.href && !(l.rel || []).includes('dark'))?.href ||
            sbJson?.leagues?.[0]?.logos?.[0]?.href ||
            null;
        } catch {
          leagueLogo = null;
        }
      }

      return { slug, lg, countryName, isNational, teams, leagueLogo };
    } catch {
      return null;
    } finally {
      completed++;
      if (completed % 30 === 0 || completed === allSlugs.length) {
        console.log(`   [ESPN] Progression : ${completed}/${allSlugs.length} compétitions inspectées...`);
      }
    }
  });

  const leagues: OpenLeagueRecord[] = [];
  for (const row of fetched) {
    if (!row) continue;
    const { slug, lg, countryName, isNational, teams, leagueLogo } = row;
    const espnNumericId = Number(lg.id) || 0;
    let id =
      ESPN_SLUG_TO_CANONICAL_ID[slug] ||
      (espnNumericId > 0 ? 100000 + espnNumericId : stableHashInt(slug, 150000));
    if (usedIds.has(id)) {
      id = stableHashInt(`${slug}:${espnNumericId}`, 150000);
    }
    usedIds.add(id);

    const geo = getCountryGeoInfo(countryName);
    const countryCode = geo?.iso2 ? geo.iso2.split('-')[0].toUpperCase() : null;
    const countryFlag = countryName === 'World' ? null : getFallbackCountryFlag(countryName, countryCode);
    const seasonYear = Number(lg.year || lg.season?.year) || currentYear;
    const isWomen =
      slug.includes('.w.') ||
      slug.includes('nwsl') ||
      slug.includes('wchampions') ||
      slug.includes('weuro') ||
      slug.includes('wwc') ||
      slug.includes('femenina') ||
      slug.includes('reina') ||
      isWomenCompetition(lg.name);

    leagues.push({
      id,
      name: String(lg.name).trim(),
      type: inferTypeFromEspn(slug, lg.name),
      logo: leagueLogo,
      countryName,
      countryCode,
      countryFlag,
      seasons: [
        { year: seasonYear, start: `${seasonYear}-08-01`, end: `${seasonYear + 1}-05-31`, current: true },
        { year: seasonYear - 1, start: `${seasonYear - 1}-08-01`, end: `${seasonYear}-05-31`, current: false },
      ],
      source: 'espn',
      externalKey: slug,
      isNational,
      isWomen,
      preloadedTeams: teams,
    });
  }

  return { leagues, requestsUsed };
}

// ---------------------------------------------------------------------------
// 2. ESPN Public REST API : Équipes à la demande par slug
// ---------------------------------------------------------------------------

export async function fetchEspnTeamsForLeague(
  slug: string,
  leagueCountry: string,
  isNational: boolean
): Promise<OpenTeamRecord[]> {
  const url = `${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/teams?limit=200`;
  const json = await fetchJsonWithRetry<any>(url, { timeoutMs: 12000, retries: 1 });
  return parseEspnTeamsPayload(json, leagueCountry, isNational);
}

// ---------------------------------------------------------------------------
// 3. TheSportsDB Public Free API (clé "123", cadencée pour éviter HTTP 429)
// ---------------------------------------------------------------------------

const TSDB_COMPLEMENT_COUNTRIES = [
  'Cameroon',
  'Morocco',
  'Algeria',
  'Tunisia',
  'Egypt',
  'Nigeria',
  'Senegal',
  'Ivory Coast',
  'Ghana',
  'Kenya',
  'Tanzania',
  'Mali',
  'Angola',
  'DR Congo',
  'Zambia',
  'Zimbabwe',
  'Uganda',
  'Guinea',
  'Switzerland',
  'Poland',
  'Ukraine',
  'Croatia',
  'Czech Republic',
  'Serbia',
  'Romania',
  'South Korea',
  'Qatar',
  'United Arab Emirates',
];

function mapTsdbCountryToApiCountry(c: string): string {
  const map: Record<string, string> = {
    'Ivory Coast': 'Ivory-Coast',
    'DR Congo': 'Congo-DR',
    'South Africa': 'South-Africa',
    'Burkina Faso': 'Burkina-Faso',
    'Czech Republic': 'Czech-Republic',
    'South Korea': 'South-Korea',
    'United Arab Emirates': 'United-Arab-Emirates',
  };
  return map[c] || c;
}

// Mutex séquentiel strict pour TheSportsDB afin d'éviter tout HTTP 429 sur la clé publique "123" (~30 req/min)
let tsdbQueue: Promise<void> = Promise.resolve();
let tsdbLastCallAt = 0;
const TSDB_MIN_SPACING_MS = 1600;

function enqueueTsdbCall<T>(task: () => Promise<T>): Promise<T> {
  const run = async () => {
    const wait = Math.max(0, TSDB_MIN_SPACING_MS - (Date.now() - tsdbLastCallAt));
    if (wait > 0) await sleep(wait);
    tsdbLastCallAt = Date.now();
    return task();
  };
  const result = tsdbQueue.then(run, run);
  tsdbQueue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

export async function fetchTheSportsDbComplementLeagues(
  existingCountryLeagueKeys: Set<string>,
  _concurrency: number = 1
): Promise<{
  leagues: OpenLeagueRecord[];
  requestsUsed: number;
}> {
  let requestsUsed = 0;
  const leagues: OpenLeagueRecord[] = [];
  const currentYear = new Date().getUTCFullYear();

  const perCountry: Array<{ tsdbCountry: string; items: any[] }> = [];
  for (let idx = 0; idx < TSDB_COMPLEMENT_COUNTRIES.length; idx++) {
    const tsdbCountry = TSDB_COMPLEMENT_COUNTRIES[idx];
    try {
      const items = await enqueueTsdbCall(async () => {
        requestsUsed++;
        const url = `${TSDB_FREE_BASE}/search_all_leagues.php?c=${encodeURIComponent(tsdbCountry)}&s=Soccer`;
        const json = await fetchJsonWithRetry<{ countries?: any[] }>(url, {
          timeoutMs: 14000,
          retries: 2,
          retryDelayMs: 4000,
        });
        return Array.isArray(json.countries) ? json.countries : [];
      });
      perCountry.push({ tsdbCountry, items });
    } catch {
      perCountry.push({ tsdbCountry, items: [] });
    }
    if ((idx + 1) % 7 === 0 || idx === TSDB_COMPLEMENT_COUNTRIES.length - 1) {
      console.log(`   [TheSportsDB] Pays complémentaires : ${idx + 1}/${TSDB_COMPLEMENT_COUNTRIES.length}`);
    }
  }

  const seenIds = new Set<number>();

  for (const group of perCountry) {
    const apiCountry = mapTsdbCountryToApiCountry(group.tsdbCountry);
    const geo = getCountryGeoInfo(apiCountry);
    const countryCode = geo?.iso2 ? geo.iso2.split('-')[0].toUpperCase() : null;
    const countryFlag = getFallbackCountryFlag(apiCountry, countryCode);

    for (const raw of group.items) {
      const leagueName = String(raw?.strLeague || '').trim();
      const rawId = Number(raw?.idLeague);
      if (!leagueName || !Number.isFinite(rawId) || rawId <= 0) continue;

      const dedupKey = `${normalizeGeoKey(apiCountry)}::${normalizeGeoKey(leagueName)}`;
      if (existingCountryLeagueKeys.has(dedupKey)) continue;

      const id = 400000 + rawId;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      existingCountryLeagueKeys.add(dedupKey);

      const logo = raw.strBadge || raw.strLogo || null;
      const isCup = /\b(cup|coupe|copa|coppa|pokal|trophy|shield)\b/i.test(leagueName);

      leagues.push({
        id,
        name: leagueName,
        type: isCup ? 'Cup' : 'League',
        logo,
        countryName: apiCountry,
        countryCode,
        countryFlag,
        seasons: [
          { year: currentYear, start: `${currentYear}-08-01`, end: `${currentYear + 1}-05-31`, current: true },
        ],
        source: 'thesportsdb',
        externalKey: leagueName,
        isNational: false,
        isWomen: isWomenCompetition(leagueName),
      });
    }
  }

  return { leagues, requestsUsed };
}

export async function fetchTheSportsDbTeamsForLeague(
  leagueName: string,
  leagueCountry: string
): Promise<OpenTeamRecord[]> {
  const json = await enqueueTsdbCall(async () => {
    const url = `${TSDB_FREE_BASE}/search_all_teams.php?l=${encodeURIComponent(leagueName)}`;
    return fetchJsonWithRetry<{ teams?: any[] }>(url, {
      timeoutMs: 12000,
      retries: 3,
      retryDelayMs: 5500,
    });
  });
  const rawTeams = Array.isArray(json.teams) ? json.teams : [];

  const results: OpenTeamRecord[] = [];
  const seen = new Set<number>();

  for (const t of rawTeams) {
    if (!t?.strTeam) continue;
    const rawId = Number(t.idTeam);
    const teamId =
      Number.isFinite(rawId) && rawId > 0
        ? 500000 + rawId
        : stableHashInt(`${leagueCountry}:${t.strTeam}`, 550000);
    if (seen.has(teamId)) continue;
    seen.add(teamId);

    const logo = t.strBadge || t.strLogo || null;
    results.push({
      id: teamId,
      name: String(t.strTeam).trim(),
      code: t.strTeamShort ? String(t.strTeamShort).trim().slice(0, 5) : null,
      country: leagueCountry,
      founded: t.intFormedYear ? Number(t.intFormedYear) || null : null,
      national: false,
      logo,
      venue: t.strStadium
        ? {
            id: null,
            name: String(t.strStadium),
            address: null,
            city: t.strLocation || null,
            capacity: t.intStadiumCapacity ? Number(t.intStadiumCapacity) || null : null,
            surface: null,
            image: t.strStadiumThumb || null,
          }
        : undefined,
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// 4. Complément vérifié local (EXTENDED_LEAGUES_DATA — Afrique, Cameroun, etc.)
// ---------------------------------------------------------------------------

function normalizeLocalCountry(rawCountry: string): string {
  const norm = normalizeGeoKey(rawCountry);
  if (
    !norm ||
    norm === 'monde' ||
    norm === 'world' ||
    norm === 'international' ||
    norm === 'europe' ||
    norm === 'afrique' ||
    norm === 'amerique du sud' ||
    norm === 'amerique du nord' ||
    norm === 'asie' ||
    norm === 'oceanie'
  ) {
    return 'World';
  }
  const geo = getCountryGeoInfo(rawCountry);
  return geo?.apiName || rawCountry;
}

export function getLocalVerifiedComplement(): Array<{
  league: OpenLeagueRecord;
  teams: OpenTeamRecord[];
}> {
  const currentYear = new Date().getUTCFullYear();
  const out: Array<{ league: OpenLeagueRecord; teams: OpenTeamRecord[] }> = [];

  for (const item of EXTENDED_LEAGUES_DATA) {
    // Ignorer les entrées locales qui n'ont aucune équipe (ESPN fournit déjà les vraies équipes pour UCL/UEL/Euro/WorldCup/CAFCL/Libertadores)
    if (!item.clubs || item.clubs.length === 0) continue;

    const apiCountry = normalizeLocalCountry(item.country);
    const geo = getCountryGeoInfo(apiCountry);
    const countryCode = geo?.iso2 ? geo.iso2.split('-')[0].toUpperCase() : null;
    const countryFlag = apiCountry === 'World' ? null : getFallbackCountryFlag(apiCountry, countryCode);

    const idMatch = item.logoUrl?.match(/leagues\/(\d+)\.png/);
    const leagueId = idMatch ? parseInt(idMatch[1], 10) : stableHashInt(`local:${item.id}`, 600000);
    const isNational = item.category === 'International';

    const teams: OpenTeamRecord[] = item.clubs.map((club) => {
      const tMatch = club.logoUrl?.match(/teams\/(\d+)\.png/);
      const teamId = tMatch
        ? parseInt(tMatch[1], 10)
        : stableHashInt(`local:${item.id}:${club.id}:${club.name}`, isNational ? 750000 : 700000);
      return {
        id: teamId,
        name: club.name,
        code: club.shortCode || null,
        country: apiCountry !== 'World' ? apiCountry : null,
        founded: null,
        national: isNational,
        logo: club.logoUrl || null,
      };
    });

    out.push({
      league: {
        id: leagueId,
        name: item.name,
        type: /\b(cup|coupe|copa|champions|europa|can|euro|world)\b/i.test(item.name) ? 'Cup' : 'League',
        logo: item.logoUrl || null,
        countryName: apiCountry,
        countryCode,
        countryFlag,
        seasons: [
          { year: currentYear, start: `${currentYear}-08-01`, end: `${currentYear + 1}-05-31`, current: true },
        ],
        source: 'local-verified',
        externalKey: item.id,
        isNational,
        isWomen: isWomenCompetition(item.name),
      },
      teams,
    });
  }

  return out;
}

// ---------------------------------------------------------------------------
// 5. Matchs réels en direct & à venir (ESPN Public Scoreboard — 0 clé API !)
// ---------------------------------------------------------------------------

function mapEspnEventToApiFootballFixture(ev: any, leagueFallback?: any): any | null {
  const comp = ev?.competitions?.[0];
  if (!comp) return null;
  const home = (comp.competitors || []).find((c: any) => c.homeAway === 'home');
  const away = (comp.competitors || []).find((c: any) => c.homeAway === 'away');
  if (!home?.team || !away?.team) return null;

  const statusObj = comp.status || ev.status || {};
  const state = statusObj?.type?.state || 'pre';
  const completed = Boolean(statusObj?.type?.completed);
  const displayClock = String(statusObj?.displayClock || '');
  const elapsedMatch = displayClock.match(/(\d+)/);
  const elapsed = state === 'in' && elapsedMatch ? parseInt(elapsedMatch[1], 10) : null;

  let shortStatus = 'NS';
  if (state === 'in') {
    const desc = String(statusObj?.type?.shortDetail || statusObj?.type?.description || '').toLowerCase();
    if (desc.includes('ht') || desc.includes('half')) shortStatus = 'HT';
    else if (elapsed && elapsed > 45) shortStatus = '2H';
    else shortStatus = '1H';
  } else if (state === 'post' || completed) {
    shortStatus = 'FT';
  }

  const leagueSlug = ev?.season?.slug || leagueFallback?.slug || '';
  const leagueId =
    ESPN_SLUG_TO_CANONICAL_ID[leagueSlug] ||
    (leagueFallback?.id ? 100000 + Number(leagueFallback.id) : 100000);
  const leagueName = leagueFallback?.name || ev?.league?.name || 'Football';
  const leagueLogo = leagueFallback?.logos?.[0]?.href || '';
  const leagueCountry = inferCountryFromEspnSlug(leagueSlug);

  const dateIso = ev.date || comp.date || new Date().toISOString();
  const ts = Math.floor(Date.parse(dateIso) / 1000) || Math.floor(Date.now() / 1000);

  const homeScore = state === 'pre' ? null : Number(home.score ?? 0);
  const awayScore = state === 'pre' ? null : Number(away.score ?? 0);

  return {
    fixture: {
      id: Number(ev.id) || ts,
      referee: null,
      timezone: 'UTC',
      date: dateIso,
      timestamp: ts,
      periods: { first: null, second: null },
      venue: {
        id: comp.venue?.id ? Number(comp.venue.id) : null,
        name: comp.venue?.fullName || null,
        city: comp.venue?.address?.city || null,
      },
      status: {
        long:
          statusObj?.type?.description ||
          (state === 'in' ? 'In Progress' : state === 'post' ? 'Match Finished' : 'Not Started'),
        short: shortStatus,
        elapsed,
      },
    },
    league: {
      id: leagueId,
      name: leagueName,
      country: leagueCountry,
      logo: leagueLogo,
      flag: leagueCountry !== 'World' ? getFallbackCountryFlag(leagueCountry) : null,
      season: Number(ev?.season?.year) || new Date().getUTCFullYear(),
      round: comp.notes?.[0]?.headline || leagueFallback?.abbreviation || 'Saison',
    },
    teams: {
      home: {
        id: 200000 + (Number(home.team.id) || 0),
        name: home.team.displayName || home.team.name,
        logo: home.team.logo || '',
        winner: state === 'post' ? Boolean(home.winner) : null,
      },
      away: {
        id: 200000 + (Number(away.team.id) || 0),
        name: away.team.displayName || away.team.name,
        logo: away.team.logo || '',
        winner: state === 'post' ? Boolean(away.winner) : null,
      },
    },
    goals: {
      home: homeScore,
      away: awayScore,
    },
    score: {
      halftime: { home: null, away: null },
      fulltime: state === 'post' ? { home: homeScore, away: awayScore } : { home: null, away: null },
      extratime: { home: null, away: null },
      penalty: { home: null, away: null },
    },
  };
}

export async function fetchEspnFixtures(options: {
  mode: 'live' | 'upcoming';
  leagueSlug?: string;
  date?: string;
  limit?: number;
}): Promise<any[]> {
  const slug = options.leagueSlug || 'all';
  const dateParam = options.date ? `?dates=${options.date.replace(/-/g, '')}` : '';
  const url = `${ESPN_SITE_BASE}/${encodeURIComponent(slug)}/scoreboard${dateParam}`;

  const json = await fetchJsonWithRetry<any>(url, { timeoutMs: 12000, retries: 1 });
  const defaultLeague = json?.leagues?.[0];
  const events: any[] = Array.isArray(json?.events) ? json.events : [];

  const mapped = events
    .map((ev) => mapEspnEventToApiFootballFixture(ev, defaultLeague))
    .filter(Boolean);

  if (options.mode === 'live') {
    const liveOnly = mapped.filter((f) => ['1H', '2H', 'HT', 'ET', 'P', 'LIVE', 'BT'].includes(f.fixture.status.short));
    return liveOnly.slice(0, options.limit || 50);
  }

  const upcomingOnly = mapped.filter((f) => f.fixture.status.short === 'NS');
  return upcomingOnly.slice(0, options.limit || 30);
}
