/**
 * Moteur Backend API-Football V3 (API-SPORTS) avec :
 * - Sécurisation stricte de la clé API (serveur uniquement, jamais exposée au client)
 * - Pagination complète (paging.current -> paging.total via ?page=N)
 * - Gestion des quotas & headers API-Sports (x-ratelimit-requests-limit/remaining, x-ratelimit-limit/remaining, x-ratelimit-reset)
 * - File d'attente limitée, anti-doublon des requêtes en vol, gestion HTTP 429 & errors.rateLimit avec backoff
 * - Persistance SQLite relationnelle sans doublon (pays, saisons, championnats, équipes, liaisons ligue/saison/équipe)
 * - Synchronisation progressive avec reprise sur interruption
 */

import fs from 'fs';
import path from 'path';
import type Database from 'better-sqlite3';
import { getSqliteDb } from '../database/sqlite';
import {
  FootballContinent,
  compareCountryDisplayOrder,
  getFrenchCountryName,
  inferDivisionTier,
  isWomenCompetition,
  normalizeGeoKey,
  resolveCompetitionContinent,
} from '../utils/footballGeo';
import {
  OpenLeagueRecord,
  OpenTeamRecord,
  fetchEspnFixtures,
  fetchEspnLeaguesCatalog,
  fetchEspnTeamsForLeague,
  fetchTheSportsDbComplementLeagues,
  fetchTheSportsDbTeamsForLeague,
  getLocalVerifiedComplement,
  isNationalCompetitionSlug,
} from './openFootballProvider';

const DEFAULT_BASE_URL = 'https://v3.football.api-sports.io';
const LEAGUES_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const SEASONS_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const COUNTRIES_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours
const CURRENT_SEASON_TEAMS_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const HISTORICAL_SEASON_TEAMS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 jours
const LIVE_FIXTURES_TTL_MS = 30 * 1000; // 30s
const UPCOMING_FIXTURES_TTL_MS = 5 * 60 * 1000; // 5m
const ODDS_TTL_MS = 2 * 60 * 1000; // 2m

const PLACEHOLDER_KEYS = new Set([
  '',
  'ta_cle_api_football_ici',
  'your_api_sports_key_here',
  'YOUR_API_KEY',
  'changeme',
]);

// ---------------------------------------------------------------------------
// Interfaces API-Football V3 officielles
// ---------------------------------------------------------------------------

export interface ApiFootballEnvelope<T> {
  get: string;
  parameters: Record<string, any> | any[];
  errors: Record<string, string> | any[];
  results: number;
  paging: {
    current: number;
    total: number;
  };
  response: T;
}

export interface ApiFootballCountry {
  name: string;
  code: string | null;
  flag: string | null;
}

export interface ApiFootballLeagueSeason {
  year: number;
  start: string;
  end: string;
  current: boolean;
  coverage?: any;
}

export interface ApiFootballLeagueItem {
  league: {
    id: number;
    name: string;
    type: 'League' | 'Cup' | string;
    logo: string | null;
  };
  country: {
    name: string;
    code: string | null;
    flag: string | null;
  };
  seasons: ApiFootballLeagueSeason[];
  // Métadonnées enrichies côté serveur (n'altère pas le format officiel)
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

export interface ApiFootballTeamItem {
  team: {
    id: number;
    name: string;
    code: string | null;
    country: string | null;
    founded: number | null;
    national: boolean;
    logo: string | null;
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
  // Métadonnée optionnelle de liaison
  leagueContext?: {
    leagueId: number;
    season: number;
  };
}

export interface QuotaSnapshot {
  dailyLimit: number | null;
  dailyRemaining: number | null;
  minuteLimit: number | null;
  minuteRemaining: number | null;
  resetAt: string | null;
  resetSeconds: number | null;
  updatedAt: string;
}

export interface AccountStatusInfo {
  configured: boolean;
  provider: 'api-sports' | 'rapidapi' | 'free-open-catalog';
  account: {
    firstname: string | null;
    lastname: string | null;
    email: string | null;
  } | null;
  subscription: {
    plan: string;
    end: string | null;
    active: boolean;
  };
  requests: {
    current: number;
    limit_day: number;
  };
  quota: QuotaSnapshot;
  planSeasonWindow: { min: number; max: number } | null;
  sessionRequestsUsed: number;
}

export interface SyncProgressState {
  running: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  phase: 'idle' | 'seasons' | 'countries' | 'leagues' | 'teams' | 'completed' | 'paused_quota' | 'error';
  totalLeagues: number;
  leaguesProcessed: number;
  leaguesSynced: number;
  leaguesEmpty: number;
  leaguesFailed: number;
  teamsUpserted: number;
  requestsUsed: number;
  lastLeagueId: number | null;
  lastError: string | null;
}

export interface LeagueQueryParams {
  id?: number;
  name?: string;
  country?: string;
  code?: string;
  season?: number;
  team?: number;
  type?: 'league' | 'cup' | string;
  current?: boolean;
  search?: string;
  continent?: string;
  women?: boolean;
  refresh?: boolean;
}

export interface TeamQueryParams {
  league?: number;
  season?: number;
  id?: number;
  name?: string;
  country?: string;
  code?: string;
  search?: string;
  national?: boolean;
  refresh?: boolean;
}

export interface ProgressiveSyncOptions {
  maxRequests?: number;
  reserveDailyQuota?: number;
  forceLeagues?: boolean;
  countries?: string[];
  leagueIds?: number[];
  season?: number;
  includeHistoricalSeasons?: boolean;
}

export interface BackendServiceConfig {
  apiKey?: string;
  baseUrl?: string;
  db?: Database.Database;
  maxConcurrent?: number;
  minRequestSpacingMs?: number;
  retryBaseDelayMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

class ApiFootballRequestError extends Error {
  public readonly code:
    | 'NO_API_KEY'
    | 'AUTH_ERROR'
    | 'RATE_LIMIT'
    | 'DAILY_QUOTA'
    | 'PLAN_SEASON_RESTRICTED'
    | 'HTTP_ERROR'
    | 'API_ERROR'
    | 'NETWORK_ERROR';
  public readonly status?: number;
  public readonly retryAfterSec?: number;
  public readonly allowedSeasons?: { min: number; max: number };
  public readonly rawErrors?: any;

  constructor(
    code: ApiFootballRequestError['code'],
    message: string,
    extra?: {
      status?: number;
      retryAfterSec?: number;
      allowedSeasons?: { min: number; max: number };
      rawErrors?: any;
    }
  ) {
    super(message);
    this.name = 'ApiFootballRequestError';
    this.code = code;
    this.status = extra?.status;
    this.retryAfterSec = extra?.retryAfterSec;
    this.allowedSeasons = extra?.allowedSeasons;
    this.rawErrors = extra?.rawErrors;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function parseOptionalInt(value: string | null): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : null;
}

function extractApiErrors(errors: any): Record<string, string> {
  if (!errors) return {};
  if (Array.isArray(errors)) {
    const out: Record<string, string> = {};
    errors.forEach((item, idx) => {
      if (item) out[String(idx)] = typeof item === 'string' ? item : JSON.stringify(item);
    });
    return out;
  }
  if (typeof errors === 'object') {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(errors)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        out[k] = String(v);
      }
    }
    return out;
  }
  return { error: String(errors) };
}

function parsePlanSeasonRange(message: string): { min: number; max: number } | undefined {
  const m = message.match(/from\s+(\d{4})\s+to\s+(\d{4})/i);
  if (m) {
    const min = parseInt(m[1], 10);
    const max = parseInt(m[2], 10);
    if (min >= 1990 && max >= min && max <= 2100) {
      return { min, max };
    }
  }
  const years = (message.match(/\b(20\d{2})\b/g) || []).map((y) => parseInt(y, 10));
  if (years.length >= 2) {
    return { min: Math.min(...years), max: Math.max(...years) };
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Classe principale du moteur Backend API-Football V3
// ---------------------------------------------------------------------------

export class FootballBackendService {
  private readonly customDb?: Database.Database;
  private readonly customApiKey?: string;
  private readonly customBaseUrl?: string;
  private readonly maxConcurrent: number;
  private readonly minRequestSpacingMs: number;
  private readonly retryBaseDelayMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  // File d'attente et régulation
  private activeRequests = 0;
  private lastRequestCompletedAt = 0;
  private queue: Array<() => void> = [];
  private inFlightRequests = new Map<string, Promise<any>>();
  private shortCache = new Map<string, { expiresAt: number; data: any }>();

  // Suivi quotas & session
  private sessionRequestsUsed = 0;
  private quota: QuotaSnapshot = {
    dailyLimit: null,
    dailyRemaining: null,
    minuteLimit: null,
    minuteRemaining: null,
    resetAt: null,
    resetSeconds: null,
    updatedAt: new Date(0).toISOString(),
  };
  private planSeasonWindow: { min: number; max: number } | null = null;

  // État de synchronisation progressive
  private syncRunning = false;
  private syncAbortRequested = false;
  private syncProgress: SyncProgressState = {
    running: false,
    startedAt: null,
    finishedAt: null,
    phase: 'idle',
    totalLeagues: 0,
    leaguesProcessed: 0,
    leaguesSynced: 0,
    leaguesEmpty: 0,
    leaguesFailed: 0,
    teamsUpserted: 0,
    requestsUsed: 0,
    lastLeagueId: null,
    lastError: null,
  };

  constructor(config: BackendServiceConfig = {}) {
    this.customDb = config.db;
    this.customApiKey = config.apiKey;
    this.customBaseUrl = config.baseUrl;
    this.maxConcurrent = Math.max(1, config.maxConcurrent ?? 1);
    this.minRequestSpacingMs = Math.max(0, config.minRequestSpacingMs ?? 250);
    this.retryBaseDelayMs = Math.max(10, config.retryBaseDelayMs ?? 6000);
    this.maxRetries = Math.max(0, config.maxRetries ?? 3);
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private getDb(): Database.Database {
    return this.customDb ?? getSqliteDb();
  }

  private getApiKeyInternal(): string {
    const key = (this.customApiKey ?? process.env.API_FOOTBALL_KEY ?? '').trim();
    return key;
  }

  private getBaseUrl(): string {
    const raw = (this.customBaseUrl ?? process.env.API_FOOTBALL_BASE_URL ?? DEFAULT_BASE_URL).trim();
    return (raw || DEFAULT_BASE_URL).replace(/\/+$/, '');
  }

  public hasApiKey(): boolean {
    const key = this.getApiKeyInternal();
    return Boolean(key && !PLACEHOLDER_KEYS.has(key) && key.length >= 16);
  }

  public getSessionRequestsUsed(): number {
    return this.sessionRequestsUsed;
  }

  public getQuotaSnapshot(): QuotaSnapshot {
    if (this.quota.dailyLimit === null) {
      const stored = this.readSyncState<QuotaSnapshot>('quota_snapshot');
      if (stored) {
        this.quota = stored;
      }
    }
    return { ...this.quota };
  }

  public getSyncProgress(): SyncProgressState {
    return { ...this.syncProgress };
  }

  public stopSync(): void {
    this.syncAbortRequested = true;
  }

  // -------------------------------------------------------------------------
  // Persistance fb_sync_state
  // -------------------------------------------------------------------------

  private readSyncState<T>(key: string): T | null {
    try {
      const row = this.getDb()
        .prepare('SELECT value FROM fb_sync_state WHERE key = ? LIMIT 1')
        .get(key) as { value: string } | undefined;
      if (!row?.value) return null;
      return JSON.parse(row.value) as T;
    } catch {
      return null;
    }
  }

  private writeSyncState(key: string, value: any): void {
    try {
      this.getDb()
        .prepare(
          `INSERT INTO fb_sync_state (key, value, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
        )
        .run(key, JSON.stringify(value));
    } catch {
      // Ignore en cas de DB en lecture seule
    }
  }

  private getPlanSeasonWindow(): { min: number; max: number } | null {
    if (!this.planSeasonWindow) {
      this.planSeasonWindow = this.readSyncState<{ min: number; max: number }>('plan_season_window');
    }
    return this.planSeasonWindow;
  }

  private savePlanSeasonWindow(window: { min: number; max: number }): void {
    this.planSeasonWindow = window;
    this.writeSyncState('plan_season_window', window);
  }

  // -------------------------------------------------------------------------
  // File d'attente, Rate Limiter & Headers API-Sports
  // -------------------------------------------------------------------------

  private async acquireSlot(): Promise<void> {
    if (this.activeRequests >= this.maxConcurrent) {
      await new Promise<void>((resolve) => {
        this.queue.push(resolve);
      });
    }
    this.activeRequests++;

    // Calcul du délai adaptatif selon les headers API-Sports (sans jamais bloquer les tests rapides)
    let requiredSpacing = this.minRequestSpacingMs;
    if (this.quota.minuteLimit && this.quota.minuteLimit > 0 && this.minRequestSpacingMs > 0) {
      const safePerMinSpacing = Math.ceil(61000 / Math.max(1, this.quota.minuteLimit));
      requiredSpacing = Math.max(requiredSpacing, Math.min(safePerMinSpacing, 6500));
    }

    // Si la limite par minute est atteinte (minuteRemaining === 0), attendre jusqu'au reset
    if (this.quota.minuteRemaining === 0 && this.quota.resetSeconds && this.quota.resetSeconds > 0) {
      const waitMs = Math.min(this.quota.resetSeconds * 1000 + 500, this.retryBaseDelayMs * 11);
      if (waitMs > 0) {
        await sleep(waitMs);
      }
    } else if (requiredSpacing > 0 && this.lastRequestCompletedAt > 0) {
      const elapsed = Date.now() - this.lastRequestCompletedAt;
      if (elapsed < requiredSpacing) {
        await sleep(requiredSpacing - elapsed);
      }
    }
  }

  private releaseSlot(): void {
    this.lastRequestCompletedAt = Date.now();
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    const next = this.queue.shift();
    if (next) next();
  }

  private updateQuotaFromHeaders(headers: Headers): void {
    const dailyLimit = parseOptionalInt(headers.get('x-ratelimit-requests-limit'));
    const dailyRemaining = parseOptionalInt(headers.get('x-ratelimit-requests-remaining'));
    const minuteLimit = parseOptionalInt(headers.get('x-ratelimit-limit'));
    const minuteRemaining = parseOptionalInt(headers.get('x-ratelimit-remaining'));
    const resetRaw = headers.get('x-ratelimit-reset') || headers.get('retry-after');
    const resetNum = parseOptionalInt(resetRaw);

    let resetSeconds: number | null = null;
    let resetAt: string | null = null;
    if (resetNum !== null) {
      if (resetNum > 1_000_000_000) {
        // Epoch unix en secondes
        resetAt = new Date(resetNum * 1000).toISOString();
        resetSeconds = Math.max(0, Math.ceil(resetNum - Date.now() / 1000));
      } else {
        resetSeconds = Math.max(0, resetNum);
        resetAt = new Date(Date.now() + resetSeconds * 1000).toISOString();
      }
    }

    if (
      dailyLimit !== null ||
      dailyRemaining !== null ||
      minuteLimit !== null ||
      minuteRemaining !== null ||
      resetRaw !== null
    ) {
      this.quota = {
        dailyLimit: dailyLimit ?? this.quota.dailyLimit,
        dailyRemaining: dailyRemaining ?? this.quota.dailyRemaining,
        minuteLimit: minuteLimit ?? this.quota.minuteLimit,
        minuteRemaining: minuteRemaining ?? this.quota.minuteRemaining,
        resetAt: resetAt ?? this.quota.resetAt,
        resetSeconds,
        updatedAt: new Date().toISOString(),
      };
      this.writeSyncState('quota_snapshot', this.quota);
    }
  }

  private buildRequestHeaders(): Record<string, string> {
    const key = this.getApiKeyInternal();
    const baseUrl = this.getBaseUrl();
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (baseUrl.includes('rapidapi.com')) {
      const host = baseUrl.replace(/^https?:\/\//i, '').split('/')[0];
      headers['x-rapidapi-key'] = key;
      headers['x-rapidapi-host'] = host;
    } else {
      headers['x-apisports-key'] = key;
    }
    return headers;
  }

  /**
   * Exécute un appel HTTP vers API-Football V3 avec :
   * - déduplication en vol
   * - file d'attente respectant les quotas
   * - retry sur HTTP 429 et errors.rateLimit
   * - détection précise des erreurs API-Football V3 (errors.plan, errors.requests, errors.token, etc.)
   */
  private async requestSingle<T>(
    endpoint: string,
    params: Record<string, string | number | boolean | undefined> = {},
    options: { countsAgainstQuota?: boolean } = {}
  ): Promise<ApiFootballEnvelope<T>> {
    if (!this.hasApiKey()) {
      throw new ApiFootballRequestError(
        'NO_API_KEY',
        "Clé API_FOOTBALL_KEY absente ou invalide sur le serveur (configurez API_FOOTBALL_KEY dans .env ou les variables d'environnement)."
      );
    }

    const query = new URLSearchParams();
    Object.entries(params)
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          query.append(k, String(v));
        }
      });

    const cleanEndpoint = endpoint.replace(/^\/+/, '');
    const qs = query.toString();
    const url = `${this.getBaseUrl()}/${cleanEndpoint}${qs ? `?${qs}` : ''}`;
    const inflightKey = `${cleanEndpoint}?${qs}`;

    const existing = this.inFlightRequests.get(inflightKey);
    if (existing) {
      return existing;
    }

    const execPromise = (async (): Promise<ApiFootballEnvelope<T>> => {
      let attempt = 0;

      while (true) {
        await this.acquireSlot();
        try {
          const response = await this.fetchImpl(url, {
            method: 'GET',
            headers: this.buildRequestHeaders(),
          });

          this.updateQuotaFromHeaders(response.headers);
          if (options.countsAgainstQuota !== false && cleanEndpoint !== 'status') {
            this.sessionRequestsUsed++;
          }

          if (response.status === 429) {
            const retryAfter = parseOptionalInt(
              response.headers.get('retry-after') || response.headers.get('x-ratelimit-reset')
            );
            if (attempt < this.maxRetries) {
              attempt++;
              const backoffMs =
                retryAfter && retryAfter > 0 && retryAfter < 120
                  ? retryAfter * 1000
                  : this.retryBaseDelayMs * Math.pow(2, attempt - 1);
              this.releaseSlot();
              await sleep(backoffMs);
              continue;
            }
            throw new ApiFootballRequestError(
              'RATE_LIMIT',
              'Limite de requêtes par minute atteinte (HTTP 429).',
              { status: 429, retryAfterSec: retryAfter ?? undefined }
            );
          }

          if (response.status === 401 || response.status === 403) {
            throw new ApiFootballRequestError(
              'AUTH_ERROR',
              `Authentification API-Football refusée (HTTP ${response.status}). Vérifiez API_FOOTBALL_KEY.`,
              { status: response.status }
            );
          }

          if (!response.ok) {
            if (response.status >= 500 && attempt < this.maxRetries) {
              attempt++;
              this.releaseSlot();
              await sleep(this.retryBaseDelayMs * attempt);
              continue;
            }
            throw new ApiFootballRequestError(
              'HTTP_ERROR',
              `Erreur HTTP API-Football (${response.status} ${response.statusText})`,
              { status: response.status }
            );
          }

          const json = (await response.json()) as ApiFootballEnvelope<T>;
          const errMap = extractApiErrors(json.errors);
          const errKeys = Object.keys(errMap);

          if (errKeys.length > 0) {
            const combinedMsg = Object.entries(errMap)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' | ');
            const lowerMsg = combinedMsg.toLowerCase();

            // 1. Limite par minute renvoyée en HTTP 200 par API-Football
            if (errMap.rateLimit || lowerMsg.includes('too many requests') || lowerMsg.includes('per minute')) {
              if (attempt < this.maxRetries) {
                attempt++;
                const waitMs =
                  this.quota.resetSeconds && this.quota.resetSeconds > 0 && this.quota.resetSeconds <= 70
                    ? this.quota.resetSeconds * 1000 + 500
                    : this.retryBaseDelayMs * Math.pow(2, attempt - 1);
                this.releaseSlot();
                await sleep(waitMs);
                continue;
              }
              throw new ApiFootballRequestError('RATE_LIMIT', combinedMsg, { rawErrors: errMap });
            }

            // 2. Quota journalier épuisé
            if (errMap.requests || lowerMsg.includes('request limit for the day') || lowerMsg.includes('daily limit')) {
              this.quota = {
                ...this.quota,
                dailyRemaining: 0,
                updatedAt: new Date().toISOString(),
              };
              this.writeSyncState('quota_snapshot', this.quota);
              throw new ApiFootballRequestError('DAILY_QUOTA', combinedMsg, { rawErrors: errMap });
            }

            // 3. Restriction de saison du plan (ex: Free plan 2022-2024)
            if (errMap.plan || lowerMsg.includes('free plans do not have access') || lowerMsg.includes('do not have access to this season')) {
              const allowed = parsePlanSeasonRange(combinedMsg);
              if (allowed) {
                this.savePlanSeasonWindow(allowed);
              }
              throw new ApiFootballRequestError('PLAN_SEASON_RESTRICTED', combinedMsg, {
                allowedSeasons: allowed,
                rawErrors: errMap,
              });
            }

            // 4. Token invalide / compte suspendu
            if (errMap.token || errMap.access || lowerMsg.includes('application key') || lowerMsg.includes('suspended')) {
              throw new ApiFootballRequestError('AUTH_ERROR', combinedMsg, { rawErrors: errMap });
            }

            throw new ApiFootballRequestError('API_ERROR', combinedMsg, { rawErrors: errMap });
          }

          return json;
        } catch (err: any) {
          if (err instanceof ApiFootballRequestError) {
            throw err;
          }
          // Erreur réseau transitoire
          if (attempt < this.maxRetries) {
            attempt++;
            this.releaseSlot();
            await sleep(Math.min(this.retryBaseDelayMs, 2000) * attempt);
            continue;
          }
          throw new ApiFootballRequestError(
            'NETWORK_ERROR',
            `Erreur réseau vers API-Football : ${err?.message || String(err)}`
          );
        } finally {
          // Ne libérer que si la tentative n'a pas déjà libéré avant un continue
          if (this.activeRequests > 0) {
            this.releaseSlot();
          }
        }
      }
    })();

    this.inFlightRequests.set(inflightKey, execPromise);
    try {
      return await execPromise;
    } finally {
      this.inFlightRequests.delete(inflightKey);
    }
  }

  /**
   * Récupère TOUTES les pages d'un endpoint paginé API-Football V3 (page=1..paging.total)
   */
  public async requestAllPages<T>(
    endpoint: string,
    params: Record<string, string | number | boolean | undefined> = {},
    maxPagesSafety: number = 100
  ): Promise<{
    items: T[];
    pagesFetched: number;
    totalPages: number;
    resultsReported: number;
  }> {
    const first = await this.requestSingle<T[]>(endpoint, params);
    const items: T[] = Array.isArray(first.response) ? [...first.response] : [];
    const totalPages = Math.max(1, Number(first.paging?.total) || 1);
    const current = Math.max(1, Number(first.paging?.current) || 1);
    let pagesFetched = 1;
    let resultsReported = Number(first.results) || items.length;

    if (totalPages > current) {
      const targetMax = Math.min(totalPages, maxPagesSafety);
      for (let page = current + 1; page <= targetMax; page++) {
        const nextPage = await this.requestSingle<T[]>(endpoint, {
          ...params,
          page,
        });
        if (Array.isArray(nextPage.response)) {
          items.push(...nextPage.response);
          resultsReported += Number(nextPage.results) || nextPage.response.length;
        }
        pagesFetched++;
      }
    }

    return {
      items,
      pagesFetched,
      totalPages,
      resultsReported,
    };
  }

  // -------------------------------------------------------------------------
  // 1. Endpoint GET /status (ne consomme pas le quota journalier)
  // -------------------------------------------------------------------------

  public async getAccountStatus(forceRefresh: boolean = false): Promise<AccountStatusInfo> {
    const cacheKey = 'status';
    if (!forceRefresh) {
      const cached = this.shortCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          ...cached.data,
          quota: this.getQuotaSnapshot(),
          planSeasonWindow: this.getPlanSeasonWindow(),
          sessionRequestsUsed: this.sessionRequestsUsed,
        };
      }
    }

    const baseUrl = this.getBaseUrl();
    const provider = baseUrl.includes('rapidapi.com') ? 'rapidapi' : 'api-sports';

    if (!this.hasApiKey()) {
      return {
        configured: true,
        provider: 'free-open-catalog',
        account: null,
        subscription: {
          plan: 'Gratuit Ouvert (ESPN + TheSportsDB + Catalogue local)',
          end: null,
          active: true,
        },
        requests: { current: this.sessionRequestsUsed, limit_day: 99999 },
        quota: this.getQuotaSnapshot(),
        planSeasonWindow: null,
        sessionRequestsUsed: this.sessionRequestsUsed,
      };
    }

    const env = await this.requestSingle<any>('status', {}, { countsAgainstQuota: false });
    // API-Football V3 renvoie response comme OBJET { account, subscription, requests } (ou tableau dans certains wrappers)
    const raw = Array.isArray(env.response) ? env.response[0] || {} : env.response || {};
    const requestsCurrent = Number(raw?.requests?.current) || 0;
    const requestsLimit = Number(raw?.requests?.limit_day) || this.quota.dailyLimit || 100;

    // Synchroniser les compteurs de quota avec /status
    if (requestsLimit > 0) {
      this.quota = {
        ...this.quota,
        dailyLimit: requestsLimit,
        dailyRemaining: Math.max(0, requestsLimit - requestsCurrent),
        updatedAt: new Date().toISOString(),
      };
      this.writeSyncState('quota_snapshot', this.quota);
    }

    const status: AccountStatusInfo = {
      configured: true,
      provider,
      account: raw?.account
        ? {
            firstname: raw.account.firstname ?? null,
            lastname: raw.account.lastname ?? null,
            email: raw.account.email ?? null,
          }
        : null,
      subscription: {
        plan: raw?.subscription?.plan || 'Unknown',
        end: raw?.subscription?.end ?? null,
        active: Boolean(raw?.subscription?.active),
      },
      requests: {
        current: requestsCurrent,
        limit_day: requestsLimit,
      },
      quota: this.getQuotaSnapshot(),
      planSeasonWindow: this.getPlanSeasonWindow(),
      sessionRequestsUsed: this.sessionRequestsUsed,
    };

    this.writeSyncState('account_status', status);
    this.shortCache.set(cacheKey, { expiresAt: Date.now() + 60 * 1000, data: status });
    return status;
  }

  // -------------------------------------------------------------------------
  // 2. Endpoint GET /leagues/seasons
  // -------------------------------------------------------------------------

  public async getAvailableSeasons(forceRefresh: boolean = false): Promise<number[]> {
    const db = this.getDb();
    const syncMeta = this.readSyncState<{ syncedAt: string }>('seasons_sync');
    const cachedRows = db.prepare('SELECT year FROM fb_seasons ORDER BY year DESC').all() as Array<{ year: number }>;

    const isFresh =
      !forceRefresh &&
      cachedRows.length > 0 &&
      syncMeta?.syncedAt &&
      Date.now() - Date.parse(syncMeta.syncedAt) < SEASONS_TTL_MS;

    if (isFresh) {
      return cachedRows.map((r) => r.year);
    }

    if (!this.hasApiKey()) {
      if (cachedRows.length === 0) {
        const yr = new Date().getUTCFullYear();
        const defaultYears = [yr, yr - 1, yr - 2, yr - 3];
        const insert = db.prepare(
          `INSERT INTO fb_seasons (year, updated_at) VALUES (?, datetime('now'))
           ON CONFLICT(year) DO UPDATE SET updated_at = datetime('now')`
        );
        const tx = db.transaction((list: number[]) => {
          for (const y of list) insert.run(y);
        });
        tx(defaultYears);
        return defaultYears;
      }
      return cachedRows.map((r) => r.year);
    }

    const env = await this.requestSingle<number[]>('leagues/seasons');
    const years = (Array.isArray(env.response) ? env.response : [])
      .map((y) => Number(y))
      .filter((y) => Number.isInteger(y) && y >= 1900 && y <= 2100)
      .sort((a, b) => b - a);

    if (years.length > 0) {
      const insert = db.prepare(
        `INSERT INTO fb_seasons (year, updated_at) VALUES (?, datetime('now'))
         ON CONFLICT(year) DO UPDATE SET updated_at = datetime('now')`
      );
      const tx = db.transaction((list: number[]) => {
        for (const y of list) insert.run(y);
      });
      tx(years);
      this.writeSyncState('seasons_sync', { syncedAt: new Date().toISOString(), count: years.length });
    }

    return years;
  }

  // -------------------------------------------------------------------------
  // 3. Endpoint GET /countries
  // -------------------------------------------------------------------------

  public async getCountries(forceRefresh: boolean = false): Promise<
    Array<{
      name: string;
      code: string | null;
      flag: string | null;
      nameFr: string;
      continent: FootballContinent;
      leagueCount: number;
    }>
  > {
    const db = this.getDb();
    const syncMeta = this.readSyncState<{ syncedAt: string }>('countries_sync');
    const countRow = db.prepare('SELECT COUNT(*) as c FROM fb_countries').get() as { c: number };

    const isFresh =
      !forceRefresh &&
      countRow.c > 0 &&
      syncMeta?.syncedAt &&
      Date.now() - Date.parse(syncMeta.syncedAt) < COUNTRIES_TTL_MS;

    if (!isFresh && this.hasApiKey()) {
      try {
        const env = await this.requestSingle<ApiFootballCountry[]>('countries');
        const list = Array.isArray(env.response) ? env.response : [];
        if (list.length > 0) {
          const upsert = db.prepare(
            `INSERT INTO fb_countries (name, code, flag, name_fr, continent, updated_at)
             VALUES (@name, @code, @flag, @name_fr, @continent, datetime('now'))
             ON CONFLICT(name) DO UPDATE SET
               code = COALESCE(excluded.code, fb_countries.code),
               flag = COALESCE(excluded.flag, fb_countries.flag),
               name_fr = excluded.name_fr,
               continent = excluded.continent,
               updated_at = datetime('now')`
          );
          const tx = db.transaction((rows: ApiFootballCountry[]) => {
            for (const c of rows) {
              if (!c?.name) continue;
              upsert.run({
                name: c.name,
                code: c.code || null,
                flag: c.flag || null,
                name_fr: getFrenchCountryName(c.name),
                continent: resolveCompetitionContinent(c.name, ''),
              });
            }
          });
          tx(list);
          this.writeSyncState('countries_sync', { syncedAt: new Date().toISOString(), count: list.length });
        }
      } catch (err) {
        if (countRow.c === 0) throw err;
      }
    }

    const rows = db
      .prepare(
        `SELECT
           c.name,
           c.code,
           c.flag,
           c.name_fr,
           c.continent,
           COUNT(l.id) AS league_count
         FROM fb_countries c
         LEFT JOIN fb_leagues l ON l.country_name = c.name
         GROUP BY c.name`
      )
      .all() as any[];

    return rows
      .map((r) => ({
        name: r.name,
        code: r.code || null,
        flag: r.flag || null,
        nameFr: r.name_fr || getFrenchCountryName(r.name),
        continent: (r.continent || resolveCompetitionContinent(r.name, '')) as FootballContinent,
        leagueCount: Number(r.league_count) || 0,
      }))
      .sort((a, b) => compareCountryDisplayOrder(a.name, b.name));
  }

  // -------------------------------------------------------------------------
  // 4. Endpoint GET /leagues (Catalogue complet + filtres officiels)
  // -------------------------------------------------------------------------

  private upsertLeagueItems(items: ApiFootballLeagueItem[]): number {
    if (!items.length) return 0;
    const db = this.getDb();

    const upsertCountry = db.prepare(
      `INSERT INTO fb_countries (name, code, flag, name_fr, continent, updated_at)
       VALUES (@name, @code, @flag, @name_fr, @continent, datetime('now'))
       ON CONFLICT(name) DO UPDATE SET
         code = COALESCE(excluded.code, fb_countries.code),
         flag = COALESCE(excluded.flag, fb_countries.flag),
         name_fr = COALESCE(excluded.name_fr, fb_countries.name_fr),
         continent = COALESCE(excluded.continent, fb_countries.continent),
         updated_at = datetime('now')`
    );

    const upsertLeague = db.prepare(
      `INSERT INTO fb_leagues (
         id, name, type, logo,
         country_name, country_code, country_flag, country_name_fr,
         continent, is_women, is_international, division_tier,
         current_season, latest_season, seasons_json, updated_at
       ) VALUES (
         @id, @name, @type, @logo,
         @country_name, @country_code, @country_flag, @country_name_fr,
         @continent, @is_women, @is_international, @division_tier,
         @current_season, @latest_season, @seasons_json, datetime('now')
       )
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         type = excluded.type,
         logo = COALESCE(excluded.logo, fb_leagues.logo),
         country_name = excluded.country_name,
         country_code = COALESCE(excluded.country_code, fb_leagues.country_code),
         country_flag = COALESCE(excluded.country_flag, fb_leagues.country_flag),
         country_name_fr = excluded.country_name_fr,
         continent = excluded.continent,
         is_women = excluded.is_women,
         is_international = excluded.is_international,
         division_tier = excluded.division_tier,
         current_season = COALESCE(excluded.current_season, fb_leagues.current_season),
         latest_season = COALESCE(excluded.latest_season, fb_leagues.latest_season),
         seasons_json = CASE
           WHEN json_array_length(excluded.seasons_json) >= json_array_length(COALESCE(fb_leagues.seasons_json, '[]'))
           THEN excluded.seasons_json
           ELSE fb_leagues.seasons_json
         END,
         updated_at = datetime('now')`
    );

    const upsertSeason = db.prepare(
      `INSERT INTO fb_league_seasons (
         league_id, season, start_date, end_date, is_current, coverage_json
       ) VALUES (
         @league_id, @season, @start_date, @end_date, @is_current, @coverage_json
       )
       ON CONFLICT(league_id, season) DO UPDATE SET
         start_date = COALESCE(excluded.start_date, fb_league_seasons.start_date),
         end_date = COALESCE(excluded.end_date, fb_league_seasons.end_date),
         is_current = excluded.is_current,
         coverage_json = COALESCE(excluded.coverage_json, fb_league_seasons.coverage_json)`
    );

    const upsertGlobalSeason = db.prepare(
      `INSERT OR IGNORE INTO fb_seasons (year, updated_at) VALUES (?, datetime('now'))`
    );

    let count = 0;
    const tx = db.transaction((list: ApiFootballLeagueItem[]) => {
      for (const item of list) {
        if (!item?.league?.id || !item?.league?.name) continue;
        const countryName = item.country?.name || 'World';
        const countryCode = item.country?.code || null;
        const countryFlag = item.country?.flag || null;
        const countryNameFr = getFrenchCountryName(countryName);
        const continent = resolveCompetitionContinent(countryName, item.league.name);
        const isWomen = isWomenCompetition(item.league.name) ? 1 : 0;
        const isInternational =
          countryName.toLowerCase() === 'world' || countryName.toLowerCase() === 'international' ? 1 : 0;
        const divisionTier = inferDivisionTier(item.league.name, item.league.type || 'League', item.league.id);

        const seasons = Array.isArray(item.seasons) ? item.seasons : [];
        const currentSeasonObj = seasons.find((s) => s.current);
        const sortedYears = seasons
          .map((s) => Number(s.year))
          .filter((y) => Number.isInteger(y))
          .sort((a, b) => b - a);

        const currentSeason = currentSeasonObj ? Number(currentSeasonObj.year) : sortedYears[0] ?? null;
        const latestSeason = sortedYears[0] ?? currentSeason;

        upsertCountry.run({
          name: countryName,
          code: countryCode,
          flag: countryFlag,
          name_fr: countryNameFr,
          continent: resolveCompetitionContinent(countryName, ''),
        });

        upsertLeague.run({
          id: Number(item.league.id),
          name: item.league.name,
          type: item.league.type || 'League',
          logo: item.league.logo || null,
          country_name: countryName,
          country_code: countryCode,
          country_flag: countryFlag,
          country_name_fr: countryNameFr,
          continent,
          is_women: isWomen,
          is_international: isInternational,
          division_tier: divisionTier,
          current_season: currentSeason,
          latest_season: latestSeason,
          seasons_json: JSON.stringify(seasons),
        });

        for (const s of seasons) {
          const yr = Number(s.year);
          if (!Number.isInteger(yr)) continue;
          upsertGlobalSeason.run(yr);
          upsertSeason.run({
            league_id: Number(item.league.id),
            season: yr,
            start_date: s.start || null,
            end_date: s.end || null,
            is_current: s.current ? 1 : 0,
            coverage_json: s.coverage ? JSON.stringify(s.coverage) : null,
          });
        }
        count++;
      }
    });

    tx(items);
    return count;
  }

  /**
   * Synchronise l'intégralité du catalogue GET /leagues (sans aucune liste prédéfinie).
   * 1 seule requête API récupère tous les championnats, coupes, divisions inférieures,
   * compétitions internationales, continentales et féminines du catalogue API-Football.
   */
  public async syncAllLeagues(forceRefresh: boolean = false): Promise<{
    synced: boolean;
    totalLeagues: number;
    pagesFetched: number;
  }> {
    const db = this.getDb();
    const existingCount = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;
    const syncMeta = this.readSyncState<{ syncedAt: string }>('leagues_full_sync');

    const isFresh =
      !forceRefresh &&
      existingCount > 0 &&
      syncMeta?.syncedAt &&
      Date.now() - Date.parse(syncMeta.syncedAt) < LEAGUES_TTL_MS;

    if (isFresh) {
      return { synced: false, totalLeagues: existingCount, pagesFetched: 0 };
    }

    if (!this.hasApiKey()) {
      const openRes = await this.syncOpenFreeLeagues(forceRefresh);
      return {
        synced: openRes.synced,
        totalLeagues: openRes.totalLeagues,
        pagesFetched: openRes.requestsUsed,
      };
    }

    const { items, pagesFetched } = await this.requestAllPages<ApiFootballLeagueItem>('leagues', {});
    const upserted = this.upsertLeagueItems(items);
    const totalNow = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;

    this.writeSyncState('leagues_full_sync', {
      syncedAt: new Date().toISOString(),
      fetched: items.length,
      upserted,
      totalLeagues: totalNow,
      pagesFetched,
    });

    return { synced: true, totalLeagues: totalNow, pagesFetched };
  }

  private mapLeagueRow(row: any): ApiFootballLeagueItem {
    let seasons: ApiFootballLeagueSeason[] = [];
    try {
      seasons = row.seasons_json ? JSON.parse(row.seasons_json) : [];
    } catch {
      seasons = [];
    }

    return {
      league: {
        id: Number(row.id),
        name: row.name,
        type: row.type || 'League',
        logo: row.logo || null,
      },
      country: {
        name: row.country_name || 'World',
        code: row.country_code || null,
        flag: row.country_flag || null,
      },
      seasons,
      meta: {
        continent: (row.continent || 'International') as FootballContinent,
        countryNameFr: row.country_name_fr || getFrenchCountryName(row.country_name),
        isWomen: Boolean(row.is_women),
        isInternational: Boolean(row.is_international),
        divisionTier: Number(row.division_tier ?? 50),
        currentSeason: row.current_season !== null ? Number(row.current_season) : null,
        latestSeason: row.latest_season !== null ? Number(row.latest_season) : null,
        teamsCount: Number(row.teams_count) || 0,
        teamsSyncedSeason: row.teams_synced_season !== null ? Number(row.teams_synced_season) : null,
        teamsSyncedAt: row.teams_synced_at || null,
      },
    };
  }

  /**
   * Interroge le catalogue complet des championnats avec tous les paramètres API-Football V3
   * (id, name, country, code, season, team, type, current, search) + continent/women.
   */
  public async getLeagues(params: LeagueQueryParams = {}): Promise<ApiFootballLeagueItem[]> {
    const db = this.getDb();

    // Si filtre par team, vérifier si on a déjà des liaisons ou interroger GET /leagues?team=...
    if (params.team && this.hasApiKey() && params.refresh) {
      const { items } = await this.requestAllPages<ApiFootballLeagueItem>('leagues', {
        team: params.team,
        season: params.season,
      });
      this.upsertLeagueItems(items);
    }

    // S'assurer que le catalogue complet est chargé si la base est vide ou obsolète
    const totalCached = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;
    if (params.refresh || totalCached === 0) {
      if (this.hasApiKey()) {
        // Si un filtre très ciblé (id seul) est demandé et la base est déjà peuplée, requête ciblée ; sinon synchro complète (1 seule req!)
        if (params.id && totalCached > 0) {
          const { items } = await this.requestAllPages<ApiFootballLeagueItem>('leagues', {
            id: params.id,
            season: params.season,
            current: params.current !== undefined ? String(params.current) : undefined,
          });
          this.upsertLeagueItems(items);
        } else {
          await this.syncAllLeagues(Boolean(params.refresh));
        }
      } else {
        await this.syncOpenFreeLeagues(Boolean(params.refresh));
      }
    } else if (this.hasApiKey()) {
      // Vérifie la fraîcheur sans bloquer inutilement si déjà frais
      const syncMeta = this.readSyncState<{ syncedAt: string }>('leagues_full_sync');
      const isStale = !syncMeta?.syncedAt || Date.now() - Date.parse(syncMeta.syncedAt) >= LEAGUES_TTL_MS;
      if (isStale) {
        try {
          await this.syncAllLeagues(false);
        } catch {
          // Conserver les données en cache SQLite en cas d'indisponibilité réseau/quota
        }
      }
    }

    // Si requête par équipe spécifique présente en base
    let rows: any[];
    if (params.team) {
      rows = db
        .prepare(
          `SELECT DISTINCT l.*
           FROM fb_leagues l
           INNER JOIN fb_league_teams lt ON lt.league_id = l.id
           WHERE lt.team_id = ?
           ORDER BY l.division_tier ASC, l.name ASC`
        )
        .all(Number(params.team)) as any[];

      if (rows.length === 0 && this.hasApiKey()) {
        const { items } = await this.requestAllPages<ApiFootballLeagueItem>('leagues', {
          team: params.team,
          season: params.season,
        });
        this.upsertLeagueItems(items);
        return items;
      }
    } else {
      rows = db
        .prepare('SELECT * FROM fb_leagues ORDER BY division_tier ASC, country_name ASC, name ASC')
        .all() as any[];
    }

    let leagues = rows.map((r) => this.mapLeagueRow(r));

    // Filtrage précis multi-critères (sans jamais mutiler le catalogue stocké)
    if (params.id !== undefined) {
      leagues = leagues.filter((l) => l.league.id === Number(params.id));
    }
    if (params.name) {
      const nameNorm = normalizeGeoKey(params.name);
      leagues = leagues.filter((l) => normalizeGeoKey(l.league.name) === nameNorm);
    }
    if (params.country) {
      const cNorm = normalizeGeoKey(params.country);
      leagues = leagues.filter(
        (l) =>
          normalizeGeoKey(l.country.name) === cNorm ||
          normalizeGeoKey(l.meta?.countryNameFr) === cNorm
      );
    }
    if (params.code) {
      const codeUp = String(params.code).trim().toUpperCase();
      leagues = leagues.filter((l) => (l.country.code || '').toUpperCase() === codeUp);
    }
    if (params.type) {
      const tLow = String(params.type).trim().toLowerCase();
      leagues = leagues.filter((l) => (l.league.type || '').toLowerCase() === tLow);
    }
    if (params.continent) {
      const contNorm = normalizeGeoKey(params.continent);
      leagues = leagues.filter((l) => {
        const lCont = normalizeGeoKey(l.meta?.continent);
        if (contNorm === 'amerique' || contNorm === 'america' || contNorm === 'americas') {
          return lCont.includes('amerique');
        }
        return lCont === contNorm;
      });
    }
    if (params.women !== undefined) {
      leagues = leagues.filter((l) => Boolean(l.meta?.isWomen) === params.women);
    }
    if (params.season !== undefined) {
      const targetYear = Number(params.season);
      leagues = leagues.filter((l) => l.seasons.some((s) => Number(s.year) === targetYear));
    }
    if (params.current !== undefined) {
      leagues = leagues.filter((l) => {
        const hasCurrent = l.seasons.some((s) => Boolean(s.current));
        return params.current ? hasCurrent : !hasCurrent;
      });
    }
    if (params.search && params.search.trim().length > 0) {
      const q = normalizeGeoKey(params.search);
      leagues = leagues.filter(
        (l) =>
          normalizeGeoKey(l.league.name).includes(q) ||
          normalizeGeoKey(l.country.name).includes(q) ||
          normalizeGeoKey(l.meta?.countryNameFr).includes(q) ||
          normalizeGeoKey(l.meta?.continent).includes(q)
      );
    }

    return leagues;
  }

  /**
   * Retourne les championnats organisés par Pays (Angleterre, Espagne, France, Cameroun, ...)
   * avec tri professionnel des divisions (D1 -> D2 -> D3 -> D4 -> Coupes -> Féminin -> Autres).
   */
  public async getLeaguesGroupedByCountry(params: LeagueQueryParams = {}): Promise<
    Array<{
      country: string;
      countryFr: string;
      code: string | null;
      flag: string | null;
      continent: FootballContinent;
      leagueCount: number;
      leagues: ApiFootballLeagueItem[];
    }>
  > {
    const leagues = await this.getLeagues(params);
    const groups = new Map<
      string,
      {
        country: string;
        countryFr: string;
        code: string | null;
        flag: string | null;
        continent: FootballContinent;
        leagues: ApiFootballLeagueItem[];
      }
    >();

    for (const item of leagues) {
      const cName = item.country.name || 'World';
      let group = groups.get(cName);
      if (!group) {
        group = {
          country: cName,
          countryFr: item.meta?.countryNameFr || getFrenchCountryName(cName),
          code: item.country.code || null,
          flag: item.country.flag || null,
          continent: resolveCompetitionContinent(cName, ''),
          leagues: [],
        };
        groups.set(cName, group);
      }
      if (!group.flag && item.country.flag) group.flag = item.country.flag;
      if (!group.code && item.country.code) group.code = item.country.code;
      group.leagues.push(item);
    }

    const result = Array.from(groups.values()).map((g) => {
      g.leagues.sort((a, b) => {
        const tierDiff = (a.meta?.divisionTier ?? 50) - (b.meta?.divisionTier ?? 50);
        if (tierDiff !== 0) return tierDiff;
        return a.league.name.localeCompare(b.league.name, 'fr');
      });
      return {
        ...g,
        leagueCount: g.leagues.length,
      };
    });

    result.sort((a, b) => compareCountryDisplayOrder(a.country, b.country));
    return result;
  }

  // -------------------------------------------------------------------------
  // 5. Endpoint GET /teams (Pagination complète, déduplication, multi-saisons)
  // -------------------------------------------------------------------------

  private upsertTeamsForLeagueSeason(
    leagueId: number,
    season: number,
    items: ApiFootballTeamItem[],
    syncCode: number = 1,
    lastError: string | null = null
  ): number {
    const db = this.getDb();

    const upsertTeam = db.prepare(
      `INSERT INTO fb_teams (
         id, name, code, country, founded, national, logo,
         venue_id, venue_name, venue_address, venue_city, venue_capacity, venue_surface, venue_image,
         updated_at
       ) VALUES (
         @id, @name, @code, @country, @founded, @national, @logo,
         @venue_id, @venue_name, @venue_address, @venue_city, @venue_capacity, @venue_surface, @venue_image,
         datetime('now')
       )
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         code = COALESCE(excluded.code, fb_teams.code),
         country = COALESCE(excluded.country, fb_teams.country),
         founded = COALESCE(excluded.founded, fb_teams.founded),
         national = excluded.national,
         logo = COALESCE(excluded.logo, fb_teams.logo),
         venue_id = COALESCE(excluded.venue_id, fb_teams.venue_id),
         venue_name = COALESCE(excluded.venue_name, fb_teams.venue_name),
         venue_address = COALESCE(excluded.venue_address, fb_teams.venue_address),
         venue_city = COALESCE(excluded.venue_city, fb_teams.venue_city),
         venue_capacity = COALESCE(excluded.venue_capacity, fb_teams.venue_capacity),
         venue_surface = COALESCE(excluded.venue_surface, fb_teams.venue_surface),
         venue_image = COALESCE(excluded.venue_image, fb_teams.venue_image),
         updated_at = datetime('now')`
    );

    const ensureLeagueSeason = db.prepare(
      `INSERT OR IGNORE INTO fb_league_seasons (league_id, season, is_current)
       VALUES (?, ?, 0)`
    );

    const upsertLink = db.prepare(
      `INSERT INTO fb_league_teams (league_id, season, team_id, synced_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(league_id, season, team_id) DO UPDATE SET synced_at = datetime('now')`
    );

    const updateSeasonStatus = db.prepare(
      `UPDATE fb_league_seasons
       SET teams_synced = ?, teams_count = ?, teams_synced_at = datetime('now'), last_error = ?
       WHERE league_id = ? AND season = ?`
    );

    const updateLeagueCount = db.prepare(
      `UPDATE fb_leagues
       SET teams_count = CASE
             WHEN ? > 0 OR teams_count = 0 THEN ?
             ELSE teams_count
           END,
           teams_synced_season = CASE
             WHEN ? > 0 OR teams_synced_season IS NULL THEN ?
             ELSE teams_synced_season
           END,
           teams_synced_at = datetime('now')
       WHERE id = ?`
    );

    // Déduplication par identifiant unique team.id (garantie 0 doublon même si une page renvoie un doublon)
    const uniqueById = new Map<number, ApiFootballTeamItem>();
    for (const item of items) {
      if (!item?.team?.id || !item?.team?.name) continue;
      uniqueById.set(Number(item.team.id), item);
    }

    const tx = db.transaction(() => {
      ensureLeagueSeason.run(leagueId, season);

      // Si on resynchronise cette saison avec des données valides, remplacer proprement les liaisons de CETTE saison uniquement
      // (sans jamais supprimer les équipes ni les liaisons des autres saisons/compétitions !)
      if (uniqueById.size > 0) {
        db.prepare('DELETE FROM fb_league_teams WHERE league_id = ? AND season = ?').run(leagueId, season);
      }

      for (const item of uniqueById.values()) {
        const t = item.team;
        const v = item.venue;
        upsertTeam.run({
          id: Number(t.id),
          name: t.name,
          code: t.code || null,
          country: t.country || null,
          founded: t.founded !== undefined && t.founded !== null ? Number(t.founded) : null,
          national: t.national ? 1 : 0,
          logo: t.logo || null,
          venue_id: v?.id ?? null,
          venue_name: v?.name ?? null,
          venue_address: v?.address ?? null,
          venue_city: v?.city ?? null,
          venue_capacity: v?.capacity ?? null,
          venue_surface: v?.surface ?? null,
          venue_image: v?.image ?? null,
        });
        upsertLink.run(leagueId, season, Number(t.id));
      }

      const effectiveSyncCode = uniqueById.size > 0 ? 1 : syncCode;
      updateSeasonStatus.run(effectiveSyncCode, uniqueById.size, lastError, leagueId, season);
      if (uniqueById.size > 0) {
        updateLeagueCount.run(uniqueById.size, uniqueById.size, uniqueById.size, season, leagueId);
      }
    });

    tx();
    return uniqueById.size;
  }

  private mapTeamRow(row: any, leagueContext?: { leagueId: number; season: number }): ApiFootballTeamItem {
    const item: ApiFootballTeamItem = {
      team: {
        id: Number(row.id),
        name: row.name,
        code: row.code || null,
        country: row.country || null,
        founded: row.founded !== null && row.founded !== undefined ? Number(row.founded) : null,
        national: Boolean(row.national),
        logo: row.logo || null,
      },
    };
    if (row.venue_id || row.venue_name) {
      item.venue = {
        id: row.venue_id !== null && row.venue_id !== undefined ? Number(row.venue_id) : null,
        name: row.venue_name || null,
        address: row.venue_address || null,
        city: row.venue_city || null,
        capacity: row.venue_capacity !== null && row.venue_capacity !== undefined ? Number(row.venue_capacity) : null,
        surface: row.venue_surface || null,
        image: row.venue_image || null,
      };
    }
    if (leagueContext) {
      item.leagueContext = leagueContext;
    }
    return item;
  }

  /**
   * Sélectionne les saisons candidates pour une ligue dans l'ordre optimal
   * (saison demandée -> saison courante -> saisons les plus récentes, en tenant compte de la fenêtre du plan API).
   */
  public getCandidateSeasonsForLeague(leagueId: number, requestedSeason?: number): number[] {
    const db = this.getDb();
    const rows = db
      .prepare(
        `SELECT season, is_current
         FROM fb_league_seasons
         WHERE league_id = ?
         ORDER BY is_current DESC, season DESC`
      )
      .all(leagueId) as Array<{ season: number; is_current: number }>;

    const planWindow = this.getPlanSeasonWindow();
    const ordered: number[] = [];

    if (requestedSeason && Number.isInteger(requestedSeason)) {
      ordered.push(requestedSeason);
    }

    const fromDb = rows.map((r) => Number(r.season));
    // Si on connaît la fenêtre de saisons autorisées par le plan (ex: Free 2022-2024), prioriser les saisons autorisées
    if (planWindow && !requestedSeason) {
      const permitted = fromDb.filter((y) => y >= planWindow.min && y <= planWindow.max);
      for (const y of permitted) {
        if (!ordered.includes(y)) ordered.push(y);
      }
    }

    for (const y of fromDb) {
      if (!ordered.includes(y)) ordered.push(y);
    }

    // Repli si la ligue n'avait pas encore ses saisons en SQLite
    if (ordered.length === 0) {
      const currentYear = new Date().getUTCFullYear();
      if (planWindow) {
        for (let y = planWindow.max; y >= planWindow.min; y--) ordered.push(y);
      } else {
        ordered.push(currentYear, currentYear - 1, currentYear - 2);
      }
    }

    return ordered;
  }

  /**
   * Récupère TOUTES les équipes d'un championnat pour sa saison (avec pagination complète,
   * cache SQLite, respect de la fenêtre du plan API et zéro doublon).
   */
  public async getTeamsForLeague(
    leagueId: number,
    options: {
      season?: number;
      refresh?: boolean;
      national?: boolean;
    } = {}
  ): Promise<{
    leagueId: number;
    season: number;
    availableSeasons: number[];
    teams: ApiFootballTeamItem[];
    fromCache: boolean;
    pagesFetched: number;
    planLimitation: string | null;
  }> {
    const db = this.getDb();
    const numericLeagueId = Number(leagueId);
    if (!Number.isInteger(numericLeagueId) || numericLeagueId <= 0) {
      throw new Error(`Identifiant de championnat API-Football invalide : ${leagueId}`);
    }

    // S'assurer que la ligue et ses saisons existent en base
    const leagueExists = db.prepare('SELECT id, current_season FROM fb_leagues WHERE id = ?').get(numericLeagueId) as
      | { id: number; current_season: number | null }
      | undefined;

    if (!leagueExists && this.hasApiKey()) {
      try {
        const { items } = await this.requestAllPages<ApiFootballLeagueItem>('leagues', { id: numericLeagueId });
        this.upsertLeagueItems(items);
      } catch {
        // Continuer avec les saisons par défaut si l'appel /leagues échoue
      }
    }

    const candidates = this.getCandidateSeasonsForLeague(numericLeagueId, options.season);
    const primarySeason = candidates[0];

    const readCachedSeason = (seasonYear: number): { fresh: boolean; synced: number; teams: ApiFootballTeamItem[] } => {
      const meta = db
        .prepare(
          `SELECT teams_synced, teams_synced_at, is_current
           FROM fb_league_seasons
           WHERE league_id = ? AND season = ?`
        )
        .get(numericLeagueId, seasonYear) as
        | { teams_synced: number; teams_synced_at: string | null; is_current: number }
        | undefined;

      const rows = db
        .prepare(
          `SELECT t.*
           FROM fb_teams t
           INNER JOIN fb_league_teams lt ON lt.team_id = t.id
           WHERE lt.league_id = ? AND lt.season = ?
           ORDER BY t.name ASC`
        )
        .all(numericLeagueId, seasonYear) as any[];

      let teams = rows.map((r) => this.mapTeamRow(r, { leagueId: numericLeagueId, season: seasonYear }));
      if (options.national !== undefined) {
        teams = teams.filter((t) => t.team.national === options.national);
      }

      const ttl = meta?.is_current ? CURRENT_SEASON_TEAMS_TTL_MS : HISTORICAL_SEASON_TEAMS_TTL_MS;
      const isFresh =
        Boolean(meta?.teams_synced_at) &&
        (meta!.teams_synced === 1 || meta!.teams_synced === 2) &&
        Date.now() - Date.parse(meta!.teams_synced_at!) < ttl;

      return { fresh: isFresh, synced: meta?.teams_synced ?? 0, teams };
    };

    // 1. Retour immédiat depuis le cache SQLite si frais et !refresh
    if (!options.refresh) {
      const cachedPrimary = readCachedSeason(primarySeason);
      if (cachedPrimary.fresh && (cachedPrimary.teams.length > 0 || cachedPrimary.synced === 2)) {
        return {
          leagueId: numericLeagueId,
          season: primarySeason,
          availableSeasons: candidates,
          teams: cachedPrimary.teams,
          fromCache: true,
          pagesFetched: 0,
          planLimitation: null,
        };
      }

      // Mode gratuit sans clé API-Football : récupérer directement depuis ESPN / TheSportsDB / cache SQLite
      if (!this.hasApiKey()) {
        for (const yr of candidates) {
          const c = readCachedSeason(yr);
          if (c.teams.length > 0 && !options.refresh) {
            return {
              leagueId: numericLeagueId,
              season: yr,
              availableSeasons: candidates,
              teams: c.teams,
              fromCache: true,
              pagesFetched: 0,
              planLimitation: null,
            };
          }
        }

        const openResult = await this.fetchAndPersistTeamsFromOpenSource(numericLeagueId, primarySeason);
        if (openResult) {
          const stored = readCachedSeason(openResult.season);
          return {
            leagueId: numericLeagueId,
            season: openResult.season,
            availableSeasons: candidates,
            teams: stored.teams,
            fromCache: false,
            pagesFetched: 1,
            planLimitation: null,
          };
        }

        return {
          leagueId: numericLeagueId,
          season: primarySeason,
          availableSeasons: candidates,
          teams: [],
          fromCache: true,
          pagesFetched: 0,
          planLimitation: null,
        };
      }
    }

    // 2. Appel API-Football V3 GET /teams?league=ID&season=SEASON avec pagination complète
    let planLimitation: string | null = null;
    const seasonsToTry = options.season ? [options.season] : candidates.slice(0, 3);

    for (const seasonYear of seasonsToTry) {
      // Vérifier si une saison de repli est déjà en cache frais
      if (!options.refresh && seasonYear !== primarySeason) {
        const cachedFallback = readCachedSeason(seasonYear);
        if (cachedFallback.fresh && cachedFallback.teams.length > 0) {
          return {
            leagueId: numericLeagueId,
            season: seasonYear,
            availableSeasons: candidates,
            teams: cachedFallback.teams,
            fromCache: true,
            pagesFetched: 0,
            planLimitation,
          };
        }
      }

      try {
        const { items, pagesFetched } = await this.requestAllPages<ApiFootballTeamItem>('teams', {
          league: numericLeagueId,
          season: seasonYear,
        });

        if (items.length > 0) {
          this.upsertTeamsForLeagueSeason(numericLeagueId, seasonYear, items, 1, null);
          const stored = readCachedSeason(seasonYear);
          return {
            leagueId: numericLeagueId,
            season: seasonYear,
            availableSeasons: candidates,
            teams: stored.teams,
            fromCache: false,
            pagesFetched,
            planLimitation,
          };
        }

        // Réponse légitimement vide côté API-Football pour cette saison -> marquer teams_synced = 2
        this.upsertTeamsForLeagueSeason(
          numericLeagueId,
          seasonYear,
          [],
          2,
          'Aucune équipe renvoyée par API-Football pour cette saison'
        );

        // Si une saison explicite a été demandée, ne pas basculer silencieusement sur une autre saison
        if (options.season) {
          return {
            leagueId: numericLeagueId,
            season: seasonYear,
            availableSeasons: candidates,
            teams: [],
            fromCache: false,
            pagesFetched,
            planLimitation,
          };
        }
      } catch (err: any) {
        if (err instanceof ApiFootballRequestError && err.code === 'PLAN_SEASON_RESTRICTED') {
          planLimitation = err.message;
          this.upsertTeamsForLeagueSeason(numericLeagueId, seasonYear, [], -1, err.message);
          // Si le plan limite les saisons (ex: Free 2022-2024), essayer la saison autorisée la plus récente
          if (err.allowedSeasons && !options.season) {
            const bestPermitted = candidates.find(
              (y) => y >= err.allowedSeasons!.min && y <= err.allowedSeasons!.max && y !== seasonYear
            );
            if (bestPermitted && !seasonsToTry.includes(bestPermitted)) {
              seasonsToTry.push(bestPermitted);
            }
          }
          continue;
        }

        // En cas de quota/réseau, conserver le cache SQLite existant sans erreur fatale si on a des données
        const fallback = readCachedSeason(seasonYear);
        if (fallback.teams.length > 0) {
          return {
            leagueId: numericLeagueId,
            season: seasonYear,
            availableSeasons: candidates,
            teams: fallback.teams,
            fromCache: true,
            pagesFetched: 0,
            planLimitation: err?.message || null,
          };
        }
        throw err;
      }
    }

    return {
      leagueId: numericLeagueId,
      season: primarySeason,
      availableSeasons: candidates,
      teams: [],
      fromCache: false,
      pagesFetched: 0,
      planLimitation,
    };
  }

  /**
   * Recherche ou requête d'équipes globale (par id, name, country, code, search, national).
   */
  public async getTeams(params: TeamQueryParams): Promise<{
    teams: ApiFootballTeamItem[];
    season?: number;
    availableSeasons?: number[];
    fromCache: boolean;
    pagesFetched: number;
    planLimitation?: string | null;
  }> {
    if (params.league !== undefined) {
      const res = await this.getTeamsForLeague(Number(params.league), {
        season: params.season,
        refresh: params.refresh,
        national: params.national,
      });
      let teams = res.teams;
      if (params.search && params.search.trim()) {
        const q = normalizeGeoKey(params.search);
        teams = teams.filter(
          (t) =>
            normalizeGeoKey(t.team.name).includes(q) ||
            normalizeGeoKey(t.team.code).includes(q) ||
            normalizeGeoKey(t.team.country).includes(q)
        );
      }
      return {
        teams,
        season: res.season,
        availableSeasons: res.availableSeasons,
        fromCache: res.fromCache,
        pagesFetched: res.pagesFetched,
        planLimitation: res.planLimitation,
      };
    }

    const db = this.getDb();
    let rows: any[] = [];

    if (params.id !== undefined) {
      rows = db.prepare('SELECT * FROM fb_teams WHERE id = ?').all(Number(params.id)) as any[];
    } else {
      rows = db.prepare('SELECT * FROM fb_teams ORDER BY name ASC').all() as any[];
    }

    let teams = rows.map((r) => this.mapTeamRow(r));
    if (params.national !== undefined) {
      teams = teams.filter((t) => t.team.national === params.national);
    }
    if (params.country) {
      const cNorm = normalizeGeoKey(params.country);
      teams = teams.filter(
        (t) =>
          normalizeGeoKey(t.team.country) === cNorm ||
          normalizeGeoKey(getFrenchCountryName(t.team.country)) === cNorm
      );
    }
    if (params.name) {
      const nNorm = normalizeGeoKey(params.name);
      teams = teams.filter((t) => normalizeGeoKey(t.team.name) === nNorm);
    }
    if (params.code) {
      const codeUp = String(params.code).trim().toUpperCase();
      teams = teams.filter((t) => (t.team.code || '').toUpperCase() === codeUp);
    }
    if (params.search && params.search.trim()) {
      const q = normalizeGeoKey(params.search);
      teams = teams.filter(
        (t) =>
          normalizeGeoKey(t.team.name).includes(q) ||
          normalizeGeoKey(t.team.code).includes(q) ||
          normalizeGeoKey(t.team.country).includes(q)
      );
    }

    // Si aucun résultat local (ou refresh demandé) et critère API valide -> requête directe API-Football
    const hasApiFilter = Boolean(
      params.id ||
        params.name ||
        params.country ||
        params.code ||
        (params.search && params.search.trim().length >= 3)
    );
    if ((teams.length === 0 || params.refresh) && hasApiFilter && this.hasApiKey()) {
      const apiParams: Record<string, any> = {};
      if (params.id) apiParams.id = params.id;
      if (params.name) apiParams.name = params.name;
      if (params.country) apiParams.country = params.country;
      if (params.code) apiParams.code = params.code;
      if (params.search && params.search.trim().length >= 3) apiParams.search = params.search.trim();

      const { items, pagesFetched } = await this.requestAllPages<ApiFootballTeamItem>('teams', apiParams);
      if (items.length > 0) {
        const upsertTeam = db.prepare(
          `INSERT INTO fb_teams (
             id, name, code, country, founded, national, logo,
             venue_id, venue_name, venue_address, venue_city, venue_capacity, venue_surface, venue_image,
             updated_at
           ) VALUES (
             @id, @name, @code, @country, @founded, @national, @logo,
             @venue_id, @venue_name, @venue_address, @venue_city, @venue_capacity, @venue_surface, @venue_image,
             datetime('now')
           )
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             code = COALESCE(excluded.code, fb_teams.code),
             country = COALESCE(excluded.country, fb_teams.country),
             founded = COALESCE(excluded.founded, fb_teams.founded),
             national = excluded.national,
             logo = COALESCE(excluded.logo, fb_teams.logo),
             updated_at = datetime('now')`
        );
        const tx = db.transaction((list: ApiFootballTeamItem[]) => {
          for (const it of list) {
            if (!it?.team?.id) continue;
            upsertTeam.run({
              id: Number(it.team.id),
              name: it.team.name,
              code: it.team.code || null,
              country: it.team.country || null,
              founded: it.team.founded ?? null,
              national: it.team.national ? 1 : 0,
              logo: it.team.logo || null,
              venue_id: it.venue?.id ?? null,
              venue_name: it.venue?.name ?? null,
              venue_address: it.venue?.address ?? null,
              venue_city: it.venue?.city ?? null,
              venue_capacity: it.venue?.capacity ?? null,
              venue_surface: it.venue?.surface ?? null,
              venue_image: it.venue?.image ?? null,
            });
          }
        });
        tx(items);
      }

      let filtered = items;
      if (params.national !== undefined) {
        filtered = filtered.filter((t) => Boolean(t.team.national) === params.national);
      }
      return { teams: filtered, fromCache: false, pagesFetched };
    }

    return { teams, fromCache: true, pagesFetched: 0 };
  }

  /**
   * Détails d'un championnat : métadonnées, saisons disponibles, équipes de la saison demandée/courante
   */
  public async getLeagueDetails(leagueId: number, season?: number) {
    const db = this.getDb();
    let row = db.prepare('SELECT * FROM fb_leagues WHERE id = ?').get(leagueId) as any;
    if (!row && this.hasApiKey()) {
      const { items } = await this.requestAllPages<ApiFootballLeagueItem>('leagues', { id: leagueId });
      this.upsertLeagueItems(items);
      row = db.prepare('SELECT * FROM fb_leagues WHERE id = ?').get(leagueId) as any;
    }
    if (!row) return null;

    const league = this.mapLeagueRow(row);
    const teamsResult = await this.getTeamsForLeague(leagueId, { season });
    const seasonRows = db
      .prepare(
        `SELECT season, start_date, end_date, is_current, teams_synced, teams_count, teams_synced_at, last_error
         FROM fb_league_seasons
         WHERE league_id = ?
         ORDER BY season DESC`
      )
      .all(leagueId);

    return {
      league,
      season: teamsResult.season,
      seasonsSyncStatus: seasonRows,
      teams: teamsResult.teams,
      teamsCount: teamsResult.teams.length,
      fromCache: teamsResult.fromCache,
      planLimitation: teamsResult.planLimitation,
    };
  }

  /**
   * Détails d'une équipe + toutes ses compétitions & saisons associées (sans doublon)
   */
  public async getTeamDetails(teamId: number) {
    const db = this.getDb();
    let row = db.prepare('SELECT * FROM fb_teams WHERE id = ?').get(teamId) as any;
    if (!row && this.hasApiKey()) {
      const res = await this.getTeams({ id: teamId, refresh: true });
      if (res.teams.length > 0) {
        row = db.prepare('SELECT * FROM fb_teams WHERE id = ?').get(teamId) as any;
      }
    }
    if (!row) return null;

    const competitions = db
      .prepare(
        `SELECT
           lt.season,
           l.id AS league_id,
           l.name AS league_name,
           l.type AS league_type,
           l.logo AS league_logo,
           l.country_name,
           l.country_flag
         FROM fb_league_teams lt
         INNER JOIN fb_leagues l ON l.id = lt.league_id
         WHERE lt.team_id = ?
         ORDER BY lt.season DESC, l.division_tier ASC, l.name ASC`
      )
      .all(teamId);

    return {
      ...this.mapTeamRow(row),
      competitions,
    };
  }

  // -------------------------------------------------------------------------
  // 6. Synchronisation progressive intelligente & reprise sur interruption
  // -------------------------------------------------------------------------

  public async runProgressiveSync(options: ProgressiveSyncOptions = {}): Promise<SyncProgressState> {
    if (this.syncRunning) {
      return this.getSyncProgress();
    }

    const db = this.getDb();
    const maxRequests = Math.max(1, options.maxRequests ?? 50);
    const reserveDailyQuota = Math.max(0, options.reserveDailyQuota ?? 10);
    const startRequests = this.sessionRequestsUsed;

    this.syncRunning = true;
    this.syncAbortRequested = false;
    this.syncProgress = {
      running: true,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      phase: 'seasons',
      totalLeagues: 0,
      leaguesProcessed: 0,
      leaguesSynced: 0,
      leaguesEmpty: 0,
      leaguesFailed: 0,
      teamsUpserted: 0,
      requestsUsed: 0,
      lastLeagueId: null,
      lastError: null,
    };

    const budgetExhausted = (): boolean => {
      const usedNow = this.sessionRequestsUsed - startRequests;
      if (usedNow >= maxRequests) return true;
      if (
        this.quota.dailyRemaining !== null &&
        this.quota.dailyRemaining <= reserveDailyQuota
      ) {
        return true;
      }
      return false;
    };

    try {
      // Étape 1 : Saisons disponibles (/leagues/seasons ou saisons ouvertes)
      this.syncProgress.phase = 'seasons';
      if (!budgetExhausted()) {
        await this.getAvailableSeasons(Boolean(options.forceLeagues));
      }

      // Étape 2 : Pays + Drapeaux officiels (/countries)
      this.syncProgress.phase = 'countries';
      if (!budgetExhausted()) {
        await this.getCountries(Boolean(options.forceLeagues));
      }

      // Étape 3 : Catalogue complet des championnats (/leagues ou Open Free Provider)
      this.syncProgress.phase = 'leagues';
      if (!budgetExhausted()) {
        await this.syncAllLeagues(Boolean(options.forceLeagues));
      }

      // Étape 4 : Récupération progressive des équipes par championnat & saison (avec reprise automatique)
      this.syncProgress.phase = 'teams';

      const allLeagues = db
        .prepare(
          `SELECT id, name, country_name, country_name_fr, division_tier, current_season, latest_season
           FROM fb_leagues
           ORDER BY division_tier ASC, id ASC`
        )
        .all() as Array<{
        id: number;
        name: string;
        country_name: string;
        country_name_fr: string | null;
        division_tier: number;
        current_season: number | null;
        latest_season: number | null;
      }>;

      let targetLeagues = allLeagues;

      if (options.leagueIds && options.leagueIds.length > 0) {
        const idSet = new Set(options.leagueIds.map(Number));
        targetLeagues = targetLeagues.filter((l) => idSet.has(l.id));
      }

      if (options.countries && options.countries.length > 0) {
        const cNorms = new Set(options.countries.map((c) => normalizeGeoKey(c)));
        targetLeagues = targetLeagues.filter(
          (l) => cNorms.has(normalizeGeoKey(l.country_name)) || cNorms.has(normalizeGeoKey(l.country_name_fr))
        );
      }

      this.syncProgress.totalLeagues = targetLeagues.length;

      // Mode Gratuit Ouvert : traitement en petits lots contrôlés (concurrence 5) pour une synchro fluide
      if (!this.hasApiKey()) {
        const batchConcurrency = 5;
        let idxCursor = 0;
        const worker = async () => {
          while (true) {
            if (this.syncAbortRequested || budgetExhausted()) {
              this.syncProgress.phase = 'paused_quota';
              break;
            }
            const i = idxCursor++;
            if (i >= targetLeagues.length) break;
            const league = targetLeagues[i];
            const yr = options.season ?? league.current_season ?? new Date().getUTCFullYear();

            const stateRow = db
              .prepare(
                `SELECT teams_synced, teams_synced_at, is_current
                 FROM fb_league_seasons
                 WHERE league_id = ? AND season = ?`
              )
              .get(league.id, yr) as
              | { teams_synced: number; teams_synced_at: string | null; is_current: number }
              | undefined;

            const ttl = stateRow?.is_current ? CURRENT_SEASON_TEAMS_TTL_MS : HISTORICAL_SEASON_TEAMS_TTL_MS;
            const alreadyFresh =
              stateRow &&
              (stateRow.teams_synced === 1 || stateRow.teams_synced === 2) &&
              stateRow.teams_synced_at &&
              Date.now() - Date.parse(stateRow.teams_synced_at) < ttl;

            if (alreadyFresh) {
              this.syncProgress.leaguesProcessed++;
              if (stateRow.teams_synced === 1) this.syncProgress.leaguesSynced++;
              else this.syncProgress.leaguesEmpty++;
              continue;
            }

            try {
              const res = await this.getTeamsForLeague(league.id, { season: yr, refresh: false });
              this.syncProgress.leaguesProcessed++;
              this.syncProgress.lastLeagueId = league.id;
              if (res.teams.length > 0) {
                this.syncProgress.leaguesSynced++;
                this.syncProgress.teamsUpserted += res.teams.length;
              } else {
                this.syncProgress.leaguesEmpty++;
              }
            } catch (err: any) {
              this.syncProgress.leaguesProcessed++;
              this.syncProgress.leaguesFailed++;
              this.syncProgress.lastLeagueId = league.id;
              this.syncProgress.lastError = err?.message || String(err);
            }
            this.syncProgress.requestsUsed = this.sessionRequestsUsed - startRequests;
          }
        };

        await Promise.all(Array.from({ length: batchConcurrency }, () => worker()));
        if (this.syncProgress.phase === 'teams') {
          this.syncProgress.phase = 'completed';
        }
      } else {
        for (const league of targetLeagues) {
          if (this.syncAbortRequested || budgetExhausted()) {
            this.syncProgress.phase = 'paused_quota';
            break;
          }

          const candidateSeasons = this.getCandidateSeasonsForLeague(league.id, options.season);
          const seasonsToSync = options.includeHistoricalSeasons ? candidateSeasons.slice(0, 3) : candidateSeasons.slice(0, 1);

          for (const yr of seasonsToSync) {
            if (this.syncAbortRequested || budgetExhausted()) {
              this.syncProgress.phase = 'paused_quota';
              break;
            }

            // Reprise intelligente : ignorer les couples (league_id, season) déjà synchronisés et frais
            const stateRow = db
              .prepare(
                `SELECT teams_synced, teams_synced_at, is_current
                 FROM fb_league_seasons
                 WHERE league_id = ? AND season = ?`
              )
              .get(league.id, yr) as
              | { teams_synced: number; teams_synced_at: string | null; is_current: number }
              | undefined;

            const ttl = stateRow?.is_current ? CURRENT_SEASON_TEAMS_TTL_MS : HISTORICAL_SEASON_TEAMS_TTL_MS;
            const alreadySyncedFresh =
              stateRow &&
              (stateRow.teams_synced === 1 || stateRow.teams_synced === 2) &&
              stateRow.teams_synced_at &&
              Date.now() - Date.parse(stateRow.teams_synced_at) < ttl;

            if (alreadySyncedFresh) {
              this.syncProgress.leaguesProcessed++;
              if (stateRow.teams_synced === 1) this.syncProgress.leaguesSynced++;
              else this.syncProgress.leaguesEmpty++;
              continue;
            }

            try {
              const res = await this.getTeamsForLeague(league.id, {
                season: options.season,
                refresh: false,
              });
              this.syncProgress.leaguesProcessed++;
              this.syncProgress.lastLeagueId = league.id;
              if (res.teams.length > 0) {
                this.syncProgress.leaguesSynced++;
                this.syncProgress.teamsUpserted += res.teams.length;
              } else {
                this.syncProgress.leaguesEmpty++;
              }
            } catch (err: any) {
              this.syncProgress.leaguesProcessed++;
              this.syncProgress.leaguesFailed++;
              this.syncProgress.lastLeagueId = league.id;
              this.syncProgress.lastError = err?.message || String(err);

              if (err instanceof ApiFootballRequestError && (err.code === 'DAILY_QUOTA' || err.code === 'AUTH_ERROR')) {
                this.syncProgress.phase = err.code === 'DAILY_QUOTA' ? 'paused_quota' : 'error';
                break;
              }
            }

            this.syncProgress.requestsUsed = this.sessionRequestsUsed - startRequests;
            this.writeSyncState('sync_progress', this.syncProgress);
          }

          if (this.syncProgress.phase === 'paused_quota' || this.syncProgress.phase === 'error') {
            break;
          }
        }

        if (this.syncProgress.phase === 'teams') {
          this.syncProgress.phase = 'completed';
        }
      }
    } catch (err: any) {
      this.syncProgress.phase = 'error';
      this.syncProgress.lastError = err?.message || String(err);
    } finally {
      this.syncProgress.running = false;
      this.syncProgress.finishedAt = new Date().toISOString();
      this.syncProgress.requestsUsed = this.sessionRequestsUsed - startRequests;
      this.syncRunning = false;
      this.writeSyncState('sync_progress', this.syncProgress);
    }

    return this.getSyncProgress();
  }

  // -------------------------------------------------------------------------
  // 6b. Mode Gratuit Ouvert (Sans abonnement : ESPN + TheSportsDB 123 + Local)
  // -------------------------------------------------------------------------

  private upsertOpenLeagueRecords(records: OpenLeagueRecord[]): number {
    if (!records.length) return 0;
    const db = this.getDb();

    const upsertCountry = db.prepare(
      `INSERT INTO fb_countries (name, code, flag, name_fr, continent, updated_at)
       VALUES (@name, @code, @flag, @name_fr, @continent, datetime('now'))
       ON CONFLICT(name) DO UPDATE SET
         code = COALESCE(excluded.code, fb_countries.code),
         flag = COALESCE(excluded.flag, fb_countries.flag),
         name_fr = COALESCE(excluded.name_fr, fb_countries.name_fr),
         continent = COALESCE(excluded.continent, fb_countries.continent),
         updated_at = datetime('now')`
    );

    const upsertLeague = db.prepare(
      `INSERT INTO fb_leagues (
         id, name, type, logo,
         country_name, country_code, country_flag, country_name_fr,
         continent, is_women, is_international, division_tier,
         current_season, latest_season, seasons_json, source, external_key, updated_at
       ) VALUES (
         @id, @name, @type, @logo,
         @country_name, @country_code, @country_flag, @country_name_fr,
         @continent, @is_women, @is_international, @division_tier,
         @current_season, @latest_season, @seasons_json, @source, @external_key, datetime('now')
       )
       ON CONFLICT(id) DO UPDATE SET
         name = CASE WHEN fb_leagues.source = 'api-football' THEN fb_leagues.name ELSE excluded.name END,
         type = excluded.type,
         logo = COALESCE(excluded.logo, fb_leagues.logo),
         country_name = excluded.country_name,
         country_code = COALESCE(excluded.country_code, fb_leagues.country_code),
         country_flag = COALESCE(excluded.country_flag, fb_leagues.country_flag),
         country_name_fr = excluded.country_name_fr,
         continent = excluded.continent,
         is_women = excluded.is_women,
         is_international = excluded.is_international,
         division_tier = excluded.division_tier,
         current_season = COALESCE(excluded.current_season, fb_leagues.current_season),
         latest_season = COALESCE(excluded.latest_season, fb_leagues.latest_season),
         seasons_json = excluded.seasons_json,
         source = CASE WHEN fb_leagues.source = 'api-football' THEN fb_leagues.source ELSE excluded.source END,
         external_key = COALESCE(excluded.external_key, fb_leagues.external_key),
         updated_at = datetime('now')`
    );

    const upsertSeason = db.prepare(
      `INSERT INTO fb_league_seasons (league_id, season, start_date, end_date, is_current, coverage_json)
       VALUES (@league_id, @season, @start_date, @end_date, @is_current, NULL)
       ON CONFLICT(league_id, season) DO UPDATE SET
         start_date = COALESCE(excluded.start_date, fb_league_seasons.start_date),
         end_date = COALESCE(excluded.end_date, fb_league_seasons.end_date),
         is_current = excluded.is_current`
    );

    const upsertGlobalSeason = db.prepare(
      `INSERT OR IGNORE INTO fb_seasons (year, updated_at) VALUES (?, datetime('now'))`
    );

    let count = 0;
    const tx = db.transaction((list: OpenLeagueRecord[]) => {
      for (const rec of list) {
        const countryName = rec.countryName || 'World';
        const countryNameFr = getFrenchCountryName(countryName);
        const continent = resolveCompetitionContinent(countryName, rec.name);
        const isInternational =
          countryName.toLowerCase() === 'world' || countryName.toLowerCase() === 'international' ? 1 : 0;
        const divisionTier = inferDivisionTier(rec.name, rec.type, rec.id);
        const currentSeasonObj = rec.seasons.find((s) => s.current) || rec.seasons[0];
        const sortedYears = rec.seasons.map((s) => s.year).sort((a, b) => b - a);

        upsertCountry.run({
          name: countryName,
          code: rec.countryCode,
          flag: rec.countryFlag,
          name_fr: countryNameFr,
          continent: resolveCompetitionContinent(countryName, ''),
        });

        upsertLeague.run({
          id: rec.id,
          name: rec.name,
          type: rec.type,
          logo: rec.logo,
          country_name: countryName,
          country_code: rec.countryCode,
          country_flag: rec.countryFlag,
          country_name_fr: countryNameFr,
          continent,
          is_women: rec.isWomen ? 1 : 0,
          is_international: isInternational,
          division_tier: divisionTier,
          current_season: currentSeasonObj?.year ?? sortedYears[0] ?? null,
          latest_season: sortedYears[0] ?? null,
          seasons_json: JSON.stringify(rec.seasons),
          source: rec.source,
          external_key: rec.externalKey,
        });

        for (const s of rec.seasons) {
          upsertGlobalSeason.run(s.year);
          upsertSeason.run({
            league_id: rec.id,
            season: s.year,
            start_date: s.start,
            end_date: s.end,
            is_current: s.current ? 1 : 0,
          });
        }
        count++;
      }
    });

    tx(records);
    return count;
  }

  /**
   * Pré-remplit instantanément SQLite (< 80ms, 0 requête réseau) depuis le snapshot compact
   * src/data/freeFootballCatalogSnapshot.json lors d'un démarrage à froid (ex: Render Free
   * dont le disque SQLite est éphémère à chaque redéploiement).
   */
  public hydrateFromBundledSnapshotIfEmpty(): { hydrated: boolean; leagues: number; teams: number } {
    const db = this.getDb();
    const existingCount = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;
    if (existingCount > 0) {
      return { hydrated: false, leagues: existingCount, teams: 0 };
    }

    const snapPath = path.resolve(__dirname, '../data/freeFootballCatalogSnapshot.json');
    if (!fs.existsSync(snapPath)) {
      return { hydrated: false, leagues: 0, teams: 0 };
    }

    try {
      const raw = JSON.parse(fs.readFileSync(snapPath, 'utf-8')) as {
        generatedAt?: string;
        leagues?: Array<{
          i: number;
          n: string;
          ty: 'L' | 'C';
          l: string;
          c: string;
          cc: string;
          cf: string;
          w: number;
          dt: number;
          cs: number;
          tc: number;
        }>;
        teams?: Record<string, [string, string, string, number, string]>;
        links?: Record<string, { s: number; t: number[] }>;
      };

      if (!Array.isArray(raw.leagues) || raw.leagues.length === 0) {
        return { hydrated: false, leagues: 0, teams: 0 };
      }

      const upsertCountry = db.prepare(
        `INSERT INTO fb_countries (name, code, flag, name_fr, continent, updated_at)
         VALUES (@name, @code, @flag, @name_fr, @continent, datetime('now'))
         ON CONFLICT(name) DO UPDATE SET
           code = COALESCE(excluded.code, fb_countries.code),
           flag = COALESCE(excluded.flag, fb_countries.flag),
           updated_at = datetime('now')`
      );

      const upsertLeague = db.prepare(
        `INSERT OR REPLACE INTO fb_leagues (
           id, name, type, logo,
           country_name, country_code, country_flag, country_name_fr,
           continent, is_women, is_international, division_tier,
           current_season, latest_season, seasons_json,
           teams_count, teams_synced_season, teams_synced_at,
           source, external_key, updated_at
         ) VALUES (
           @id, @name, @type, @logo,
           @country_name, @country_code, @country_flag, @country_name_fr,
           @continent, @is_women, @is_international, @division_tier,
           @current_season, @latest_season, @seasons_json,
           @teams_count, @teams_synced_season, datetime('now'),
           'snapshot', NULL, datetime('now')
         )`
      );

      const upsertSeason = db.prepare(
        `INSERT OR REPLACE INTO fb_league_seasons (
           league_id, season, start_date, end_date, is_current,
           teams_synced, teams_count, teams_synced_at, last_error
         ) VALUES (
           @league_id, @season, @start_date, @end_date, 1,
           @teams_synced, @teams_count, datetime('now'), NULL
         )`
      );

      const upsertGlobalSeason = db.prepare(
        `INSERT OR IGNORE INTO fb_seasons (year, updated_at) VALUES (?, datetime('now'))`
      );

      const upsertTeam = db.prepare(
        `INSERT OR REPLACE INTO fb_teams (
           id, name, code, country, founded, national, logo, updated_at
         ) VALUES (
           @id, @name, @code, @country, NULL, @national, @logo, datetime('now')
         )`
      );

      const upsertLink = db.prepare(
        `INSERT OR REPLACE INTO fb_league_teams (league_id, season, team_id, synced_at)
         VALUES (?, ?, ?, datetime('now'))`
      );

      const tx = db.transaction(() => {
        for (const r of raw.leagues || []) {
          const countryName = r.c || 'World';
          const countryNameFr = getFrenchCountryName(countryName);
          const continent = resolveCompetitionContinent(countryName, r.n);
          const isInternational =
            countryName.toLowerCase() === 'world' || countryName.toLowerCase() === 'international' ? 1 : 0;
          const season = Number(r.cs) || new Date().getUTCFullYear();
          const seasons = [{ year: season, start: `${season}-08-01`, end: `${season + 1}-05-31`, current: true }];

          upsertCountry.run({
            name: countryName,
            code: r.cc || null,
            flag: r.cf || null,
            name_fr: countryNameFr,
            continent: resolveCompetitionContinent(countryName, ''),
          });

          upsertLeague.run({
            id: Number(r.i),
            name: r.n,
            type: r.ty === 'C' ? 'Cup' : 'League',
            logo: r.l || null,
            country_name: countryName,
            country_code: r.cc || null,
            country_flag: r.cf || null,
            country_name_fr: countryNameFr,
            continent,
            is_women: r.w ? 1 : 0,
            is_international: isInternational,
            division_tier: Number(r.dt ?? 50),
            current_season: season,
            latest_season: season,
            seasons_json: JSON.stringify(seasons),
            teams_count: Number(r.tc) || 0,
            teams_synced_season: season,
          });

          upsertGlobalSeason.run(season);
          upsertSeason.run({
            league_id: Number(r.i),
            season,
            start_date: `${season}-08-01`,
            end_date: `${season + 1}-05-31`,
            teams_synced: (Number(r.tc) || 0) > 0 ? 1 : 2,
            teams_count: Number(r.tc) || 0,
          });
        }

        for (const [idStr, tuple] of Object.entries(raw.teams || {})) {
          upsertTeam.run({
            id: Number(idStr),
            name: tuple[0],
            code: tuple[1] || null,
            country: tuple[2] || null,
            national: tuple[3] ? 1 : 0,
            logo: tuple[4] || null,
          });
        }

        for (const [leagueIdStr, link] of Object.entries(raw.links || {})) {
          const lid = Number(leagueIdStr);
          const season = Number(link.s) || new Date().getUTCFullYear();
          for (const tid of link.t || []) {
            upsertLink.run(lid, season, Number(tid));
          }
        }
      });

      tx();

      const leaguesCount = raw.leagues.length;
      const teamsCount = Object.keys(raw.teams || {}).length;
      this.writeSyncState('leagues_full_sync', {
        syncedAt: raw.generatedAt || new Date().toISOString(),
        mode: 'free-open-catalog-snapshot',
        totalLeagues: leaguesCount,
        totalTeams: teamsCount,
      });

      return { hydrated: true, leagues: leaguesCount, teams: teamsCount };
    } catch (err: any) {
      console.warn('[OpenFootball] Impossible de charger le snapshot SQLite :', err?.message || err);
      return { hydrated: false, leagues: 0, teams: 0 };
    }
  }

  public async syncOpenFreeLeagues(forceRefresh: boolean = false): Promise<{
    synced: boolean;
    totalLeagues: number;
    requestsUsed: number;
  }> {
    const db = this.getDb();
    let existingCount = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;

    // Démarrage à froid (ex: Render Free) : hydrater instantanément depuis le snapshot vérifié en < 80ms
    if (!forceRefresh && existingCount === 0) {
      const snapRes = this.hydrateFromBundledSnapshotIfEmpty();
      if (snapRes.hydrated && snapRes.leagues > 0) {
        console.log(
          `[Football] Base SQLite initialisée depuis le snapshot : ${snapRes.leagues} championnats, ${snapRes.teams} équipes.`
        );
        return { synced: true, totalLeagues: snapRes.leagues, requestsUsed: 0 };
      }
      existingCount = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;
    }

    const syncMeta = this.readSyncState<{ syncedAt: string; mode?: string }>('leagues_full_sync');

    if (
      !forceRefresh &&
      existingCount > 0 &&
      syncMeta?.syncedAt &&
      Date.now() - Date.parse(syncMeta.syncedAt) < LEAGUES_TTL_MS
    ) {
      return { synced: false, totalLeagues: existingCount, requestsUsed: 0 };
    }

    let totalReqs = 0;
    const existingKeys = new Set<string>();
    const existingIds = new Set<number>();

    // 1. ESPN Public Edge API (~155 championnats & coupes mondiaux + équipes & logos PNG 500×500)
    try {
      const espn = await fetchEspnLeaguesCatalog(4);
      totalReqs += espn.requestsUsed;
      this.sessionRequestsUsed += espn.requestsUsed;
      this.upsertOpenLeagueRecords(espn.leagues);
      for (const l of espn.leagues) {
        existingIds.add(l.id);
        existingKeys.add(`${normalizeGeoKey(l.countryName)}::${normalizeGeoKey(l.name)}`);
        const seasonYr = l.seasons[0]?.year || new Date().getUTCFullYear();
        if (l.preloadedTeams && l.preloadedTeams.length > 0) {
          const mapped: ApiFootballTeamItem[] = l.preloadedTeams.map((t) => ({
            team: {
              id: t.id,
              name: t.name,
              code: t.code,
              country: t.country,
              founded: t.founded,
              national: t.national,
              logo: t.logo,
            },
            venue: t.venue,
          }));
          this.upsertTeamsForLeagueSeason(l.id, seasonYr, mapped, 1, null);
        } else {
          this.upsertTeamsForLeagueSeason(
            l.id,
            seasonYr,
            [],
            2,
            'Tournoi sans liste d’équipes publiée pour cette saison sur ESPN'
          );
        }
      }
    } catch (err: any) {
      console.warn('[OpenFootball] Avertissement ESPN leagues :', err?.message || err);
    }

    // 2. TheSportsDB Public Free ("123") : Afrique (Cameroun, Maroc, Algérie, Tunisie, Égypte, Nigeria, etc.) + Europe
    try {
      const tsdb = await fetchTheSportsDbComplementLeagues(existingKeys, 1);
      totalReqs += tsdb.requestsUsed;
      this.sessionRequestsUsed += tsdb.requestsUsed;
      this.upsertOpenLeagueRecords(tsdb.leagues);
      for (const l of tsdb.leagues) {
        existingIds.add(l.id);
      }
    } catch (err: any) {
      console.warn('[OpenFootball] Avertissement TheSportsDB complement :', err?.message || err);
    }

    // 3. Complément vérifié local (uniquement pour les championnats absents d'ESPN & TheSportsDB)
    try {
      const localItems = getLocalVerifiedComplement();
      const missingLeagues: OpenLeagueRecord[] = [];
      const toSeedTeams: Array<{ leagueId: number; season: number; teams: OpenTeamRecord[] }> = [];

      for (const entry of localItems) {
        const key = `${normalizeGeoKey(entry.league.countryName)}::${normalizeGeoKey(entry.league.name)}`;
        if (existingIds.has(entry.league.id) || existingKeys.has(key)) {
          continue;
        }
        existingIds.add(entry.league.id);
        existingKeys.add(key);
        missingLeagues.push(entry.league);
        if (entry.teams.length > 0) {
          toSeedTeams.push({
            leagueId: entry.league.id,
            season: entry.league.seasons[0].year,
            teams: entry.teams,
          });
        }
      }

      if (missingLeagues.length > 0) {
        this.upsertOpenLeagueRecords(missingLeagues);
        for (const seed of toSeedTeams) {
          const mapped: ApiFootballTeamItem[] = seed.teams.map((t) => ({ team: t }));
          this.upsertTeamsForLeagueSeason(seed.leagueId, seed.season, mapped, 1, null);
        }
      }
    } catch (err: any) {
      console.warn('[OpenFootball] Avertissement complément local :', err?.message || err);
    }

    const totalNow = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;
    this.writeSyncState('leagues_full_sync', {
      syncedAt: new Date().toISOString(),
      mode: 'free-open-catalog',
      totalLeagues: totalNow,
      requestsUsed: totalReqs,
    });

    return { synced: true, totalLeagues: totalNow, requestsUsed: totalReqs };
  }

  private async fetchAndPersistTeamsFromOpenSource(
    leagueId: number,
    season: number
  ): Promise<{ season: number; count: number } | null> {
    const db = this.getDb();
    const row = db
      .prepare('SELECT id, name, country_name, source, external_key, current_season FROM fb_leagues WHERE id = ?')
      .get(leagueId) as
      | {
          id: number;
          name: string;
          country_name: string;
          source: string | null;
          external_key: string | null;
          current_season: number | null;
        }
      | undefined;

    if (!row) return null;
    const effectiveSeason = season || row.current_season || new Date().getUTCFullYear();
    const source = row.source || 'espn';
    const externalKey = row.external_key || '';

    try {
      let openTeams: OpenTeamRecord[] = [];

      if (source === 'espn' && externalKey) {
        this.sessionRequestsUsed++;
        const isNat = isNationalCompetitionSlug(externalKey, row.name);
        openTeams = await fetchEspnTeamsForLeague(externalKey, row.country_name, isNat);
      } else if (source === 'thesportsdb' && externalKey) {
        this.sessionRequestsUsed++;
        openTeams = await fetchTheSportsDbTeamsForLeague(externalKey, row.country_name);
        // Enrichir si le championnat africain existe aussi dans le catalogue local vérifié (ex: Cameroun Elite One)
        if (openTeams.length < 12) {
          const localMatch = getLocalVerifiedComplement().find(
            (e) =>
              normalizeGeoKey(e.league.countryName) === normalizeGeoKey(row.country_name) &&
              (normalizeGeoKey(e.league.name).includes(normalizeGeoKey(row.name)) ||
                normalizeGeoKey(row.name).includes(normalizeGeoKey(e.league.name)))
          );
          if (localMatch && localMatch.teams.length > 0) {
            const seenNames = new Set(openTeams.map((t) => normalizeGeoKey(t.name)));
            for (const lt of localMatch.teams) {
              if (!seenNames.has(normalizeGeoKey(lt.name))) {
                seenNames.add(normalizeGeoKey(lt.name));
                openTeams.push(lt);
              }
            }
          }
        }
      } else if (source === 'local-verified') {
        const localMatch = getLocalVerifiedComplement().find((e) => e.league.id === leagueId);
        if (localMatch) openTeams = localMatch.teams;
      }

      if (openTeams.length > 0) {
        const mapped: ApiFootballTeamItem[] = openTeams.map((t) => ({
          team: {
            id: t.id,
            name: t.name,
            code: t.code,
            country: t.country,
            founded: t.founded,
            national: t.national,
            logo: t.logo,
          },
          venue: t.venue,
        }));
        const saved = this.upsertTeamsForLeagueSeason(leagueId, effectiveSeason, mapped, 1, null);
        return { season: effectiveSeason, count: saved };
      }

      this.upsertTeamsForLeagueSeason(
        leagueId,
        effectiveSeason,
        [],
        2,
        `Aucune équipe publiée sur la source ouverte (${source}) pour ce tournoi/saison`
      );
      return { season: effectiveSeason, count: 0 };
    } catch (err: any) {
      this.upsertTeamsForLeagueSeason(leagueId, effectiveSeason, [], -1, err?.message || String(err));
      return null;
    }
  }

  /**
   * Exporte un snapshot compact JSON du catalogue SQLite synchronisé (pour mode hors-ligne
   * ou affichage immédiat dans l'app mobile/web même avant redéploiement du backend).
   */
  public exportClientSnapshot(outputFilePath?: string): {
    filePath: string;
    leaguesCount: number;
    teamsCount: number;
    sizeBytes: number;
  } {
    const db = this.getDb();
    const targetPath = outputFilePath || path.resolve(__dirname, '../data/freeFootballCatalogSnapshot.json');

    const leagueRows = db
      .prepare('SELECT * FROM fb_leagues ORDER BY division_tier ASC, country_name ASC, name ASC')
      .all() as any[];

    const teamRows = db
      .prepare('SELECT id, name, code, country, national, logo FROM fb_teams ORDER BY id ASC')
      .all() as any[];

    const linkRows = db
      .prepare('SELECT league_id, season, team_id FROM fb_league_teams ORDER BY league_id ASC, season DESC, team_id ASC')
      .all() as Array<{ league_id: number; season: number; team_id: number }>;

    const linksByLeague: Record<string, { s: number; t: number[] }> = {};
    for (const lk of linkRows) {
      const k = String(lk.league_id);
      if (!linksByLeague[k]) {
        linksByLeague[k] = { s: lk.season, t: [] };
      }
      if (linksByLeague[k].s === lk.season) {
        linksByLeague[k].t.push(lk.team_id);
      }
    }

    const compactLeagues = leagueRows.map((r) => ({
      i: Number(r.id),
      n: r.name,
      ty: r.type === 'Cup' ? 'C' : 'L',
      l: r.logo || '',
      c: r.country_name || 'World',
      cc: r.country_code || '',
      cf: r.country_flag || '',
      w: r.is_women ? 1 : 0,
      dt: Number(r.division_tier ?? 50),
      cs: r.current_season !== null ? Number(r.current_season) : new Date().getUTCFullYear(),
      tc: Number(r.teams_count) || 0,
    }));

    const compactTeams: Record<string, [string, string, string, number, string]> = {};
    for (const t of teamRows) {
      compactTeams[String(t.id)] = [
        t.name,
        t.code || '',
        t.country || '',
        t.national ? 1 : 0,
        t.logo || '',
      ];
    }

    const payload = {
      generatedAt: new Date().toISOString(),
      source: this.hasApiKey() ? 'api-football-v3' : 'free-open-catalog',
      leagues: compactLeagues,
      teams: compactTeams,
      links: linksByLeague,
    };

    const jsonStr = JSON.stringify(payload);
    fs.writeFileSync(targetPath, jsonStr, 'utf-8');

    return {
      filePath: targetPath,
      leaguesCount: compactLeagues.length,
      teamsCount: teamRows.length,
      sizeBytes: Buffer.byteLength(jsonStr, 'utf-8'),
    };
  }

  // -------------------------------------------------------------------------
  // 7. Matchs Live, Matchs à venir & Cotes (rétrocompatibles)
  // -------------------------------------------------------------------------

  public async getLiveFixtures(leagueId?: string | number): Promise<any[]> {
    const key = `live_${leagueId || 'all'}`;
    const cached = this.shortCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    if (!this.hasApiKey()) {
      try {
        const slug = this.resolveEspnSlugForLeagueId(leagueId);
        const items = await fetchEspnFixtures({ mode: 'live', leagueSlug: slug });
        this.shortCache.set(key, { expiresAt: Date.now() + LIVE_FIXTURES_TTL_MS, data: items });
        return items;
      } catch {
        return [];
      }
    }

    const params: Record<string, any> = { live: 'all' };
    if (leagueId) params.league = leagueId;
    const { items } = await this.requestAllPages<any>('fixtures', params, 5);
    this.shortCache.set(key, { expiresAt: Date.now() + LIVE_FIXTURES_TTL_MS, data: items });
    return items;
  }

  public async getUpcomingFixtures(options: { league?: string | number; next?: number; date?: string; season?: number } = {}): Promise<any[]> {
    const params: Record<string, any> = {};
    if (options.league) params.league = options.league;
    if (options.season) params.season = options.season;
    if (options.date) params.date = options.date;
    else if (options.next) params.next = options.next;
    else params.next = 20;

    const key = `upcoming_${JSON.stringify(params)}`;
    const cached = this.shortCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    if (!this.hasApiKey()) {
      try {
        const slug = this.resolveEspnSlugForLeagueId(options.league);
        const items = await fetchEspnFixtures({
          mode: 'upcoming',
          leagueSlug: slug,
          date: options.date,
          limit: options.next || 25,
        });
        this.shortCache.set(key, { expiresAt: Date.now() + UPCOMING_FIXTURES_TTL_MS, data: items });
        return items;
      } catch {
        return [];
      }
    }

    const { items } = await this.requestAllPages<any>('fixtures', params, 5);
    this.shortCache.set(key, { expiresAt: Date.now() + UPCOMING_FIXTURES_TTL_MS, data: items });
    return items;
  }

  private resolveEspnSlugForLeagueId(leagueId?: string | number): string | undefined {
    if (!leagueId) return undefined;
    const num = Number(leagueId);
    if (!Number.isInteger(num) || num <= 0) return undefined;
    try {
      const row = this.getDb()
        .prepare("SELECT external_key FROM fb_leagues WHERE id = ? AND source = 'espn' LIMIT 1")
        .get(num) as { external_key?: string } | undefined;
      return row?.external_key || undefined;
    } catch {
      return undefined;
    }
  }

  public async getOddsForFixture(fixtureId: string | number): Promise<any | null> {
    const key = `odds_${fixtureId}`;
    const cached = this.shortCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    if (!this.hasApiKey()) return null;

    const { items } = await this.requestAllPages<any>('odds', { fixture: fixtureId }, 5);
    const first = items[0] || null;
    this.shortCache.set(key, { expiresAt: Date.now() + ODDS_TTL_MS, data: first });
    return first;
  }

  // -------------------------------------------------------------------------
  // 8. Recherche de logos officiels & Statistiques du catalogue SQLite
  // -------------------------------------------------------------------------

  public lookupLogos(names: { teams?: string[]; leagues?: string[] }): {
    teams: Record<string, { id: number; name: string; logo: string | null; national: boolean }>;
    leagues: Record<string, { id: number; name: string; logo: string | null; countryFlag: string | null }>;
  } {
    const db = this.getDb();
    const teamsOut: Record<string, { id: number; name: string; logo: string | null; national: boolean }> = {};
    const leaguesOut: Record<string, { id: number; name: string; logo: string | null; countryFlag: string | null }> = {};

    if (names.teams && names.teams.length > 0) {
      const findTeam = db.prepare(
        'SELECT id, name, logo, national FROM fb_teams WHERE LOWER(name) = LOWER(?) LIMIT 1'
      );
      for (const raw of names.teams) {
        const clean = String(raw || '').trim();
        if (!clean) continue;
        const row = findTeam.get(clean) as any;
        if (row) {
          teamsOut[clean] = {
            id: Number(row.id),
            name: row.name,
            logo: row.logo || null,
            national: Boolean(row.national),
          };
        }
      }
    }

    if (names.leagues && names.leagues.length > 0) {
      const findLeague = db.prepare(
        'SELECT id, name, logo, country_flag FROM fb_leagues WHERE LOWER(name) = LOWER(?) LIMIT 1'
      );
      for (const raw of names.leagues) {
        const clean = String(raw || '').trim();
        if (!clean) continue;
        const row = findLeague.get(clean) as any;
        if (row) {
          leaguesOut[clean] = {
            id: Number(row.id),
            name: row.name,
            logo: row.logo || null,
            countryFlag: row.country_flag || null,
          };
        }
      }
    }

    return { teams: teamsOut, leagues: leaguesOut };
  }

  public getCatalogStats() {
    const db = this.getDb();

    const totalLeagues = (db.prepare('SELECT COUNT(*) as c FROM fb_leagues').get() as { c: number }).c;
    const leaguesWithLogo = (
      db.prepare("SELECT COUNT(*) as c FROM fb_leagues WHERE logo IS NOT NULL AND TRIM(logo) != ''").get() as { c: number }
    ).c;
    const totalCountries = (
      db.prepare('SELECT COUNT(DISTINCT country_name) as c FROM fb_leagues').get() as { c: number }
    ).c;
    const countriesWithFlag = (
      db
        .prepare("SELECT COUNT(DISTINCT country_name) as c FROM fb_leagues WHERE country_flag IS NOT NULL AND TRIM(country_flag) != ''")
        .get() as { c: number }
    ).c;
    const totalSeasons = (db.prepare('SELECT COUNT(*) as c FROM fb_seasons').get() as { c: number }).c;
    const totalTeams = (db.prepare('SELECT COUNT(*) as c FROM fb_teams').get() as { c: number }).c;
    const clubTeams = (db.prepare('SELECT COUNT(*) as c FROM fb_teams WHERE national = 0').get() as { c: number }).c;
    const nationalTeams = (db.prepare('SELECT COUNT(*) as c FROM fb_teams WHERE national = 1').get() as { c: number }).c;
    const teamsWithLogo = (
      db.prepare("SELECT COUNT(*) as c FROM fb_teams WHERE logo IS NOT NULL AND TRIM(logo) != ''").get() as { c: number }
    ).c;
    const totalLeagueTeamLinks = (db.prepare('SELECT COUNT(*) as c FROM fb_league_teams').get() as { c: number }).c;
    const syncedLeagues = (
      db.prepare('SELECT COUNT(*) as c FROM fb_leagues WHERE teams_count > 0').get() as { c: number }
    ).c;
    const womenLeagues = (
      db.prepare('SELECT COUNT(*) as c FROM fb_leagues WHERE is_women = 1').get() as { c: number }
    ).c;
    const cupCompetitions = (
      db.prepare("SELECT COUNT(*) as c FROM fb_leagues WHERE LOWER(type) = 'cup'").get() as { c: number }
    ).c;

    const byContinent = db
      .prepare('SELECT continent, COUNT(*) as count FROM fb_leagues GROUP BY continent ORDER BY count DESC')
      .all() as Array<{ continent: string; count: number }>;

    const incompleteLeagues = db
      .prepare(
        `SELECT l.id, l.name, l.country_name, ls.season, ls.teams_synced, ls.teams_count, ls.last_error
         FROM fb_league_seasons ls
         INNER JOIN fb_leagues l ON l.id = ls.league_id
         WHERE ls.teams_synced IN (-1, 2)
         ORDER BY l.division_tier ASC, l.name ASC
         LIMIT 200`
      )
      .all();

    return {
      totalLeagues,
      leaguesWithLogo,
      totalCountries,
      countriesWithFlag,
      totalSeasons,
      totalTeams,
      clubTeams,
      nationalTeams,
      teamsWithLogo,
      totalLeagueTeamLinks,
      syncedLeagues,
      womenLeagues,
      cupCompetitions,
      byContinent,
      incompleteLeagues,
      quota: this.getQuotaSnapshot(),
      planSeasonWindow: this.getPlanSeasonWindow(),
      sessionRequestsUsed: this.sessionRequestsUsed,
      syncProgress: this.getSyncProgress(),
    };
  }
}

export const footballBackendService = new FootballBackendService();
export default footballBackendService;
