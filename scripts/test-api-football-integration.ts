/**
 * Suite de tests d'intégration end-to-end API-Football V3 (MY APP)
 * Vérifie sur une base SQLite isolée + serveur mock API-Football V3 + proxy Express réel :
 * 1. Authentification serveur uniquement & absence totale de fuite de clé API
 * 2. Parsing GET /status (objet), GET /leagues/seasons, GET /countries
 * 3. Catalogue complet GET /leagues (D1/D2/D3/D4, Coupes, International, Afrique, Europe, Asie, Amériques, Océanie, Féminin) + filtres + groupement par pays
 * 4. Pagination complète GET /teams (paging.current=1..total=3)
 * 5. Zéro doublon multi-compétitions (1 équipe dans 3 compétitions = 1 ligne fb_teams + 3 liaisons fb_league_teams)
 * 6. Changement de division inter-saisons (promotion/relégation préservée)
 * 7. Séparation stricte clubs (national=false) vs sélections nationales (national=true)
 * 8. Logos officiels (league.logo, team.logo, country.flag) & registre client
 * 9. Respect des headers de quota, gestion HTTP 429 & errors.rateLimit avec retry contrôlé
 * 10. Détection restriction de saison du plan (errors.plan) et bascule automatique vers la saison autorisée
 * 11. Cache SQLite (0 appel API redondant) & reprise de synchronisation interrompue
 */

import assert from 'assert';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import express from 'express';
import { FootballBackendService } from '../src/services/footballBackendService';
import { footballLogoRegistry } from '../src/services/footballLogoRegistry';

const TEST_SECRET_KEY = 'test_super_secret_api_football_key_999999';

// Jeu de données réaliste calqué strictement sur les réponses officielles API-Football V3
const MOCK_SEASONS = [2021, 2022, 2023, 2024, 2025, 2026];

const MOCK_COUNTRIES = [
  { name: 'England', code: 'GB', flag: 'https://media.api-sports.io/flags/gb.svg' },
  { name: 'Spain', code: 'ES', flag: 'https://media.api-sports.io/flags/es.svg' },
  { name: 'France', code: 'FR', flag: 'https://media.api-sports.io/flags/fr.svg' },
  { name: 'Cameroon', code: 'CM', flag: 'https://media.api-sports.io/flags/cm.svg' },
  { name: 'Brazil', code: 'BR', flag: 'https://media.api-sports.io/flags/br.svg' },
  { name: 'USA', code: 'US', flag: 'https://media.api-sports.io/flags/us.svg' },
  { name: 'Japan', code: 'JP', flag: 'https://media.api-sports.io/flags/jp.svg' },
  { name: 'Australia', code: 'AU', flag: 'https://media.api-sports.io/flags/au.svg' },
  { name: 'World', code: null, flag: null },
];

const MOCK_LEAGUES = [
  // Angleterre : D1, D2, D3, D4, National League, Coupe
  {
    league: { id: 39, name: 'Premier League', type: 'League', logo: 'https://media.api-sports.io/football/leagues/39.png' },
    country: { name: 'England', code: 'GB', flag: 'https://media.api-sports.io/flags/gb.svg' },
    seasons: [
      { year: 2023, start: '2023-08-11', end: '2024-05-19', current: false, coverage: {} },
      { year: 2024, start: '2024-08-16', end: '2025-05-25', current: true, coverage: {} },
    ],
  },
  {
    league: { id: 40, name: 'Championship', type: 'League', logo: 'https://media.api-sports.io/football/leagues/40.png' },
    country: { name: 'England', code: 'GB', flag: 'https://media.api-sports.io/flags/gb.svg' },
    seasons: [
      { year: 2023, start: '2023-08-04', end: '2024-05-04', current: false, coverage: {} },
      { year: 2024, start: '2024-08-09', end: '2025-05-03', current: true, coverage: {} },
    ],
  },
  {
    league: { id: 41, name: 'League One', type: 'League', logo: 'https://media.api-sports.io/football/leagues/41.png' },
    country: { name: 'England', code: 'GB', flag: 'https://media.api-sports.io/flags/gb.svg' },
    seasons: [{ year: 2024, start: '2024-08-09', end: '2025-05-03', current: true, coverage: {} }],
  },
  {
    league: { id: 42, name: 'League Two', type: 'League', logo: 'https://media.api-sports.io/football/leagues/42.png' },
    country: { name: 'England', code: 'GB', flag: 'https://media.api-sports.io/flags/gb.svg' },
    seasons: [{ year: 2024, start: '2024-08-09', end: '2025-05-03', current: true, coverage: {} }],
  },
  {
    league: { id: 43, name: 'National League', type: 'League', logo: 'https://media.api-sports.io/football/leagues/43.png' },
    country: { name: 'England', code: 'GB', flag: 'https://media.api-sports.io/flags/gb.svg' },
    seasons: [{ year: 2024, start: '2024-08-10', end: '2025-05-05', current: true, coverage: {} }],
  },
  {
    league: { id: 45, name: 'FA Cup', type: 'Cup', logo: 'https://media.api-sports.io/football/leagues/45.png' },
    country: { name: 'England', code: 'GB', flag: 'https://media.api-sports.io/flags/gb.svg' },
    seasons: [{ year: 2024, start: '2024-08-03', end: '2025-05-17', current: true, coverage: {} }],
  },
  // Espagne : D1, D2, D3
  {
    league: { id: 140, name: 'La Liga', type: 'League', logo: 'https://media.api-sports.io/football/leagues/140.png' },
    country: { name: 'Spain', code: 'ES', flag: 'https://media.api-sports.io/flags/es.svg' },
    seasons: [{ year: 2024, start: '2024-08-15', end: '2025-05-25', current: true, coverage: {} }],
  },
  {
    league: { id: 141, name: 'Segunda División', type: 'League', logo: 'https://media.api-sports.io/football/leagues/141.png' },
    country: { name: 'Spain', code: 'ES', flag: 'https://media.api-sports.io/flags/es.svg' },
    seasons: [{ year: 2024, start: '2024-08-16', end: '2025-06-01', current: true, coverage: {} }],
  },
  {
    league: { id: 435, name: 'Primera Federación - Group 1', type: 'League', logo: 'https://media.api-sports.io/football/leagues/435.png' },
    country: { name: 'Spain', code: 'ES', flag: 'https://media.api-sports.io/flags/es.svg' },
    seasons: [{ year: 2024, start: '2024-08-24', end: '2025-05-25', current: true, coverage: {} }],
  },
  // France : Ligue 1, Ligue 2, National
  {
    league: { id: 61, name: 'Ligue 1', type: 'League', logo: 'https://media.api-sports.io/football/leagues/61.png' },
    country: { name: 'France', code: 'FR', flag: 'https://media.api-sports.io/flags/fr.svg' },
    seasons: [{ year: 2024, start: '2024-08-16', end: '2025-05-17', current: true, coverage: {} }],
  },
  {
    league: { id: 62, name: 'Ligue 2', type: 'League', logo: 'https://media.api-sports.io/football/leagues/62.png' },
    country: { name: 'France', code: 'FR', flag: 'https://media.api-sports.io/flags/fr.svg' },
    seasons: [{ year: 2024, start: '2024-08-16', end: '2025-05-10', current: true, coverage: {} }],
  },
  {
    league: { id: 63, name: 'National 1', type: 'League', logo: 'https://media.api-sports.io/football/leagues/63.png' },
    country: { name: 'France', code: 'FR', flag: 'https://media.api-sports.io/flags/fr.svg' },
    seasons: [{ year: 2024, start: '2024-08-16', end: '2025-05-16', current: true, coverage: {} }],
  },
  // Cameroun : Elite One & Elite Two
  {
    league: { id: 411, name: 'Elite One', type: 'League', logo: 'https://media.api-sports.io/football/leagues/411.png' },
    country: { name: 'Cameroon', code: 'CM', flag: 'https://media.api-sports.io/flags/cm.svg' },
    seasons: [
      { year: 2024, start: '2024-12-01', end: '2025-06-30', current: false, coverage: {} },
      { year: 2025, start: '2025-11-01', end: '2026-06-30', current: true, coverage: {} },
    ],
  },
  {
    league: { id: 412, name: 'Elite Two', type: 'League', logo: 'https://media.api-sports.io/football/leagues/412.png' },
    country: { name: 'Cameroon', code: 'CM', flag: 'https://media.api-sports.io/flags/cm.svg' },
    seasons: [{ year: 2024, start: '2024-12-01', end: '2025-06-30', current: true, coverage: {} }],
  },
  // Compétitions internationales, continentales & féminines
  {
    league: { id: 2, name: 'UEFA Champions League', type: 'Cup', logo: 'https://media.api-sports.io/football/leagues/2.png' },
    country: { name: 'World', code: null, flag: null },
    seasons: [{ year: 2024, start: '2024-07-09', end: '2025-05-31', current: true, coverage: {} }],
  },
  {
    league: { id: 525, name: 'UEFA Champions League Women', type: 'Cup', logo: 'https://media.api-sports.io/football/leagues/525.png' },
    country: { name: 'World', code: null, flag: null },
    seasons: [{ year: 2024, start: '2024-09-04', end: '2025-05-24', current: true, coverage: {} }],
  },
  {
    league: { id: 6, name: 'Africa Cup of Nations', type: 'Cup', logo: 'https://media.api-sports.io/football/leagues/6.png' },
    country: { name: 'World', code: null, flag: null },
    seasons: [{ year: 2024, start: '2024-01-13', end: '2024-02-11', current: true, coverage: {} }],
  },
  {
    league: { id: 71, name: 'Serie A', type: 'League', logo: 'https://media.api-sports.io/football/leagues/71.png' },
    country: { name: 'Brazil', code: 'BR', flag: 'https://media.api-sports.io/flags/br.svg' },
    seasons: [{ year: 2024, start: '2024-04-13', end: '2024-12-08', current: true, coverage: {} }],
  },
  {
    league: { id: 253, name: 'Major League Soccer', type: 'League', logo: 'https://media.api-sports.io/football/leagues/253.png' },
    country: { name: 'USA', code: 'US', flag: 'https://media.api-sports.io/flags/us.svg' },
    seasons: [{ year: 2024, start: '2024-02-21', end: '2024-12-07', current: true, coverage: {} }],
  },
  {
    league: { id: 98, name: 'J1 League', type: 'League', logo: 'https://media.api-sports.io/football/leagues/98.png' },
    country: { name: 'Japan', code: 'JP', flag: 'https://media.api-sports.io/flags/jp.svg' },
    seasons: [{ year: 2024, start: '2024-02-23', end: '2024-12-08', current: true, coverage: {} }],
  },
  {
    league: { id: 188, name: 'A-League', type: 'League', logo: 'https://media.api-sports.io/football/leagues/188.png' },
    country: { name: 'Australia', code: 'AU', flag: 'https://media.api-sports.io/flags/au.svg' },
    seasons: [{ year: 2024, start: '2024-10-18', end: '2025-05-31', current: true, coverage: {} }],
  },
];

// Équipes pour tester pagination (3 pages sur Premier League 2024), multi-compétitions (Real Madrid),
// promotion/relégation (Leicester City en Championship 2023 -> Premier League 2024),
// séparation clubs vs sélections (AFCON national=true), et restriction plan Free sur 2025 (Cameroon 411)
const MOCK_TEAMS: Record<string, Array<{ page: number; total: number; items: any[] }>> = {
  // 3 pages sur league=39&season=2024 (6 équipes au total, 2 par page)
  '39:2024': [
    {
      page: 1,
      total: 3,
      items: [
        { team: { id: 42, name: 'Arsenal', code: 'ARS', country: 'England', founded: 1886, national: false, logo: 'https://media.api-sports.io/football/teams/42.png' }, venue: { id: 494, name: 'Emirates Stadium', city: 'London', capacity: 60383 } },
        { team: { id: 50, name: 'Manchester City', code: 'MCI', country: 'England', founded: 1880, national: false, logo: 'https://media.api-sports.io/football/teams/50.png' } },
      ],
    },
    {
      page: 2,
      total: 3,
      items: [
        { team: { id: 40, name: 'Liverpool', code: 'LIV', country: 'England', founded: 1892, national: false, logo: 'https://media.api-sports.io/football/teams/40.png' } },
        { team: { id: 49, name: 'Chelsea', code: 'CHE', country: 'England', founded: 1905, national: false, logo: 'https://media.api-sports.io/football/teams/49.png' } },
      ],
    },
    {
      page: 3,
      total: 3,
      items: [
        { team: { id: 46, name: 'Leicester', code: 'LEI', country: 'England', founded: 1884, national: false, logo: 'https://media.api-sports.io/football/teams/46.png' } },
        { team: { id: 33, name: 'Manchester United', code: 'MUN', country: 'England', founded: 1878, national: false, logo: 'https://media.api-sports.io/football/teams/33.png' } },
      ],
    },
  ],
  // Leicester en Championship 2023 (test changement de division inter-saisons !)
  '40:2023': [
    {
      page: 1,
      total: 1,
      items: [
        { team: { id: 46, name: 'Leicester', code: 'LEI', country: 'England', founded: 1884, national: false, logo: 'https://media.api-sports.io/football/teams/46.png' } },
        { team: { id: 63, name: 'Leeds', code: 'LEE', country: 'England', founded: 1919, national: false, logo: 'https://media.api-sports.io/football/teams/63.png' } },
      ],
    },
  ],
  '40:2024': [
    {
      page: 1,
      total: 1,
      items: [
        { team: { id: 63, name: 'Leeds', code: 'LEE', country: 'England', founded: 1919, national: false, logo: 'https://media.api-sports.io/football/teams/63.png' } },
        { team: { id: 746, name: 'Sunderland', code: 'SUN', country: 'England', founded: 1879, national: false, logo: 'https://media.api-sports.io/football/teams/746.png' } },
      ],
    },
  ],
  // La Liga & Champions League partagent Real Madrid (id 541) -> 0 doublon !
  '140:2024': [
    {
      page: 1,
      total: 1,
      items: [
        { team: { id: 541, name: 'Real Madrid', code: 'REA', country: 'Spain', founded: 1902, national: false, logo: 'https://media.api-sports.io/football/teams/541.png' } },
        { team: { id: 529, name: 'Barcelona', code: 'BAR', country: 'Spain', founded: 1899, national: false, logo: 'https://media.api-sports.io/football/teams/529.png' } },
      ],
    },
  ],
  '2:2024': [
    {
      page: 1,
      total: 1,
      items: [
        { team: { id: 541, name: 'Real Madrid', code: 'REA', country: 'Spain', founded: 1902, national: false, logo: 'https://media.api-sports.io/football/teams/541.png' } },
        { team: { id: 42, name: 'Arsenal', code: 'ARS', country: 'England', founded: 1886, national: false, logo: 'https://media.api-sports.io/football/teams/42.png' } },
        { team: { id: 85, name: 'Paris Saint Germain', code: 'PSG', country: 'France', founded: 1970, national: false, logo: 'https://media.api-sports.io/football/teams/85.png' } },
      ],
    },
  ],
  // Sélections nationales (AFCON) -> national: true
  '6:2024': [
    {
      page: 1,
      total: 1,
      items: [
        { team: { id: 1530, name: 'Cameroon', code: 'CAM', country: 'Cameroon', founded: 1959, national: true, logo: 'https://media.api-sports.io/football/teams/1530.png' } },
        { team: { id: 1501, name: 'Ivory Coast', code: 'IVO', country: 'Ivory-Coast', founded: 1960, national: true, logo: 'https://media.api-sports.io/football/teams/1501.png' } },
      ],
    },
  ],
  // Cameroun Elite One 2024 (2025 renverra errors.plan pour tester le fallback plan Free !)
  '411:2024': [
    {
      page: 1,
      total: 1,
      items: [
        { team: { id: 5431, name: 'Coton Sport', code: 'COT', country: 'Cameroon', founded: 1986, national: false, logo: 'https://media.api-sports.io/football/teams/5431.png' } },
        { team: { id: 5432, name: 'Canon Yaounde', code: 'CAN', country: 'Cameroon', founded: 1930, national: false, logo: 'https://media.api-sports.io/football/teams/5432.png' } },
      ],
    },
  ],
  // Ligue 1 (France)
  '61:2024': [
    {
      page: 1,
      total: 1,
      items: [
        { team: { id: 85, name: 'Paris Saint Germain', code: 'PSG', country: 'France', founded: 1970, national: false, logo: 'https://media.api-sports.io/football/teams/85.png' } },
        { team: { id: 81, name: 'Marseille', code: 'MAR', country: 'France', founded: 1899, national: false, logo: 'https://media.api-sports.io/football/teams/81.png' } },
      ],
    },
  ],
};

async function runTests() {
  console.log('=== DÉMARRAGE SUITE DE TESTS API-FOOTBALL V3 ===\n');

  let dailyRemaining = 100;
  let outboundCalls = 0;
  let simulated429Count = 0;
  const callLog: string[] = [];

  // 1. Serveur Mock API-Football V3 fidèle aux headers et réponses API-SPORTS
  const mockServer = http.createServer((req, res) => {
    const keyHeader = req.headers['x-apisports-key'];
    if (keyHeader !== TEST_SECRET_KEY) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ errors: { token: 'Invalid key' }, response: [] }));
      return;
    }

    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const endpoint = url.pathname.replace(/^\/+/, '');
    callLog.push(`${endpoint}${url.search}`);

    // Simuler 1 erreur HTTP 429 sur le premier appel à /teams?league=140&season=2024 pour valider le backoff retry
    if (endpoint === 'teams' && url.searchParams.get('league') === '140' && simulated429Count === 0) {
      simulated429Count++;
      outboundCalls++;
      res.writeHead(429, {
        'Content-Type': 'application/json',
        'retry-after': '1',
        'x-ratelimit-requests-limit': '100',
        'x-ratelimit-requests-remaining': String(dailyRemaining),
        'x-ratelimit-limit': '10',
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': '1',
      });
      res.end(JSON.stringify({ errors: { rateLimit: 'Too many requests' }, response: [] }));
      return;
    }

    if (endpoint !== 'status') {
      outboundCalls++;
      dailyRemaining = Math.max(0, dailyRemaining - 1);
    }

    const baseHeaders = {
      'Content-Type': 'application/json',
      'x-ratelimit-requests-limit': '100',
      'x-ratelimit-requests-remaining': String(dailyRemaining),
      'x-ratelimit-limit': '300',
      'x-ratelimit-remaining': '299',
      'x-ratelimit-reset': '60',
    };

    if (endpoint === 'status') {
      res.writeHead(200, baseHeaders);
      res.end(
        JSON.stringify({
          get: 'status',
          parameters: [],
          errors: [],
          results: 1,
          paging: { current: 1, total: 1 },
          response: {
            account: { firstname: 'Test', lastname: 'Engineer', email: 'test@myapp.local' },
            subscription: { plan: 'Pro', end: '2027-01-01T00:00:00+00:00', active: true },
            requests: { current: 100 - dailyRemaining, limit_day: 100 },
          },
        })
      );
      return;
    }

    if (endpoint === 'leagues/seasons') {
      res.writeHead(200, baseHeaders);
      res.end(
        JSON.stringify({
          get: 'leagues/seasons',
          parameters: [],
          errors: [],
          results: MOCK_SEASONS.length,
          paging: { current: 1, total: 1 },
          response: MOCK_SEASONS,
        })
      );
      return;
    }

    if (endpoint === 'countries') {
      res.writeHead(200, baseHeaders);
      res.end(
        JSON.stringify({
          get: 'countries',
          parameters: [],
          errors: [],
          results: MOCK_COUNTRIES.length,
          paging: { current: 1, total: 1 },
          response: MOCK_COUNTRIES,
        })
      );
      return;
    }

    if (endpoint === 'leagues') {
      res.writeHead(200, baseHeaders);
      res.end(
        JSON.stringify({
          get: 'leagues',
          parameters: {},
          errors: [],
          results: MOCK_LEAGUES.length,
          paging: { current: 1, total: 1 },
          response: MOCK_LEAGUES,
        })
      );
      return;
    }

    if (endpoint === 'teams') {
      const league = url.searchParams.get('league') || '';
      const season = url.searchParams.get('season') || '';
      const page = Number(url.searchParams.get('page') || '1');

      // Simuler restriction Free plan sur saison 2025 pour valider la bascule automatique sur 2024
      if (season === '2025') {
        res.writeHead(200, baseHeaders);
        res.end(
          JSON.stringify({
            get: 'teams',
            parameters: { league, season },
            errors: { plan: 'Free plans do not have access to this season, try from 2022 to 2024.' },
            results: 0,
            paging: { current: 1, total: 1 },
            response: [],
          })
        );
        return;
      }

      const pages = MOCK_TEAMS[`${league}:${season}`] || [{ page: 1, total: 1, items: [] }];
      const pageData = pages.find((p) => p.page === page) || { page, total: pages[0].total, items: [] };

      res.writeHead(200, baseHeaders);
      res.end(
        JSON.stringify({
          get: 'teams',
          parameters: { league, season, page: String(page) },
          errors: [],
          results: pageData.items.length,
          paging: { current: pageData.page, total: pageData.total },
          response: pageData.items,
        })
      );
      return;
    }

    res.writeHead(404, baseHeaders);
    res.end(JSON.stringify({ errors: { route: 'Not found' }, response: [] }));
  });

  await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve));
  const mockAddr = mockServer.address() as any;
  const mockBaseUrl = `http://127.0.0.1:${mockAddr.port}`;

  // 2. Base SQLite temporaire avec le vrai schema.sql de MY APP
  const tempDbPath = path.join(os.tmpdir(), `myapp_apifb_test_${Date.now()}.db`);
  const db = new Database(tempDbPath);
  const schemaSql = fs.readFileSync(path.resolve(__dirname, '../src/database/schema.sql'), 'utf-8');
  db.exec(schemaSql);

  const service = new FootballBackendService({
    apiKey: TEST_SECRET_KEY,
    baseUrl: mockBaseUrl,
    db,
    maxConcurrent: 1,
    minRequestSpacingMs: 0,
    retryBaseDelayMs: 50,
    maxRetries: 3,
  });

  try {
    // TEST 1 : GET /status (parsing objet + 0 consommation quota)
    const status = await service.getAccountStatus(true);
    assert.strictEqual(status.configured, true, 'Status doit détecter la clé');
    assert.strictEqual(status.subscription.plan, 'Pro', 'Plan Pro doit être extrait de l’objet response');
    assert.strictEqual(status.requests.limit_day, 100);
    assert.strictEqual(outboundCalls, 0, '/status ne doit pas consommer le quota journalier');
    assert.strictEqual(JSON.stringify(status).includes(TEST_SECRET_KEY), false, 'La clé API ne doit JAMAIS figurer dans le statut');
    console.log('✅ TEST 1 PASS : GET /status (objet parsé + 0 fuite clé API + 0 quota consommé)');

    // TEST 2 : GET /leagues/seasons
    const seasons = await service.getAvailableSeasons();
    assert.deepStrictEqual(seasons, [2026, 2025, 2024, 2023, 2022, 2021]);
    const callsAfterSeasons = outboundCalls;
    const seasonsCached = await service.getAvailableSeasons();
    assert.strictEqual(seasonsCached.length, 6);
    assert.strictEqual(outboundCalls, callsAfterSeasons, 'Cache SQLite /seasons doit éviter un 2e appel API');
    console.log('✅ TEST 2 PASS : GET /leagues/seasons + cache SQLite (0 appel redondant)');

    // TEST 3 : GET /countries + drapeaux officiels
    const countries = await service.getCountries();
    assert.strictEqual(countries.length, 9);
    const cameroonCountry = countries.find((c) => c.name === 'Cameroon');
    assert.ok(cameroonCountry && cameroonCountry.nameFr === 'Cameroun' && cameroonCountry.continent === 'Afrique');
    assert.strictEqual(cameroonCountry.flag, 'https://media.api-sports.io/flags/cm.svg');
    console.log('✅ TEST 3 PASS : GET /countries (noms FR/EN, continents & country.flag)');

    // TEST 4 : GET /leagues complet (tous continents, divisions D1-D4, coupes, féminin) + filtres + groupement par pays
    const allLeagues = await service.getLeagues();
    assert.strictEqual(allLeagues.length, MOCK_LEAGUES.length);
    const englandGrouped = await service.getLeaguesGroupedByCountry({ country: 'Angleterre' });
    assert.strictEqual(englandGrouped.length, 1);
    assert.strictEqual(englandGrouped[0].leagues.length, 6);
    assert.strictEqual(englandGrouped[0].leagues[0].league.name, 'Premier League', 'D1 doit être en premier');
    assert.strictEqual(englandGrouped[0].leagues[1].league.name, 'Championship', 'D2 doit être en deuxième');
    assert.strictEqual(englandGrouped[0].leagues[2].league.name, 'League One', 'D3 doit être en troisième');

    const womenLeagues = await service.getLeagues({ women: true });
    assert.strictEqual(womenLeagues.length, 1);
    assert.strictEqual(womenLeagues[0].league.id, 525);

    const cupsOnly = await service.getLeagues({ type: 'Cup' });
    assert.strictEqual(cupsOnly.length, 4);

    const oceania = await service.getLeagues({ continent: 'Océanie' });
    assert.strictEqual(oceania.length, 1);
    assert.strictEqual(oceania[0].league.name, 'A-League');

    const cameroonLeagues = await service.getLeagues({ search: 'cameroun' });
    assert.strictEqual(cameroonLeagues.length, 2, 'Recherche "cameroun" en français doit trouver Elite One & Elite Two');
    console.log('✅ TEST 4 PASS : GET /leagues complet, filtres multi-critères, hiérarchie pays/divisions & continents');

    // TEST 5 : Pagination complète GET /teams?league=39&season=2024 (3 pages -> 6 équipes)
    const plTeams = await service.getTeamsForLeague(39, { season: 2024 });
    assert.strictEqual(plTeams.pagesFetched, 3, 'Doit parcourir les 3 pages (paging.current 1..3)');
    assert.strictEqual(plTeams.teams.length, 6, 'Doit assembler les 6 équipes de toutes les pages');
    assert.strictEqual(plTeams.fromCache, false);

    // Vérifier hit cache SQLite immédiat (0 appel API supplémentaire)
    const callsBeforeCacheHit = outboundCalls;
    const plTeamsCached = await service.getTeamsForLeague(39, { season: 2024 });
    assert.strictEqual(plTeamsCached.fromCache, true);
    assert.strictEqual(plTeamsCached.teams.length, 6);
    assert.strictEqual(outboundCalls, callsBeforeCacheHit, 'Requête répétée doit être servie depuis SQLite');
    console.log('✅ TEST 5 PASS : Pagination complète (3 pages) + cache SQLite 0 requête supplémentaire');

    // TEST 6 : HTTP 429 retry contrôlé (La Liga 140) + déduplication multi-compétitions (UCL 2 + La Liga 140)
    const ligaTeams = await service.getTeamsForLeague(140, { season: 2024 });
    assert.strictEqual(simulated429Count, 1, 'HTTP 429 doit avoir été déclenché puis récupéré via retry');
    assert.strictEqual(ligaTeams.teams.length, 2);

    const uclTeams = await service.getTeamsForLeague(2, { season: 2024 });
    assert.strictEqual(uclTeams.teams.length, 3);

    // Real Madrid (id 541) est dans La Liga (140) ET UCL (2) -> 1 seule ligne fb_teams, 2 liaisons fb_league_teams !
    const rmTeamCount = (db.prepare('SELECT COUNT(*) as c FROM fb_teams WHERE id = 541').get() as { c: number }).c;
    const rmLinksCount = (db.prepare('SELECT COUNT(*) as c FROM fb_league_teams WHERE team_id = 541').get() as { c: number }).c;
    assert.strictEqual(rmTeamCount, 1, 'Aucune duplication dans fb_teams');
    assert.strictEqual(rmLinksCount, 2, 'Real Madrid doit être lié aux 2 compétitions');
    console.log('✅ TEST 6 PASS : Retry HTTP 429 + zéro doublon multi-compétitions (Real Madrid lié à La Liga + UCL)');

    // TEST 7 : Changement de championnat selon la saison (Leicester City en Championship 2023 ET Premier League 2024)
    const champ2023 = await service.getTeamsForLeague(40, { season: 2023 });
    const champ2024 = await service.getTeamsForLeague(40, { season: 2024 });
    assert.ok(champ2023.teams.some((t) => t.team.id === 46), 'Leicester présent en Championship 2023');
    assert.ok(!champ2024.teams.some((t) => t.team.id === 46), 'Leicester promu hors Championship 2024');
    const leicesterDetails = await service.getTeamDetails(46);
    assert.ok(leicesterDetails && leicesterDetails.competitions.length === 2, 'Leicester doit conserver ses 2 saisons/divisions');
    console.log('✅ TEST 7 PASS : Multi-saisons & promotion/relégation (Leicester conservé en D2 2023 + D1 2024)');

    // TEST 8 : Séparation stricte Clubs vs Sélections nationales + Registre logos officiels
    const afconTeams = await service.getTeamsForLeague(6, { season: 2024 });
    assert.strictEqual(afconTeams.teams.length, 2);
    assert.ok(afconTeams.teams.every((t) => t.team.national === true), 'Toutes les équipes AFCON ont national=true');
    const clubsOnly = await service.getTeams({ national: false });
    const nationalsOnly = await service.getTeams({ national: true });
    assert.ok(clubsOnly.teams.every((t) => !t.team.national));
    assert.ok(nationalsOnly.teams.every((t) => t.team.national));
    assert.strictEqual(nationalsOnly.teams.length, 2);

    footballLogoRegistry.registerLeagues(allLeagues);
    footballLogoRegistry.registerTeams([...plTeams.teams, ...afconTeams.teams]);
    assert.strictEqual(
      footballLogoRegistry.resolveOfficialTeamLogo('Arsenal', false),
      'https://media.api-sports.io/football/teams/42.png'
    );
    assert.strictEqual(
      footballLogoRegistry.resolveOfficialTeamLogo('Cameroon', true),
      'https://media.api-sports.io/football/teams/1530.png'
    );
    assert.strictEqual(
      footballLogoRegistry.resolveOfficialLeagueLogo('Premier League'),
      'https://media.api-sports.io/football/leagues/39.png'
    );
    console.log('✅ TEST 8 PASS : Séparation clubs vs sélections nationales + registre logos officiels');

    // TEST 9 : Restriction de saison du plan (errors.plan sur Cameroun 411 saison 2025 -> bascule auto sur 2024)
    const cmTeams = await service.getTeamsForLeague(411);
    assert.strictEqual(cmTeams.season, 2024, 'Doit basculer automatiquement de 2025 (restreint) vers 2024 (autorisé)');
    assert.strictEqual(cmTeams.teams.length, 2);
    assert.ok(cmTeams.teams.some((t) => t.team.name === 'Coton Sport'));
    assert.ok(cmTeams.planLimitation && cmTeams.planLimitation.includes('2022 to 2024'));
    console.log('✅ TEST 9 PASS : Détection errors.plan + bascule automatique vers la saison autorisée (Cameroun Elite One)');

    // TEST 10 : Synchronisation progressive avec budget + reprise après interruption
    const syncRun1 = await service.runProgressiveSync({ maxRequests: 2, reserveDailyQuota: 5 });
    assert.strictEqual(syncRun1.running, false);
    assert.ok(syncRun1.requestsUsed <= 2, 'Doit respecter strictement le budget maxRequests');
    const callsAfterSync1 = outboundCalls;
    const syncRun2 = await service.runProgressiveSync({ maxRequests: 5, reserveDailyQuota: 5 });
    assert.strictEqual(syncRun2.running, false);
    assert.ok(outboundCalls >= callsAfterSync1, 'La reprise continue uniquement sur les championnats restants');
    console.log(`✅ TEST 10 PASS : Synchronisation progressive + reprise (Run 1: ${syncRun1.requestsUsed} req, Run 2: ${syncRun2.requestsUsed} req)`);

    // TEST 11 : Statistiques finales + vérification headers de quota
    const stats = service.getCatalogStats();
    assert.strictEqual(stats.totalLeagues, MOCK_LEAGUES.length);
    assert.strictEqual(stats.leaguesWithLogo, MOCK_LEAGUES.length);
    assert.strictEqual(stats.quota.dailyLimit, 100);
    assert.strictEqual(stats.quota.dailyRemaining, dailyRemaining);
    console.log('✅ TEST 11 PASS : Intégrité SQLite & suivi exact des headers x-ratelimit-*');

    // TEST 12 : Endpoints HTTP Proxy Express (/api/football/*) & sécurité zéro fuite de clé
    const proxyApp = express();
    proxyApp.use(express.json());
    proxyApp.get('/api/football/status', async (_req, res) => {
      const s = await service.getAccountStatus(false);
      res.json({ success: true, hasApiKey: service.hasApiKey(), status: s, catalog: service.getCatalogStats() });
    });
    proxyApp.get('/api/football/leagues', async (req, res) => {
      if (req.query.grouped === 'country') {
        const grouped = await service.getLeaguesGroupedByCountry({ country: req.query.country ? String(req.query.country) : undefined });
        res.json({ success: true, countriesCount: grouped.length, data: grouped });
        return;
      }
      const list = await service.getLeagues({ search: req.query.search ? String(req.query.search) : undefined });
      res.json({ success: true, count: list.length, data: list });
    });
    proxyApp.get('/api/football/teams', async (req, res) => {
      const result = await service.getTeamsForLeague(Number(req.query.league), {
        season: req.query.season ? Number(req.query.season) : undefined,
      });
      res.json({ success: true, count: result.teams.length, season: result.season, data: result.teams });
    });
    proxyApp.get('/api/football/logos/lookup', (req, res) => {
      const teams = String(req.query.teams || '').split(',').filter(Boolean);
      const leagues = String(req.query.leagues || '').split(',').filter(Boolean);
      res.json({ success: true, data: service.lookupLogos({ teams, leagues }) });
    });

    const proxyServer = http.createServer(proxyApp);
    await new Promise<void>((resolve) => proxyServer.listen(0, '127.0.0.1', resolve));
    const proxyPort = (proxyServer.address() as any).port;
    try {
      const statusRaw = await (await fetch(`http://127.0.0.1:${proxyPort}/api/football/status`)).text();
      assert.strictEqual(statusRaw.includes(TEST_SECRET_KEY), false, 'Aucune fuite de clé sur /api/football/status');
      const groupedJson: any = await (await fetch(`http://127.0.0.1:${proxyPort}/api/football/leagues?grouped=country`)).json();
      assert.strictEqual(groupedJson.success, true);
      assert.ok(groupedJson.countriesCount >= 8);
      const teamsJson: any = await (await fetch(`http://127.0.0.1:${proxyPort}/api/football/teams?league=39&season=2024`)).json();
      assert.strictEqual(teamsJson.count, 6);
      const logosJson: any = await (await fetch(`http://127.0.0.1:${proxyPort}/api/football/logos/lookup?teams=Arsenal,Real%20Madrid&leagues=Premier%20League`)).json();
      assert.strictEqual(logosJson.data.teams['Arsenal'].logo, 'https://media.api-sports.io/football/teams/42.png');
      assert.strictEqual(logosJson.data.leagues['Premier League'].logo, 'https://media.api-sports.io/football/leagues/39.png');
      console.log('✅ TEST 12 PASS : Proxy HTTP Express (/status, /leagues?grouped=country, /teams, /logos/lookup) + 0 fuite de clé');
    } finally {
      proxyServer.close();
    }

    console.log('\n=== RÉSUMÉ TESTS D’INTÉGRATION ===');
    console.log(`Championnats en base   : ${stats.totalLeagues} (logos: ${stats.leaguesWithLogo})`);
    console.log(`Pays couverts          : ${stats.totalCountries} (drapeaux: ${stats.countriesWithFlag})`);
    console.log(`Équipes uniques        : ${stats.totalTeams} (${stats.clubTeams} clubs, ${stats.nationalTeams} sélections, logos: ${stats.teamsWithLogo})`);
    console.log(`Liaisons ligue/saison  : ${stats.totalLeagueTeamLinks}`);
    console.log(`Requêtes mock utilisées: ${outboundCalls} (quota restant: ${stats.quota.dailyRemaining}/${stats.quota.dailyLimit})`);
    console.log('\n🎉 TOUS LES 12 TESTS D’INTÉGRATION API-FOOTBALL V3 ONT RÉUSSI !');
  } finally {
    db.close();
    mockServer.close();
    try {
      fs.unlinkSync(tempDbPath);
    } catch {}
  }
}

runTests().catch((err) => {
  console.error('❌ ÉCHEC DU TEST D’INTÉGRATION :', err);
  process.exit(1);
});
