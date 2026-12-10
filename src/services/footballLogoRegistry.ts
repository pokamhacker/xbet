/**
 * Registre centralisé et cache haute performance des logos officiels API-Football V3 :
 * - league.logo
 * - team.logo (séparation stricte clubs vs équipes nationales)
 * - country.flag
 * - mémorisation des URLs cassées pour éviter les re-tentatives et images brisées
 * - préchargement non bloquant des images (Image.prefetch)
 */

import { getFallbackCountryFlag, normalizeGeoKey } from '../utils/footballGeo';

type PrefetchHandler = (url: string) => Promise<any>;

export interface RegisteredLeagueLogo {
  id: number;
  name: string;
  logo: string | null;
  countryName?: string;
  countryFlag?: string | null;
  currentSeason?: number | null;
}

export interface RegisteredTeamLogo {
  id: number;
  name: string;
  logo: string | null;
  national: boolean;
  code?: string | null;
  country?: string | null;
}

// Correspondances sûres pour les slugs historiques de SPORTS_CATALOG -> IDs officiels API-Football V3
// Utilisé uniquement en appoint si le catalogue dynamique n'a pas encore chargé le championnat par son nom/pays.
const KNOWN_SLUG_TO_API_ID: Record<string, number> = {
  'coupe-du-monde': 1,
  'fifa-world-cup': 1,
  'uefa-champions-league': 2,
  'ligue-des-champions': 2,
  'ucl': 2,
  'uefa-europa-league': 3,
  'uel': 3,
  'euro-uefa': 4,
  'uefa-nations-league': 5,
  'caf-can': 6,
  'afcon': 6,
  'copa-america': 9,
  'cafcl': 12,
  'caf-champions-league': 12,
  'premier-league': 39,
  'championship': 40,
  'eng-championship': 40,
  'league-one': 41,
  'eng-league-one': 41,
  'league-two': 42,
  'ligue-1': 61,
  'ligue-2': 62,
  'fra-ligue-2': 62,
  'national-1': 63,
  'brasileirao': 71,
  'bundesliga': 78,
  '2-bundesliga': 79,
  'eredivisie': 88,
  'primeira-liga': 94,
  'ligaport': 94,
  'eliteserien': 103,
  'allsvenskan': 113,
  'superliga_dk': 119,
  'serie-a': 135,
  'serie-b': 136,
  'la-liga': 140,
  'laliga': 140,
  'segunda-division': 141,
  'esp-laliga-2': 141,
  'proleague_be': 144,
  'icelandic-besta-deild': 164,
  'bulgarian-first-league': 172,
  'scottish_prem': 179,
  'superleague_gr': 197,
  'botola-pro': 200,
  'ligue-1-pro-tunisie': 202,
  'superlig': 203,
  'superleague_ch': 207,
  'bundesliga_at': 218,
  'rpl': 235,
  'finnish-veikkausliiga': 244,
  'mls': 253,
  'hungarian-nb-1': 271,
  'saudi-pro-league': 307,
  'bosnian-premier-league': 315,
  'cypriot-first-division': 318,
  'slovak-nike-liga': 332,
  'czech-first-league': 345,
  'slovenian-prvaliga': 373,
  'israeli-premier-league': 383,
  'nifl-premiership': 408,
  'uefa-womens-champions-league': 525,
  'uefa-conference-league': 848,
  'uecl': 848,
  'europa-conference-league': 848,
  'uefa-europa-conference-league': 848,
  'irish-premier-division': 357,
  'welsh-cymru-premier': 110,
  'ukrainian-premier-league': 333,
  'ekstraklasa': 106,
  'hnl': 210,
  'serbian-superliga': 286,
  'romanian-liga-1': 283,
};

function normalizeLookupKey(raw?: string | null): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isUsableImageUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (!(trimmed.startsWith('https://') || trimmed.startsWith('http://'))) return false;
  if (trimmed.includes('ui-avatars.com')) return false;
  return true;
}

class FootballLogoRegistry {
  private teamById = new Map<number, RegisteredTeamLogo>();
  private clubByName = new Map<string, RegisteredTeamLogo>();
  private nationalByName = new Map<string, RegisteredTeamLogo>();

  private leagueById = new Map<number, RegisteredLeagueLogo>();
  private leagueByName = new Map<string, RegisteredLeagueLogo>();
  private leagueByCountryAndName = new Map<string, RegisteredLeagueLogo>();

  private countryFlagByKey = new Map<string, string>();
  private failedUrls = new Set<string>();
  private prefetchedUrls = new Set<string>();
  private prefetchHandler: PrefetchHandler | null = null;

  public setPrefetchHandler(handler: PrefetchHandler | null): void {
    this.prefetchHandler = handler;
  }

  public registerLeagues(items: Array<{
    league: { id: number; name: string; logo?: string | null };
    country?: { name?: string | null; flag?: string | null; code?: string | null };
    seasons?: Array<{ year: number; current?: boolean }>;
  }>): void {
    for (const item of items) {
      if (!item?.league?.id || !item?.league?.name) continue;
      const id = Number(item.league.id);
      const currentSeasonObj = Array.isArray(item.seasons)
        ? item.seasons.find((s) => s.current) || item.seasons[item.seasons.length - 1]
        : undefined;

      const entry: RegisteredLeagueLogo = {
        id,
        name: item.league.name,
        logo: isUsableImageUrl(item.league.logo) ? item.league.logo : null,
        countryName: item.country?.name || undefined,
        countryFlag: isUsableImageUrl(item.country?.flag) ? item.country?.flag || null : null,
        currentSeason: currentSeasonObj?.year ?? null,
      };

      this.leagueById.set(id, entry);
      const nameKey = normalizeLookupKey(item.league.name);
      if (nameKey && (!this.leagueByName.has(nameKey) || entry.logo)) {
        this.leagueByName.set(nameKey, entry);
      }

      if (item.country?.name) {
        const cKey = normalizeGeoKey(item.country.name);
        if (cKey && nameKey) {
          this.leagueByCountryAndName.set(`${cKey}::${nameKey}`, entry);
        }
        if (entry.countryFlag) {
          this.registerCountryFlag(item.country.name, entry.countryFlag, item.country.code);
        }
      }
    }
  }

  public registerTeams(items: Array<{
    team: {
      id: number;
      name: string;
      logo?: string | null;
      national?: boolean;
      code?: string | null;
      country?: string | null;
    };
  }>): void {
    for (const item of items) {
      if (!item?.team?.id || !item?.team?.name) continue;
      const id = Number(item.team.id);
      const entry: RegisteredTeamLogo = {
        id,
        name: item.team.name,
        logo: isUsableImageUrl(item.team.logo) ? item.team.logo : null,
        national: Boolean(item.team.national),
        code: item.team.code || null,
        country: item.team.country || null,
      };

      this.teamById.set(id, entry);
      const nameKey = normalizeLookupKey(item.team.name);
      if (nameKey) {
        if (entry.national) {
          this.nationalByName.set(nameKey, entry);
        } else {
          this.clubByName.set(nameKey, entry);
        }
      }
    }
  }

  public registerCountryFlag(countryName: string, flagUrl: string | null | undefined, code?: string | null): void {
    if (!countryName || !isUsableImageUrl(flagUrl)) return;
    const key = normalizeGeoKey(countryName);
    if (key) {
      this.countryFlagByKey.set(key, flagUrl);
    }
    if (code) {
      this.countryFlagByKey.set(code.trim().toLowerCase(), flagUrl);
    }
  }

  public markUrlFailed(url?: string | null): void {
    if (url && typeof url === 'string') {
      this.failedUrls.add(url.trim());
    }
  }

  public isUrlFailed(url?: string | null): boolean {
    if (!url || typeof url !== 'string') return false;
    return this.failedUrls.has(url.trim());
  }

  public resolveOfficialTeamLogo(nameOrId?: string | number | null, isNational?: boolean): string | null {
    if (nameOrId === undefined || nameOrId === null) return null;

    if (typeof nameOrId === 'number' || /^\d+$/.test(String(nameOrId).trim())) {
      const byId = this.teamById.get(Number(nameOrId));
      if (byId?.logo && !this.isUrlFailed(byId.logo)) return byId.logo;
    }

    const str = String(nameOrId).trim();
    if (str.startsWith('team-')) {
      const numPart = str.slice(5);
      if (/^\d+$/.test(numPart)) {
        const byId = this.teamById.get(Number(numPart));
        if (byId?.logo && !this.isUrlFailed(byId.logo)) return byId.logo;
      }
    }

    const key = normalizeLookupKey(str);
    if (!key) return null;

    if (isNational === true) {
      const nat = this.nationalByName.get(key);
      if (nat?.logo && !this.isUrlFailed(nat.logo)) return nat.logo;
      return null;
    }

    if (isNational === false) {
      const club = this.clubByName.get(key);
      if (club?.logo && !this.isUrlFailed(club.logo)) return club.logo;
      return null;
    }

    const club = this.clubByName.get(key);
    if (club?.logo && !this.isUrlFailed(club.logo)) return club.logo;
    const nat = this.nationalByName.get(key);
    if (nat?.logo && !this.isUrlFailed(nat.logo)) return nat.logo;
    return null;
  }

  public resolveOfficialLeagueLogo(nameOrId?: string | number | null): string | null {
    if (nameOrId === undefined || nameOrId === null) return null;

    if (typeof nameOrId === 'number' || /^\d+$/.test(String(nameOrId).trim())) {
      const byId = this.leagueById.get(Number(nameOrId));
      if (byId?.logo && !this.isUrlFailed(byId.logo)) return byId.logo;
    }

    const key = normalizeLookupKey(String(nameOrId));
    if (!key) return null;
    const byName = this.leagueByName.get(key);
    if (byName?.logo && !this.isUrlFailed(byName.logo)) return byName.logo;
    return null;
  }

  public resolveOfficialCountryFlag(countryName?: string | null, countryCode?: string | null): string | null {
    if (countryName) {
      const key = normalizeGeoKey(countryName);
      const exact = this.countryFlagByKey.get(key);
      if (exact && !this.isUrlFailed(exact)) return exact;
    }
    if (countryCode) {
      const byCode = this.countryFlagByKey.get(countryCode.trim().toLowerCase());
      if (byCode && !this.isUrlFailed(byCode)) return byCode;
    }
    const fallback = getFallbackCountryFlag(countryName, countryCode);
    if (fallback && !this.isUrlFailed(fallback)) return fallback;
    return null;
  }

  /**
   * Résout l'identifiant numérique officiel API-Football d'un championnat à partir d'un ID,
   * d'un slug local (ex: "premier-league", "mtn-elite-1-cameroun") ou de son nom + pays.
   */
  public resolveApiLeagueId(
    idOrSlug?: string | number | null,
    leagueName?: string | null,
    countryName?: string | null
  ): number | null {
    if (typeof idOrSlug === 'number' && Number.isInteger(idOrSlug) && idOrSlug > 0) {
      return idOrSlug;
    }

    const rawId = String(idOrSlug || '').trim();
    if (/^\d+$/.test(rawId)) {
      return Number(rawId);
    }

    // 1. Recherche dynamique dans les ligues synchronisées API-Football (pays + nom)
    const cKey = normalizeGeoKey(countryName);
    const nKey = normalizeLookupKey(leagueName || rawId);
    if (cKey && nKey) {
      const exactCountryLeague = this.leagueByCountryAndName.get(`${cKey}::${nKey}`);
      if (exactCountryLeague) return exactCountryLeague.id;
    }

    // 2. Recherche dynamique par nom exact ou inclusion dans le même pays
    if (nKey) {
      const byName = this.leagueByName.get(nKey);
      if (byName) return byName.id;

      if (cKey) {
        for (const [k, val] of this.leagueByCountryAndName.entries()) {
          if (k.startsWith(`${cKey}::`)) {
            const storedName = k.slice(cKey.length + 2);
            if (storedName.includes(nKey) || nKey.includes(storedName)) {
              return val.id;
            }
          }
        }
      }
    }

    // 3. Repli sur les slugs standards connus
    const slugLow = rawId.toLowerCase();
    if (KNOWN_SLUG_TO_API_ID[slugLow]) {
      return KNOWN_SLUG_TO_API_ID[slugLow];
    }

    const normSlug = slugLow.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (KNOWN_SLUG_TO_API_ID[normSlug]) {
      return KNOWN_SLUG_TO_API_ID[normSlug];
    }

    return null;
  }

  /**
   * Précharge un lot limité d'URLs d'images (logos) en arrière-plan pour un défilement fluide.
   */
  public prefetchLogos(urls: Array<string | null | undefined>, maxBatch: number = 24): void {
    const handler = this.prefetchHandler;
    let queued = 0;
    for (const raw of urls) {
      if (queued >= maxBatch) break;
      if (!isUsableImageUrl(raw)) continue;
      if (this.failedUrls.has(raw) || this.prefetchedUrls.has(raw)) continue;
      if (raw.toLowerCase().endsWith('.svg')) continue;
      this.prefetchedUrls.add(raw);
      queued++;
      if (handler) {
        handler(raw).catch(() => {});
      } else if (typeof window !== 'undefined' && typeof (window as any).Image === 'function') {
        try {
          const img = new (window as any).Image();
          img.src = raw;
        } catch {}
      }
    }
  }

  public getStats() {
    return {
      teamsRegistered: this.teamById.size,
      clubsRegistered: this.clubByName.size,
      nationalTeamsRegistered: this.nationalByName.size,
      leaguesRegistered: this.leagueById.size,
      countryFlagsRegistered: this.countryFlagByKey.size,
      failedUrls: this.failedUrls.size,
    };
  }
}

export const footballLogoRegistry = new FootballLogoRegistry();
export default footballLogoRegistry;
