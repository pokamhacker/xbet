/**
 * Service Client API-Football V3 (via proxy backend sécurisé /api/football)
 * - Aucune clé API-Football exposée dans le bundle mobile/web (sécurité maximale)
 * - Cache persistant à 2 niveaux (Mémoire + AsyncStorage) pour ne jamais relancer toutes les requêtes au démarrage
 * - Exploitation complète des endpoints : /status, /seasons, /countries, /leagues, /teams, /fixtures, /odds, /sync
 * - Enregistrement automatique des logos officiels (league.logo, team.logo, country.flag) dans footballLogoRegistry
 * - Rétrocompatibilité totale avec tous les modules existants de MY APP
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { MatchEvent } from '../types/bet';
import {
  SPORTS_CATALOG,
  Competition,
  Team,
  resolveTeamLogo as resolveCatalogTeamLogo,
  resolveCompetitionLogo as resolveCatalogCompetitionLogo,
} from '../data/sportsCatalog';
import { footballLogoRegistry } from './footballLogoRegistry';
import {
  getAllBundledSnapshotTeams,
  getBundledSnapshotLeagues,
  getBundledSnapshotTeamsForLeague,
  hasBundledOpenSnapshot,
} from '../data/openCatalogSnapshot';
import {
  FootballContinent,
  compareCountryDisplayOrder,
  getFrenchCountryName,
  inferDivisionTier,
  isWomenCompetition,
  normalizeGeoKey,
  resolveCompetitionContinent,
} from '../utils/footballGeo';

// ---------------------------------------------------------------------------
// 1. Interfaces API-Football V3
// ---------------------------------------------------------------------------

export interface ApiFootballResponse<T> {
  get: string;
  parameters: Record<string, any>;
  errors: Record<string, string> | any[];
  results: number;
  paging: {
    current: number;
    total: number;
  };
  response: T[];
}

export interface ApiFootballLeagueSeason {
  year: number;
  start: string;
  end: string;
  current: boolean;
  coverage: any;
}

export interface ApiFootballLeagueItem {
  league: {
    id: number;
    name: string;
    type: 'League' | 'Cup' | string;
    logo: string;
  };
  country: {
    name: string;
    code: string | null;
    flag: string | null;
  };
  seasons: ApiFootballLeagueSeason[];
  meta?: {
    continent: FootballContinent;
    countryNameFr: string;
    isWomen: boolean;
    isInternational: boolean;
    divisionTier: number;
    currentSeason: number | null;
    latestSeason: number | null;
    teamsCount: number;
    teamsSyncedSeason: number | null;
    teamsSyncedAt: string | null;
  };
}

export interface ApiFootballCountryItem {
  name: string;
  code: string | null;
  flag: string | null;
  nameFr: string;
  continent: FootballContinent;
  leagueCount: number;
}

export interface ApiFootballCountryGroup {
  country: string;
  countryFr: string;
  code: string | null;
  flag: string | null;
  continent: FootballContinent;
  leagueCount: number;
  leagues: ApiFootballLeagueItem[];
}

export interface ApiFootballTeamItem {
  team: {
    id: number;
    name: string;
    code: string | null;
    country: string;
    founded: number | null;
    national: boolean;
    logo: string;
  };
  venue?: {
    id: number | null;
    name: string | null;
    address: string | null;
    city: string | null;
    capacity: number | null;
    surface: string | null;
    image: string | null;
  };
  leagueContext?: {
    leagueId: number;
    season: number;
  };
}

export interface ApiFootballFixtureItem {
  fixture: {
    id: number;
    referee: string | null;
    timezone: string;
    date: string;
    timestamp: number;
    periods: {
      first: number | null;
      second: number | null;
    };
    venue: {
      id: number | null;
      name: string | null;
      city: string | null;
    };
    status: {
      long: string;
      short: string;
      elapsed: number | null;
    };
  };
  league: {
    id: number;
    name: string;
    country: string;
    logo: string;
    flag: string | null;
    season: number;
    round: string;
  };
  teams: {
    home: {
      id: number;
      name: string;
      logo: string;
      winner: boolean | null;
    };
    away: {
      id: number;
      name: string;
      logo: string;
      winner: boolean | null;
    };
  };
  goals: {
    home: number | null;
    away: number | null;
  };
  score: {
    halftime: { home: number | null; away: number | null };
    fulltime: { home: number | null; away: number | null };
    extratime: { home: number | null; away: number | null };
    penalty: { home: number | null; away: number | null };
  };
}

export interface ApiFootballOddsItem {
  league: {
    id: number;
    name: string;
    country: string;
    logo: string;
  };
  fixture: {
    id: number;
    timezone: string;
    date: string;
    timestamp: number;
  };
  update: string;
  bookmakers: Array<{
    id: number;
    name: string;
    bets: Array<{
      id: number;
      name: string;
      values: Array<{
        value: string;
        odd: string;
      }>;
    }>;
  }>;
}

export interface ApiFootballQuotaInfo {
  dailyLimit: number | null;
  dailyRemaining: number | null;
  minuteLimit: number | null;
  minuteRemaining: number | null;
  resetAt: string | null;
  resetSeconds: number | null;
  updatedAt: string;
}

export interface ApiFootballLeaguesQuery {
  id?: number;
  name?: string;
  country?: string;
  code?: string;
  season?: number;
  team?: number;
  type?: 'League' | 'Cup' | 'league' | 'cup' | string;
  current?: boolean;
  search?: string;
  continent?: string;
  women?: boolean;
  refresh?: boolean;
}

export interface ApiFootballTeamsResult {
  teams: ApiFootballTeamItem[];
  season: number | null;
  availableSeasons: number[];
  fromCache: boolean;
  pagesFetched: number;
  planLimitation: string | null;
}

// ---------------------------------------------------------------------------
// 2. Configuration, Cache TTL & Constantes
// ---------------------------------------------------------------------------

const DEFAULT_BACKEND_URL = 'https://xbet-backend.onrender.com';

const LEAGUES_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 heures (évite de relancer au démarrage)
const SEASONS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 heures
const COUNTRIES_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 heures
const TEAMS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 heures
const LIVE_CACHE_EXPIRY_MS = 30 * 1000; // 30 secondes
const UPCOMING_CACHE_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const ODDS_CACHE_EXPIRY_MS = 2 * 60 * 1000; // 2 minutes

const STORAGE_PREFIX = 'myapp_apifb_v5_';
const STORAGE_LEAGUES_KEY = `${STORAGE_PREFIX}leagues_all`;
const STORAGE_SEASONS_KEY = `${STORAGE_PREFIX}seasons`;
const STORAGE_COUNTRIES_KEY = `${STORAGE_PREFIX}countries`;
const STORAGE_TEAMS_PREFIX = `${STORAGE_PREFIX}teams_`;

// Liste des IDs de championnats majeurs (conservée pour rétrocompatibilité)
export const POPULAR_LEAGUE_IDS = [
  2,   // UEFA Champions League
  3,   // UEFA Europa League
  848, // UEFA Conference League
  39,  // Premier League (Angleterre)
  140, // La Liga (Espagne)
  135, // Serie A (Italie)
  78,  // Bundesliga (Allemagne)
  61,  // Ligue 1 (France)
  94,  // Primeira Liga (Portugal)
  88,  // Eredivisie (Pays-Bas)
  253, // Major League Soccer (USA)
  71,  // Serie A (Brésil)
  307, // Saudi Pro League (Arabie Saoudite)
  40,  // Championship (Angleterre)
  141, // Segunda División (Espagne)
  62,  // Ligue 2 (France)
  136, // Serie B (Italie)
  79,  // 2. Bundesliga (Allemagne)
  1,   // FIFA World Cup
  4,   // Euro Championship
  6,   // Africa Cup of Nations
  12,  // CAF Champions League
];

function resolveBackendBaseUrl(): string {
  const fromEnv =
    (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) ||
    (typeof process !== 'undefined' && process.env?.API_URL) ||
    DEFAULT_BACKEND_URL;
  return String(fromEnv || DEFAULT_BACKEND_URL).replace(/\/+$/, '');
}

// ---------------------------------------------------------------------------
// 3. Classe Client API-Football V3 (Sécurisée via Backend Proxy + Cache Persistant)
// ---------------------------------------------------------------------------

class ApiFootballService {
  private backendBaseUrl: string = resolveBackendBaseUrl();
  private serverHasApiKey: boolean = false;
  private lastQuota: ApiFootballQuotaInfo | null = null;
  private memoryCache = new Map<string, { timestamp: number; data: any }>();
  private inFlight = new Map<string, Promise<any>>();
  private hydrated = false;
  private backgroundStatusChecked = false;

  constructor() {
    this.backendBaseUrl = resolveBackendBaseUrl();
  }

  /**
   * Définir l'URL du backend proxy si nécessaire (tests ou environnement local).
   */
  public setBackendUrl(url: string): void {
    this.backendBaseUrl = url.replace(/\/+$/, '');
  }

  public getBackendUrl(): string {
    return this.backendBaseUrl;
  }

  /**
   * Conservation rétrocompatible : la clé API-Football doit rester exclusivement côté serveur (.env / Render).
   * Cette méthode ne stocke plus la clé en clair dans le code client.
   */
  public setApiKey(_key: string): void {
    // Sécurité : la clé API-Football est gérée strictement par le serveur proxy (/api/football).
  }

  /**
   * Ne retourne jamais de clé secrète côté client.
   */
  public getApiKey(): string {
    return '';
  }

  /**
   * Indique si le proxy serveur API-Football V3 est connecté et authentifié.
   */
  public hasApiKey(): boolean {
    return this.serverHasApiKey;
  }

  public getQuota(): ApiFootballQuotaInfo | null {
    return this.lastQuota ? { ...this.lastQuota } : null;
  }

  // -------------------------------------------------------------------------
  // Persistance AsyncStorage sécurisée (React Native + Web + Node)
  // -------------------------------------------------------------------------

  private async readPersistentCache<T>(storageKey: string, ttlMs: number): Promise<{ data: T; fresh: boolean } | null> {
    try {
      if (typeof AsyncStorage?.getItem !== 'function') return null;
      const raw = await AsyncStorage.getItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { timestamp: number; data: T };
      if (!parsed || parsed.data === undefined) return null;
      const fresh = Date.now() - Number(parsed.timestamp || 0) < ttlMs;
      return { data: parsed.data, fresh };
    } catch {
      return null;
    }
  }

  private async writePersistentCache<T>(storageKey: string, data: T): Promise<void> {
    try {
      if (typeof AsyncStorage?.setItem !== 'function') return;
      await AsyncStorage.setItem(storageKey, JSON.stringify({ timestamp: Date.now(), data }));
    } catch {
      // Ignore quota AsyncStorage ou environnement sans storage
    }
  }

  /**
   * Hydrate le registre de logos depuis le cache persistant AsyncStorage au démarrage (0 requête API).
   */
  public async hydrateCache(): Promise<void> {
    if (this.hydrated) return;
    this.hydrated = true;

    try {
      // Enregistrer immédiatement les logos du snapshot ouvert embarqué (0 appel réseau)
      if (hasBundledOpenSnapshot()) {
        footballLogoRegistry.registerLeagues(getBundledSnapshotLeagues());
        footballLogoRegistry.registerTeams(getAllBundledSnapshotTeams());
      }

      const cachedLeagues = await this.readPersistentCache<ApiFootballLeagueItem[]>(
        STORAGE_LEAGUES_KEY,
        LEAGUES_CACHE_TTL_MS
      );
      if (cachedLeagues?.data && Array.isArray(cachedLeagues.data) && cachedLeagues.data.length > 0) {
        this.memoryCache.set('leagues_all', {
          timestamp: cachedLeagues.fresh ? Date.now() : 0,
          data: cachedLeagues.data,
        });
        footballLogoRegistry.registerLeagues(cachedLeagues.data);
      }

      const cachedCountries = await this.readPersistentCache<ApiFootballCountryItem[]>(
        STORAGE_COUNTRIES_KEY,
        COUNTRIES_CACHE_TTL_MS
      );
      if (cachedCountries?.data && Array.isArray(cachedCountries.data)) {
        for (const c of cachedCountries.data) {
          footballLogoRegistry.registerCountryFlag(c.name, c.flag, c.code);
        }
      }
    } catch {
      // Silencieux
    }
  }

  // -------------------------------------------------------------------------
  // Appel HTTP générique vers le Proxy Backend /api/football/*
  // -------------------------------------------------------------------------

  private async fetchFromProxy<T>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {},
    options: { method?: 'GET' | 'POST'; body?: any; timeoutMs?: number } = {}
  ): Promise<T> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, String(v));
      }
    });
    const qs = query.toString();
    const url = `${this.backendBaseUrl}/api/football${path}${qs ? `?${qs}` : ''}`;
    const method = options.method || 'GET';
    const inflightKey = method === 'GET' ? url : `${method}:${url}:${JSON.stringify(options.body || {})}`;

    if (method === 'GET' && this.inFlight.has(inflightKey)) {
      return this.inFlight.get(inflightKey)!;
    }

    const run = (async (): Promise<T> => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
      const timeoutMs = options.timeoutMs ?? 8000;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;

      try {
        const res = await fetch(url, {
          method,
          headers: {
            Accept: 'application/json',
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          },
          body: options.body ? JSON.stringify(options.body) : undefined,
          signal: controller?.signal,
        });

        if (!res.ok) {
          throw new Error(`Erreur proxy API-Football (${res.status} ${res.statusText})`);
        }

        const json = await res.json();
        if (json?.quota) {
          this.lastQuota = json.quota;
        }
        if (typeof json?.hasApiKey === 'boolean') {
          this.serverHasApiKey = json.hasApiKey;
        }
        if (json?.success === false) {
          throw new Error(json.error || json.message || 'Erreur proxy API-Football');
        }
        return json as T;
      } finally {
        if (timer) clearTimeout(timer);
      }
    })();

    if (method === 'GET') {
      this.inFlight.set(inflightKey, run);
    }
    try {
      return await run;
    } finally {
      if (method === 'GET') {
        this.inFlight.delete(inflightKey);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 4. Endpoints Complets API-Football V3 (via Proxy + Cache)
  // -------------------------------------------------------------------------

  /**
   * Vérifie le statut du compte API-Football V3, les quotas et les statistiques du catalogue SQLite
   */
  public async checkAccountStatus(refresh: boolean = false): Promise<{
    requests: { current: number; limit_day: number };
    subscription: string;
    quota?: ApiFootballQuotaInfo | null;
    catalog?: any;
    hasApiKey?: boolean;
  }> {
    try {
      const json = await this.fetchFromProxy<any>('/status', refresh ? { refresh: 'true' } : {});
      this.serverHasApiKey = Boolean(json.hasApiKey);
      const status = json.status || {};
      return {
        requests: status.requests || { current: 0, limit_day: 100 },
        subscription: typeof status.subscription === 'string' ? status.subscription : status.subscription?.plan || 'Non connecté',
        quota: status.quota || null,
        catalog: json.catalog || null,
        hasApiKey: Boolean(json.hasApiKey),
      };
    } catch {
      return {
        requests: { current: 0, limit_day: 100 },
        subscription: 'Hors ligne (cache local)',
        quota: this.lastQuota,
        hasApiKey: false,
      };
    }
  }

  /**
   * Récupère toutes les saisons disponibles via GET /leagues/seasons
   */
  public async getSeasons(refresh: boolean = false): Promise<number[]> {
    const mem = this.memoryCache.get('seasons');
    if (!refresh && mem && Date.now() - mem.timestamp < SEASONS_CACHE_TTL_MS) {
      return mem.data as number[];
    }

    if (!refresh) {
      const persisted = await this.readPersistentCache<number[]>(STORAGE_SEASONS_KEY, SEASONS_CACHE_TTL_MS);
      if (persisted?.fresh && persisted.data.length > 0) {
        this.memoryCache.set('seasons', { timestamp: Date.now(), data: persisted.data });
        return persisted.data;
      }
    }

    try {
      const json = await this.fetchFromProxy<{ data: number[] }>('/seasons', refresh ? { refresh: 'true' } : {});
      const seasons = Array.isArray(json.data) ? json.data : [];
      if (seasons.length > 0) {
        this.memoryCache.set('seasons', { timestamp: Date.now(), data: seasons });
        void this.writePersistentCache(STORAGE_SEASONS_KEY, seasons);
        return seasons;
      }
    } catch {
      // Fallback cache expiré ou saisons par défaut
    }

    const stale = await this.readPersistentCache<number[]>(STORAGE_SEASONS_KEY, Number.MAX_SAFE_INTEGER);
    if (stale?.data && stale.data.length > 0) return stale.data;
    const yr = new Date().getFullYear();
    return [yr, yr - 1, yr - 2, yr - 3];
  }

  /**
   * Récupère la liste des pays couverts avec leurs drapeaux officiels (country.flag)
   */
  public async getCountries(refresh: boolean = false): Promise<ApiFootballCountryItem[]> {
    const mem = this.memoryCache.get('countries');
    if (!refresh && mem && Date.now() - mem.timestamp < COUNTRIES_CACHE_TTL_MS) {
      return mem.data as ApiFootballCountryItem[];
    }

    if (!refresh) {
      const persisted = await this.readPersistentCache<ApiFootballCountryItem[]>(
        STORAGE_COUNTRIES_KEY,
        COUNTRIES_CACHE_TTL_MS
      );
      if (persisted?.fresh && persisted.data.length > 0) {
        this.memoryCache.set('countries', { timestamp: Date.now(), data: persisted.data });
        for (const c of persisted.data) {
          footballLogoRegistry.registerCountryFlag(c.name, c.flag, c.code);
        }
        return persisted.data;
      }
    }

    try {
      const json = await this.fetchFromProxy<{ data: ApiFootballCountryItem[] }>(
        '/countries',
        refresh ? { refresh: 'true' } : {}
      );
      const countries = Array.isArray(json.data) ? json.data : [];
      if (countries.length > 0) {
        this.memoryCache.set('countries', { timestamp: Date.now(), data: countries });
        for (const c of countries) {
          footballLogoRegistry.registerCountryFlag(c.name, c.flag, c.code);
        }
        void this.writePersistentCache(STORAGE_COUNTRIES_KEY, countries);
        return countries;
      }
    } catch {
      // Fallback ci-dessous
    }

    const stale = await this.readPersistentCache<ApiFootballCountryItem[]>(
      STORAGE_COUNTRIES_KEY,
      Number.MAX_SAFE_INTEGER
    );
    return stale?.data || [];
  }

  /**
   * Filtre localement un catalogue de championnats déjà en cache selon les paramètres API-Football V3
   */
  private filterLeaguesLocally(
    leagues: ApiFootballLeagueItem[],
    params: ApiFootballLeaguesQuery
  ): ApiFootballLeagueItem[] {
    let list = leagues;
    if (params.id !== undefined) {
      list = list.filter((l) => l.league.id === Number(params.id));
    }
    if (params.name) {
      const n = normalizeGeoKey(params.name);
      list = list.filter((l) => normalizeGeoKey(l.league.name) === n);
    }
    if (params.country) {
      const c = normalizeGeoKey(params.country);
      list = list.filter(
        (l) =>
          normalizeGeoKey(l.country.name) === c ||
          normalizeGeoKey(l.meta?.countryNameFr || getFrenchCountryName(l.country.name)) === c
      );
    }
    if (params.code) {
      const codeUp = params.code.trim().toUpperCase();
      list = list.filter((l) => (l.country.code || '').toUpperCase() === codeUp);
    }
    if (params.type) {
      const tLow = params.type.toLowerCase();
      list = list.filter((l) => (l.league.type || '').toLowerCase() === tLow);
    }
    if (params.season !== undefined) {
      const yr = Number(params.season);
      list = list.filter((l) => Array.isArray(l.seasons) && l.seasons.some((s) => Number(s.year) === yr));
    }
    if (params.current !== undefined) {
      list = list.filter((l) => {
        const hasCurr = Array.isArray(l.seasons) && l.seasons.some((s) => Boolean(s.current));
        return params.current ? hasCurr : !hasCurr;
      });
    }
    if (params.women !== undefined) {
      list = list.filter((l) => {
        const w = l.meta?.isWomen ?? isWomenCompetition(l.league.name);
        return w === params.women;
      });
    }
    if (params.continent) {
      const contNorm = normalizeGeoKey(params.continent);
      list = list.filter((l) => {
        const c = normalizeGeoKey(
          l.meta?.continent || resolveCompetitionContinent(l.country.name, l.league.name)
        );
        if (contNorm === 'amerique' || contNorm === 'america') return c.includes('amerique');
        return c === contNorm;
      });
    }
    if (params.search && params.search.trim()) {
      const q = normalizeGeoKey(params.search);
      list = list.filter(
        (l) =>
          normalizeGeoKey(l.league.name).includes(q) ||
          normalizeGeoKey(l.country.name).includes(q) ||
          normalizeGeoKey(l.meta?.countryNameFr || getFrenchCountryName(l.country.name)).includes(q)
      );
    }
    return list;
  }

  /**
   * Récupère l'ensemble du catalogue des championnats API-Football V3 (sans limite artificielle).
   * Supporte : season, country, id, name, search, current, type, continent, women, code, team.
   */
  public async getLeagues(params: ApiFootballLeaguesQuery = {}): Promise<ApiFootballLeagueItem[]> {
    await this.hydrateCache();

    const isUnfilteredAll =
      !params.id &&
      !params.name &&
      !params.country &&
      !params.code &&
      !params.season &&
      !params.team &&
      !params.type &&
      params.current === undefined &&
      !params.search &&
      !params.continent &&
      params.women === undefined;

    // 1. Si on a déjà le catalogue complet en cache mémoire frais, filtrer localement (0 requête!)
    const allMem = this.memoryCache.get('leagues_all');
    if (!params.refresh && !params.team && allMem && allMem.data?.length > 0 && Date.now() - allMem.timestamp < LEAGUES_CACHE_TTL_MS) {
      const filtered = isUnfilteredAll ? allMem.data : this.filterLeaguesLocally(allMem.data, params);
      if (filtered.length > 0 || isUnfilteredAll) {
        return filtered;
      }
    }

    // 2. Vérifier le cache persistant AsyncStorage si le cache mémoire est vide
    if (!params.refresh && !params.team) {
      const persisted = await this.readPersistentCache<ApiFootballLeagueItem[]>(
        STORAGE_LEAGUES_KEY,
        LEAGUES_CACHE_TTL_MS
      );
      if (persisted?.fresh && persisted.data.length > 0) {
        this.memoryCache.set('leagues_all', { timestamp: Date.now(), data: persisted.data });
        footballLogoRegistry.registerLeagues(persisted.data);
        return isUnfilteredAll ? persisted.data : this.filterLeaguesLocally(persisted.data, params);
      }
    }

    // 2b. Sans abonnement API-Football payant : servir immédiatement le snapshot embarqué (0 ms, aucun blocage Render)
    if (!params.refresh && !params.team && !this.serverHasApiKey && hasBundledOpenSnapshot()) {
      const bundled = getBundledSnapshotLeagues();
      this.memoryCache.set('leagues_all', { timestamp: Date.now(), data: bundled });
      footballLogoRegistry.registerLeagues(bundled);
      if (!this.backgroundStatusChecked) {
        this.backgroundStatusChecked = true;
        void this.checkAccountStatus().catch(() => {});
      }
      return isUnfilteredAll ? bundled : this.filterLeaguesLocally(bundled, params);
    }

    // 3. Requête vers le proxy backend sécurisé (/api/football/leagues)
    try {
      const queryParams: Record<string, any> = {};
      if (params.id !== undefined) queryParams.id = params.id;
      if (params.name) queryParams.name = params.name;
      if (params.country) queryParams.country = params.country;
      if (params.code) queryParams.code = params.code;
      if (params.season !== undefined) queryParams.season = params.season;
      if (params.team !== undefined) queryParams.team = params.team;
      if (params.type) queryParams.type = params.type;
      if (params.current !== undefined) queryParams.current = String(params.current);
      if (params.search) queryParams.search = params.search;
      if (params.continent) queryParams.continent = params.continent;
      if (params.women !== undefined) queryParams.women = String(params.women);
      if (params.refresh) queryParams.refresh = 'true';

      const json = await this.fetchFromProxy<{ data: ApiFootballLeagueItem[] }>('/leagues', queryParams);
      let leagues = Array.isArray(json.data) ? json.data : [];

      // Si le serveur distant n'est pas encore redéployé et renvoie un repli plus restreint ou moins récent que le snapshot synchronisé
      if (isUnfilteredAll && !this.serverHasApiKey && hasBundledOpenSnapshot()) {
        const bundled = getBundledSnapshotLeagues();
        if (leagues.length <= bundled.length) {
          leagues = bundled;
        }
      }

      if (leagues.length > 0) {
        footballLogoRegistry.registerLeagues(leagues);
        footballLogoRegistry.prefetchLogos(leagues.slice(0, 30).map((l) => l.league.logo));

        if (isUnfilteredAll) {
          this.memoryCache.set('leagues_all', { timestamp: Date.now(), data: leagues });
          void this.writePersistentCache(STORAGE_LEAGUES_KEY, leagues);
        }
        return leagues;
      }
    } catch {
      // Bascule propre vers le cache persistant même expiré, sinon fallback catalogue local
    }

    const stale = await this.readPersistentCache<ApiFootballLeagueItem[]>(
      STORAGE_LEAGUES_KEY,
      Number.MAX_SAFE_INTEGER
    );
    if (stale?.data && stale.data.length > 0) {
      footballLogoRegistry.registerLeagues(stale.data);
      return isUnfilteredAll ? stale.data : this.filterLeaguesLocally(stale.data, params);
    }

    // Repli riche : snapshot synchronisé réel (ESPN + TheSportsDB + Afrique) avant SPORTS_CATALOG
    if (hasBundledOpenSnapshot()) {
      const bundled = getBundledSnapshotLeagues();
      footballLogoRegistry.registerLeagues(bundled);
      return isUnfilteredAll ? bundled : this.filterLeaguesLocally(bundled, params);
    }

    const fallback = this.getLocalFallbackLeagues();
    return isUnfilteredAll ? fallback : this.filterLeaguesLocally(fallback, params);
  }

  /**
   * Retourne les championnats organisés dynamiquement par Pays (Angleterre, Espagne, France, Cameroun, ...)
   */
  public async getLeaguesGroupedByCountry(
    params: ApiFootballLeaguesQuery = {}
  ): Promise<ApiFootballCountryGroup[]> {
    const leagues = await this.getLeagues(params);
    const groups = new Map<string, ApiFootballCountryGroup>();

    for (const item of leagues) {
      const cName = item.country?.name || 'World';
      let g = groups.get(cName);
      if (!g) {
        g = {
          country: cName,
          countryFr: item.meta?.countryNameFr || getFrenchCountryName(cName),
          code: item.country?.code || null,
          flag: item.country?.flag || footballLogoRegistry.resolveOfficialCountryFlag(cName, item.country?.code),
          continent: resolveCompetitionContinent(cName, ''),
          leagueCount: 0,
          leagues: [],
        };
        groups.set(cName, g);
      }
      if (!g.flag && item.country?.flag) g.flag = item.country.flag;
      g.leagues.push(item);
    }

    const result = Array.from(groups.values()).map((g) => {
      g.leagues.sort((a, b) => {
        const tierA = a.meta?.divisionTier ?? inferDivisionTier(a.league.name, a.league.type, a.league.id);
        const tierB = b.meta?.divisionTier ?? inferDivisionTier(b.league.name, b.league.type, b.league.id);
        if (tierA !== tierB) return tierA - tierB;
        return a.league.name.localeCompare(b.league.name, 'fr');
      });
      g.leagueCount = g.leagues.length;
      return g;
    });

    result.sort((a, b) => compareCountryDisplayOrder(a.country, b.country));
    return result;
  }

  /**
   * Récupère les détails complets d'un championnat + saisons + équipes
   */
  public async getLeagueDetails(leagueId: number, season?: number): Promise<any | null> {
    try {
      const json = await this.fetchFromProxy<{ data: any }>(
        `/leagues/${leagueId}`,
        season ? { season } : {}
      );
      if (json.data?.league) {
        footballLogoRegistry.registerLeagues([json.data.league]);
      }
      if (Array.isArray(json.data?.teams)) {
        footballLogoRegistry.registerTeams(json.data.teams);
      }
      return json.data || null;
    } catch {
      return null;
    }
  }

  /**
   * Récupère TOUTES les équipes d'un championnat pour sa saison (avec métadonnées complètes,
   * pagination gérée côté serveur, cache persistant AsyncStorage et zéro doublon).
   */
  public async getTeamsDetailed(
    leagueIdOrName: number | string,
    options: { season?: number; national?: boolean; refresh?: boolean; countryHint?: string } = {}
  ): Promise<ApiFootballTeamsResult> {
    await this.hydrateCache();

    const numericId = footballLogoRegistry.resolveApiLeagueId(
      leagueIdOrName,
      typeof leagueIdOrName === 'string' ? leagueIdOrName : undefined,
      options.countryHint
    );

    if (!numericId) {
      const local = this.getLocalFallbackTeams(leagueIdOrName);
      return {
        teams: local,
        season: options.season ?? null,
        availableSeasons: options.season ? [options.season] : [],
        fromCache: true,
        pagesFetched: 0,
        planLimitation: null,
      };
    }

    const seasonKey = options.season ? String(options.season) : 'auto';
    const natKey = options.national !== undefined ? String(options.national) : 'all';
    const memKey = `teams_${numericId}_${seasonKey}_${natKey}`;
    const storageKey = `${STORAGE_TEAMS_PREFIX}${numericId}_${seasonKey}`;

    // 1. Cache mémoire frais
    if (!options.refresh) {
      const mem = this.memoryCache.get(memKey);
      if (mem && Date.now() - mem.timestamp < TEAMS_CACHE_TTL_MS) {
        return mem.data as ApiFootballTeamsResult;
      }

      // 2. Cache persistant AsyncStorage frais
      const persisted = await this.readPersistentCache<ApiFootballTeamsResult>(storageKey, TEAMS_CACHE_TTL_MS);
      if (persisted?.fresh && persisted.data?.teams?.length > 0) {
        footballLogoRegistry.registerTeams(persisted.data.teams);
        let teams = persisted.data.teams;
        if (options.national !== undefined) {
          teams = teams.filter((t) => Boolean(t.team.national) === options.national);
        }
        const out: ApiFootballTeamsResult = { ...persisted.data, teams, fromCache: true };
        this.memoryCache.set(memKey, { timestamp: Date.now(), data: out });
        return out;
      }
    }

    // 2b. Sans abonnement API-Football payant : servir immédiatement les équipes 2026-27 du snapshot embarqué (0 ms)
    if (!options.refresh && !this.serverHasApiKey) {
      const snapTeams = getBundledSnapshotTeamsForLeague(numericId);
      if (
        snapTeams &&
        snapTeams.teams.length > 0 &&
        (options.season === undefined || options.season === snapTeams.season)
      ) {
        footballLogoRegistry.registerTeams(snapTeams.teams);
        let teams = snapTeams.teams;
        if (options.national !== undefined) {
          teams = teams.filter((t) => Boolean(t.team.national) === options.national);
        }
        const out: ApiFootballTeamsResult = {
          teams,
          season: snapTeams.season,
          availableSeasons: [snapTeams.season],
          fromCache: true,
          pagesFetched: 0,
          planLimitation: null,
        };
        this.memoryCache.set(memKey, { timestamp: Date.now(), data: out });
        return out;
      }
    }

    // 3. Requête via le proxy backend (/api/football/teams?league=ID&season=...)
    try {
      const queryParams: Record<string, any> = { league: numericId };
      if (options.season !== undefined) queryParams.season = options.season;
      if (options.national !== undefined) queryParams.national = String(options.national);
      if (options.refresh) queryParams.refresh = 'true';

      const json = await this.fetchFromProxy<{
        data: ApiFootballTeamItem[];
        season?: number | null;
        availableSeasons?: number[];
        fromCache?: boolean;
        pagesFetched?: number;
        planLimitation?: string | null;
      }>('/teams', queryParams);

      const rawTeams = Array.isArray(json.data) ? json.data : [];

      // Déduplication par team.id officiel API-Football
      const dedupMap = new Map<number, ApiFootballTeamItem>();
      for (const item of rawTeams) {
        if (!item?.team?.id) continue;
        dedupMap.set(Number(item.team.id), item);
      }
      let teams = Array.from(dedupMap.values());
      let resolvedSeason = json.season ?? options.season ?? null;
      let resolvedAvailableSeasons = Array.isArray(json.availableSeasons) ? json.availableSeasons : [];
      let resolvedFromCache = Boolean(json.fromCache);
      let resolvedPagesFetched = Number(json.pagesFetched) || 0;

      // Si le serveur distant n'est pas encore redéployé et renvoie un repli sans saison 2026 ou plus restreint que le snapshot synchronisé
      if (!this.serverHasApiKey) {
        const snapTeams = getBundledSnapshotTeamsForLeague(numericId);
        if (snapTeams && snapTeams.teams.length > 0) {
          const snapFiltered =
            options.national !== undefined
              ? snapTeams.teams.filter((t) => Boolean(t.team.national) === options.national)
              : snapTeams.teams;
          const remoteSeason = Number(json.season) || 0;
          const shouldPreferSnapshot =
            snapFiltered.length > 0 &&
            (remoteSeason === 0 ||
              remoteSeason < snapTeams.season ||
              (remoteSeason === snapTeams.season && snapFiltered.length >= teams.length));
          if (shouldPreferSnapshot) {
            teams = snapFiltered;
            resolvedSeason = snapTeams.season;
            resolvedAvailableSeasons = [snapTeams.season];
            resolvedFromCache = true;
            resolvedPagesFetched = 0;
          }
        }
      }

      if (teams.length > 0) {
        footballLogoRegistry.registerTeams(teams);
        footballLogoRegistry.prefetchLogos(teams.slice(0, 40).map((t) => t.team.logo));

        const result: ApiFootballTeamsResult = {
          teams,
          season: resolvedSeason,
          availableSeasons: resolvedAvailableSeasons,
          fromCache: resolvedFromCache,
          pagesFetched: resolvedPagesFetched,
          planLimitation: json.planLimitation ?? null,
        };

        this.memoryCache.set(memKey, { timestamp: Date.now(), data: result });
        if (options.national === undefined) {
          void this.writePersistentCache(storageKey, result);
        }
        return result;
      }

      // Si le serveur a répondu 0 équipe ET avait une clé API active, respecter la vérité API (ne pas inventer d'équipes fictives)
      if (this.serverHasApiKey) {
        return {
          teams: [],
          season: json.season ?? options.season ?? null,
          availableSeasons: Array.isArray(json.availableSeasons) ? json.availableSeasons : [],
          fromCache: Boolean(json.fromCache),
          pagesFetched: Number(json.pagesFetched) || 0,
          planLimitation: json.planLimitation ?? null,
        };
      }
    } catch {
      // Bascule vers cache persistant même expiré avant fallback catalogue local
    }

    const stale = await this.readPersistentCache<ApiFootballTeamsResult>(storageKey, Number.MAX_SAFE_INTEGER);
    if (stale?.data?.teams && stale.data.teams.length > 0) {
      footballLogoRegistry.registerTeams(stale.data.teams);
      let teams = stale.data.teams;
      if (options.national !== undefined) {
        teams = teams.filter((t) => Boolean(t.team.national) === options.national);
      }
      return { ...stale.data, teams, fromCache: true };
    }

    // Repli riche : équipes réelles du snapshot synchronisé (logos officiels PNG)
    const snapTeams = getBundledSnapshotTeamsForLeague(numericId);
    if (snapTeams && snapTeams.teams.length > 0) {
      footballLogoRegistry.registerTeams(snapTeams.teams);
      let teams = snapTeams.teams;
      if (options.national !== undefined) {
        teams = teams.filter((t) => Boolean(t.team.national) === options.national);
      }
      return {
        teams,
        season: snapTeams.season,
        availableSeasons: [snapTeams.season],
        fromCache: true,
        pagesFetched: 0,
        planLimitation: null,
      };
    }

    const local = this.getLocalFallbackTeams(leagueIdOrName);
    return {
      teams: local,
      season: options.season ?? null,
      availableSeasons: options.season ? [options.season] : [],
      fromCache: true,
      pagesFetched: 0,
      planLimitation: null,
    };
  }

  /**
   * Récupère les équipes d'un championnat (signature rétrocompatible).
   * Ne force plus 2024 par défaut : laisse le serveur résoudre la saison courante réelle de la ligue si `season` est omis.
   */
  public async getTeams(leagueId: number | string, season?: number): Promise<ApiFootballTeamItem[]> {
    const res = await this.getTeamsDetailed(leagueId, { season });
    return res.teams;
  }

  /**
   * Recherche globale d'équipes (clubs ou sélections) via le proxy backend
   */
  public async searchTeams(params: {
    search?: string;
    country?: string;
    national?: boolean;
    id?: number;
  }): Promise<ApiFootballTeamItem[]> {
    try {
      const json = await this.fetchFromProxy<{ data: ApiFootballTeamItem[] }>('/teams', {
        search: params.search,
        country: params.country,
        national: params.national !== undefined ? String(params.national) : undefined,
        id: params.id,
      });
      const list = Array.isArray(json.data) ? json.data : [];
      if (list.length > 0) {
        footballLogoRegistry.registerTeams(list);
      }
      return list;
    } catch {
      return [];
    }
  }

  /**
   * Détails d'une équipe + toutes ses compétitions & saisons associées
   */
  public async getTeamDetails(teamId: number): Promise<any | null> {
    try {
      const json = await this.fetchFromProxy<{ data: any }>(`/teams/${teamId}`);
      if (json.data?.team) {
        footballLogoRegistry.registerTeams([json.data]);
      }
      return json.data || null;
    } catch {
      return null;
    }
  }

  /**
   * Déclenche une synchronisation progressive côté serveur (non bloquante)
   */
  public async triggerProgressiveSync(options?: {
    maxRequests?: number;
    countries?: string[];
    leagueIds?: number[];
    forceLeagues?: boolean;
  }): Promise<any> {
    try {
      return await this.fetchFromProxy<any>('/sync', {}, { method: 'POST', body: options || {} });
    } catch {
      return null;
    }
  }

  public async getSyncStatus(): Promise<any | null> {
    try {
      return await this.fetchFromProxy<any>('/sync/status');
    } catch {
      return null;
    }
  }

  /**
   * Récupère les matchs en direct (Live Scores)
   */
  public async getLiveFixtures(leagueId?: number | string): Promise<ApiFootballFixtureItem[]> {
    const cacheKey = `live_${leagueId || 'all'}`;
    const mem = this.memoryCache.get(cacheKey);
    if (mem && Date.now() - mem.timestamp < LIVE_CACHE_EXPIRY_MS) {
      return mem.data as ApiFootballFixtureItem[];
    }

    try {
      const json = await this.fetchFromProxy<{ fixtures: ApiFootballFixtureItem[] }>(
        '/fixtures/live',
        leagueId ? { league: leagueId } : {}
      );
      const fixtures = Array.isArray(json.fixtures) ? json.fixtures : [];
      if (fixtures.length > 0 || this.serverHasApiKey) {
        this.registerFixtureLogos(fixtures);
        this.memoryCache.set(cacheKey, { timestamp: Date.now(), data: fixtures });
        return fixtures;
      }
    } catch {
      // Fallback local
    }

    return this.getLocalFallbackLiveFixtures();
  }

  /**
   * Récupère les prochains matchs programmés
   */
  public async getUpcomingFixtures(
    options: { league?: number | string; next?: number; date?: string } = {}
  ): Promise<ApiFootballFixtureItem[]> {
    const cacheKey = `upcoming_${JSON.stringify(options)}`;
    const mem = this.memoryCache.get(cacheKey);
    if (mem && Date.now() - mem.timestamp < UPCOMING_CACHE_EXPIRY_MS) {
      return mem.data as ApiFootballFixtureItem[];
    }

    try {
      const json = await this.fetchFromProxy<{ fixtures: ApiFootballFixtureItem[] }>('/fixtures/upcoming', {
        league: options.league,
        next: options.next ?? (!options.date ? 20 : undefined),
        date: options.date,
      });
      const fixtures = Array.isArray(json.fixtures) ? json.fixtures : [];
      if (fixtures.length > 0 || this.serverHasApiKey) {
        this.registerFixtureLogos(fixtures);
        this.memoryCache.set(cacheKey, { timestamp: Date.now(), data: fixtures });
        return fixtures;
      }
    } catch {
      // Fallback local
    }

    return this.getLocalFallbackUpcomingFixtures();
  }

  /**
   * Récupère les cotes des bookmakers pour un match
   */
  public async getOddsForFixture(fixtureId: number | string): Promise<ApiFootballOddsItem | null> {
    const cacheKey = `odds_${fixtureId}`;
    const mem = this.memoryCache.get(cacheKey);
    if (mem && Date.now() - mem.timestamp < ODDS_CACHE_EXPIRY_MS) {
      return mem.data as ApiFootballOddsItem | null;
    }

    try {
      const json = await this.fetchFromProxy<{ data: ApiFootballOddsItem | null }>(`/odds/${fixtureId}`);
      const odds = json.data || null;
      this.memoryCache.set(cacheKey, { timestamp: Date.now(), data: odds });
      return odds;
    } catch {
      return null;
    }
  }

  private registerFixtureLogos(fixtures: ApiFootballFixtureItem[]): void {
    const leaguesToReg: any[] = [];
    const teamsToReg: any[] = [];
    for (const f of fixtures) {
      if (f?.league?.id && f?.league?.name) {
        leaguesToReg.push({
          league: { id: f.league.id, name: f.league.name, logo: f.league.logo },
          country: { name: f.league.country, flag: f.league.flag },
        });
      }
      if (f?.teams?.home?.id) {
        teamsToReg.push({
          team: { id: f.teams.home.id, name: f.teams.home.name, logo: f.teams.home.logo, national: false },
        });
      }
      if (f?.teams?.away?.id) {
        teamsToReg.push({
          team: { id: f.teams.away.id, name: f.teams.away.name, logo: f.teams.away.logo, national: false },
        });
      }
    }
    if (leaguesToReg.length) footballLogoRegistry.registerLeagues(leaguesToReg);
    if (teamsToReg.length) footballLogoRegistry.registerTeams(teamsToReg);
  }

  // -------------------------------------------------------------------------
  // 5. Mappeur vers MatchEvent & Résolution des Logos Officiels
  // -------------------------------------------------------------------------

  public convertFixtureToMatchEvent(fixture: ApiFootballFixtureItem, customOdd?: number): MatchEvent {
    const isLive = ['1H', '2H', 'HT', 'ET', 'P', 'LIVE', 'BT'].includes(fixture.fixture.status.short);
    const isFinished = ['FT', 'AET', 'PEN'].includes(fixture.fixture.status.short);

    const homeScore = fixture.goals.home ?? 0;
    const awayScore = fixture.goals.away ?? 0;
    const actualScore = `${homeScore}-${awayScore}`;
    const odd = customOdd || this.estimateMatchOdds(fixture);

    const matchDate = new Date(fixture.fixture.date);
    const day = String(matchDate.getDate()).padStart(2, '0');
    const month = String(matchDate.getMonth() + 1).padStart(2, '0');
    const year = matchDate.getFullYear();
    const hours = String(matchDate.getHours()).padStart(2, '0');
    const mins = String(matchDate.getMinutes()).padStart(2, '0');
    const formattedDate = `${day}.${month}.${year} (${hours}:${mins})`;

    const homeTeamLogo =
      fixture.teams.home.logo || this.resolveTeamLogo(fixture.teams.home.name) || '';
    const awayTeamLogo =
      fixture.teams.away.logo || this.resolveTeamLogo(fixture.teams.away.name) || '';
    const leagueLogo =
      fixture.league.logo || this.resolveLeagueLogo(fixture.league.name) || '';

    return {
      id: `apifb-${fixture.fixture.id}`,
      sport: 'Football',
      league: fixture.league.name,
      tournamentName: fixture.league.name,
      badge: leagueLogo,
      date: formattedDate,
      homeTeam: {
        name: fixture.teams.home.name,
        logo: homeTeamLogo,
      },
      awayTeam: {
        name: fixture.teams.away.name,
        logo: awayTeamLogo,
      },
      prediction: `V1 (Victoire ${fixture.teams.home.name})`,
      odd,
      status: isFinished ? (homeScore > awayScore ? 'Gain' : 'Perdu') : 'Accepté',
      isLive,
      actualScore,
      gameCategory: 'sports',
    };
  }

  public resolveTeamLogo(nameOrId: string, isNational?: boolean): string | null {
    return (
      footballLogoRegistry.resolveOfficialTeamLogo(nameOrId, isNational) ||
      resolveCatalogTeamLogo(nameOrId)
    );
  }

  public resolveLeagueLogo(nameOrId: string): string | null {
    return (
      footballLogoRegistry.resolveOfficialLeagueLogo(nameOrId) ||
      resolveCatalogCompetitionLogo(nameOrId)
    );
  }

  private estimateMatchOdds(fixture: ApiFootballFixtureItem): number {
    const base = 1.65 + ((fixture.fixture.id % 200) / 100);
    return Math.round(base * 100) / 100;
  }

  public clearCache(): void {
    this.memoryCache.clear();
  }

  // -------------------------------------------------------------------------
  // 6. Données de Fallback Locales (uniquement hors ligne si aucun cache synced)
  // -------------------------------------------------------------------------

  private getLocalFallbackLeagues(): ApiFootballLeagueItem[] {
    return SPORTS_CATALOG.filter((c: Competition) => c.sport === 'Football').map((comp: Competition, idx: number) => {
      const idMatch = comp.logo.match(/leagues\/(\d+)\.png/);
      const leagueId = idMatch
        ? parseInt(idMatch[1], 10)
        : footballLogoRegistry.resolveApiLeagueId(comp.id, comp.name, comp.country) ||
          parseInt(comp.id.replace(/[^0-9]/g, ''), 10) ||
          (10000 + idx);

      const countryName = comp.country || 'World';
      const currentYear = new Date().getFullYear();

      return {
        league: {
          id: leagueId,
          name: comp.name,
          type: 'League',
          logo: comp.logo,
        },
        country: {
          name: countryName,
          code: null,
          flag: footballLogoRegistry.resolveOfficialCountryFlag(countryName),
        },
        seasons: [
          {
            year: currentYear,
            start: `${currentYear}-08-01`,
            end: `${currentYear + 1}-05-30`,
            current: true,
            coverage: {},
          },
        ],
        meta: {
          continent: resolveCompetitionContinent(countryName, comp.name),
          countryNameFr: getFrenchCountryName(countryName),
          isWomen: isWomenCompetition(comp.name),
          isInternational: countryName.toLowerCase() === 'international' || countryName.toLowerCase() === 'world',
          divisionTier: inferDivisionTier(comp.name, 'League', leagueId),
          currentSeason: currentYear,
          latestSeason: currentYear,
          teamsCount: comp.teams?.length || 0,
          teamsSyncedSeason: currentYear,
          teamsSyncedAt: null,
        },
      };
    });
  }

  private getLocalFallbackTeams(leagueId: number | string): ApiFootballTeamItem[] {
    const clean = String(leagueId).trim().toLowerCase();
    const found =
      SPORTS_CATALOG.find(
        (c: Competition) =>
          c.sport === 'Football' &&
          (c.id.toLowerCase() === clean ||
            c.name.toLowerCase() === clean ||
            c.logo.includes(`/leagues/${clean}.png`))
      ) ||
      SPORTS_CATALOG.find(
        (c: Competition) =>
          c.sport === 'Football' &&
          (c.id.toLowerCase().includes(clean) || c.name.toLowerCase().includes(clean))
      );

    if (found && found.teams) {
      const isNationalLeague = found.category === 'national';
      return found.teams.map((t: Team, idx: number) => {
        const idMatch = t.logo.match(/teams\/(\d+)\.png/);
        const teamId = idMatch
          ? parseInt(idMatch[1], 10)
          : parseInt(t.id.replace(/[^0-9]/g, ''), 10) || (50000 + idx);

        return {
          team: {
            id: teamId,
            name: t.name,
            code: t.shortName || null,
            country: t.country || found.country || 'World',
            founded: null,
            national: isNationalLeague,
            logo: t.logo,
          },
        };
      });
    }
    return [];
  }

  private getLocalFallbackLiveFixtures(): ApiFootballFixtureItem[] {
    const now = new Date();
    return [
      {
        fixture: {
          id: 1205401,
          referee: 'Clément Turpin',
          timezone: 'UTC',
          date: now.toISOString(),
          timestamp: Math.floor(now.getTime() / 1000),
          periods: { first: null, second: null },
          venue: { id: 541, name: 'Santiago Bernabéu', city: 'Madrid' },
          status: { long: 'First Half', short: '1H', elapsed: 34 },
        },
        league: {
          id: 2,
          name: 'UEFA Champions League',
          country: 'World',
          logo: 'https://media.api-sports.io/football/leagues/2.png',
          flag: null,
          season: 2026,
          round: 'Phase de groupes',
        },
        teams: {
          home: {
            id: 541,
            name: 'Real Madrid',
            logo: 'https://media.api-sports.io/football/teams/541.png',
            winner: null,
          },
          away: {
            id: 50,
            name: 'Manchester City',
            logo: 'https://media.api-sports.io/football/teams/50.png',
            winner: null,
          },
        },
        goals: { home: 1, away: 1 },
        score: {
          halftime: { home: 1, away: 1 },
          fulltime: { home: null, away: null },
          extratime: { home: null, away: null },
          penalty: { home: null, away: null },
        },
      },
      {
        fixture: {
          id: 1205402,
          referee: 'Michael Oliver',
          timezone: 'UTC',
          date: now.toISOString(),
          timestamp: Math.floor(now.getTime() / 1000),
          periods: { first: null, second: null },
          venue: { id: 157, name: 'Allianz Arena', city: 'Munich' },
          status: { long: 'Second Half', short: '2H', elapsed: 67 },
        },
        league: {
          id: 2,
          name: 'UEFA Champions League',
          country: 'World',
          logo: 'https://media.api-sports.io/football/leagues/2.png',
          flag: null,
          season: 2026,
          round: 'Phase de groupes',
        },
        teams: {
          home: {
            id: 157,
            name: 'Bayern Munich',
            logo: 'https://media.api-sports.io/football/teams/157.png',
            winner: null,
          },
          away: {
            id: 85,
            name: 'Paris Saint-Germain',
            logo: 'https://media.api-sports.io/football/teams/85.png',
            winner: null,
          },
        },
        goals: { home: 2, away: 1 },
        score: {
          halftime: { home: 1, away: 0 },
          fulltime: { home: null, away: null },
          extratime: { home: null, away: null },
          penalty: { home: null, away: null },
        },
      },
      {
        fixture: {
          id: 1205403,
          referee: 'Anthony Taylor',
          timezone: 'UTC',
          date: now.toISOString(),
          timestamp: Math.floor(now.getTime() / 1000),
          periods: { first: null, second: null },
          venue: { id: 42, name: 'Emirates Stadium', city: 'London' },
          status: { long: 'First Half', short: '1H', elapsed: 18 },
        },
        league: {
          id: 39,
          name: 'Premier League',
          country: 'England',
          logo: 'https://media.api-sports.io/football/leagues/39.png',
          flag: null,
          season: 2026,
          round: 'Matchday 5',
        },
        teams: {
          home: {
            id: 42,
            name: 'Arsenal',
            logo: 'https://media.api-sports.io/football/teams/42.png',
            winner: null,
          },
          away: {
            id: 49,
            name: 'Chelsea',
            logo: 'https://media.api-sports.io/football/teams/49.png',
            winner: null,
          },
        },
        goals: { home: 0, away: 0 },
        score: {
          halftime: { home: 0, away: 0 },
          fulltime: { home: null, away: null },
          extratime: { home: null, away: null },
          penalty: { home: null, away: null },
        },
      },
    ];
  }

  private getLocalFallbackUpcomingFixtures(): ApiFootballFixtureItem[] {
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
    return [
      {
        fixture: {
          id: 1205501,
          referee: null,
          timezone: 'UTC',
          date: tomorrow.toISOString(),
          timestamp: Math.floor(tomorrow.getTime() / 1000),
          periods: { first: null, second: null },
          venue: { id: 529, name: 'Camp Nou', city: 'Barcelona' },
          status: { long: 'Not Started', short: 'NS', elapsed: null },
        },
        league: {
          id: 140,
          name: 'La Liga',
          country: 'Spain',
          logo: 'https://media.api-sports.io/football/leagues/140.png',
          flag: null,
          season: 2026,
          round: 'Journée 6',
        },
        teams: {
          home: {
            id: 529,
            name: 'FC Barcelona',
            logo: 'https://media.api-sports.io/football/teams/529.png',
            winner: null,
          },
          away: {
            id: 530,
            name: 'Atlético Madrid',
            logo: 'https://media.api-sports.io/football/teams/530.png',
            winner: null,
          },
        },
        goals: { home: null, away: null },
        score: {
          halftime: { home: null, away: null },
          fulltime: { home: null, away: null },
          extratime: { home: null, away: null },
          penalty: { home: null, away: null },
        },
      },
    ];
  }
}

export const apiFootballService = new ApiFootballService();
export default apiFootballService;
