/**
 * Décodeur léger du snapshot compact du catalogue football ouvert (freeFootballCatalogSnapshot.json).
 * Permet à l'application mobile/web d'afficher instantanément tous les championnats, équipes
 * et logos officiels synchronisés (sans abonnement API-Football et même hors ligne).
 */

import rawSnapshot from './freeFootballCatalogSnapshot.json';
import type { ApiFootballLeagueItem, ApiFootballTeamItem } from '../services/apiFootballService';
import {
  getFrenchCountryName,
  resolveCompetitionContinent,
} from '../utils/footballGeo';

interface CompactLeagueRow {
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
}

interface CompactSnapshot {
  generatedAt: string;
  source: string;
  leagues: CompactLeagueRow[];
  teams: Record<string, [string, string, string, number, string]>;
  links: Record<string, { s: number; t: number[] }>;
}

const snapshot = rawSnapshot as unknown as CompactSnapshot;

let cachedLeagues: ApiFootballLeagueItem[] | null = null;
const cachedTeamsByLeague = new Map<number, { season: number; teams: ApiFootballTeamItem[] }>();

export function hasBundledOpenSnapshot(): boolean {
  return Array.isArray(snapshot?.leagues) && snapshot.leagues.length > 0;
}

export function getBundledSnapshotLeagues(): ApiFootballLeagueItem[] {
  if (cachedLeagues) return cachedLeagues;
  if (!hasBundledOpenSnapshot()) return [];

  cachedLeagues = snapshot.leagues.map((r) => {
    const countryName = r.c || 'World';
    const type = r.ty === 'C' ? 'Cup' : 'League';
    return {
      league: {
        id: r.i,
        name: r.n,
        type,
        logo: r.l || '',
      },
      country: {
        name: countryName,
        code: r.cc || null,
        flag: r.cf || null,
      },
      seasons: [
        {
          year: r.cs,
          start: `${r.cs}-08-01`,
          end: `${r.cs + 1}-05-31`,
          current: true,
          coverage: {},
        },
      ],
      meta: {
        continent: resolveCompetitionContinent(countryName, r.n),
        countryNameFr: getFrenchCountryName(countryName),
        isWomen: Boolean(r.w),
        isInternational: countryName.toLowerCase() === 'world' || countryName.toLowerCase() === 'international',
        divisionTier: r.dt,
        currentSeason: r.cs,
        latestSeason: r.cs,
        teamsCount: r.tc,
        teamsSyncedSeason: r.cs,
        teamsSyncedAt: snapshot.generatedAt || null,
      },
    };
  });

  return cachedLeagues;
}

export function getBundledSnapshotTeamsForLeague(
  leagueId: number
): { season: number; teams: ApiFootballTeamItem[] } | null {
  if (!hasBundledOpenSnapshot()) return null;
  if (cachedTeamsByLeague.has(leagueId)) {
    return cachedTeamsByLeague.get(leagueId)!;
  }

  const link = snapshot.links?.[String(leagueId)];
  if (!link || !Array.isArray(link.t) || link.t.length === 0) {
    return null;
  }

  const teams: ApiFootballTeamItem[] = [];
  for (const tid of link.t) {
    const tuple = snapshot.teams?.[String(tid)];
    if (!tuple) continue;
    teams.push({
      team: {
        id: tid,
        name: tuple[0],
        code: tuple[1] || null,
        country: tuple[2] || 'World',
        founded: null,
        national: Boolean(tuple[3]),
        logo: tuple[4] || '',
      },
      leagueContext: {
        leagueId,
        season: link.s,
      },
    });
  }

  const result = { season: link.s, teams };
  cachedTeamsByLeague.set(leagueId, result);
  return result;
}

export function getAllBundledSnapshotTeams(): ApiFootballTeamItem[] {
  if (!hasBundledOpenSnapshot()) return [];
  const list: ApiFootballTeamItem[] = [];
  for (const [idStr, tuple] of Object.entries(snapshot.teams || {})) {
    list.push({
      team: {
        id: Number(idStr),
        name: tuple[0],
        code: tuple[1] || null,
        country: tuple[2] || 'World',
        founded: null,
        national: Boolean(tuple[3]),
        logo: tuple[4] || '',
      },
    });
  }
  return list;
}
