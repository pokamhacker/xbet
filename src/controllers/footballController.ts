import { Request, Response } from 'express';
import { footballBackendService } from '../services/footballBackendService';

function convertFixtureToMatchEvent(fixture: any, customOdd?: number) {
  const statusShort = fixture?.fixture?.status?.short || '';
  const isLive = ['1H', '2H', 'HT', 'ET', 'P', 'LIVE', 'BT'].includes(statusShort);
  const isFinished = ['FT', 'AET', 'PEN'].includes(statusShort);

  const homeScore = fixture?.goals?.home ?? 0;
  const awayScore = fixture?.goals?.away ?? 0;
  const actualScore = `${homeScore}-${awayScore}`;

  const fixtureId = Number(fixture?.fixture?.id) || 0;
  const odd = customOdd || Math.round((1.65 + ((fixtureId % 200) / 100)) * 100) / 100;

  const matchDate = new Date(fixture?.fixture?.date || Date.now());
  const day = String(matchDate.getDate()).padStart(2, '0');
  const month = String(matchDate.getMonth() + 1).padStart(2, '0');
  const year = matchDate.getFullYear();
  const hours = String(matchDate.getHours()).padStart(2, '0');
  const mins = String(matchDate.getMinutes()).padStart(2, '0');
  const formattedDate = `${day}.${month}.${year} (${hours}:${mins})`;

  return {
    id: `apifb-${fixtureId}`,
    sport: 'Football',
    league: fixture?.league?.name || 'Football',
    tournamentName: fixture?.league?.name || 'Football',
    badge: fixture?.league?.logo || '',
    date: formattedDate,
    homeTeam: {
      name: fixture?.teams?.home?.name || 'Domicile',
      logo: fixture?.teams?.home?.logo || '',
    },
    awayTeam: {
      name: fixture?.teams?.away?.name || 'Extérieur',
      logo: fixture?.teams?.away?.logo || '',
    },
    prediction: `V1 (Victoire ${fixture?.teams?.home?.name || 'Domicile'})`,
    odd,
    status: isFinished ? (homeScore > awayScore ? 'Gain' : 'Perdu') : 'Accepté',
    isLive,
    actualScore,
    gameCategory: 'sports' as const,
  };
}

export const getFootballStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const status = await footballBackendService.getAccountStatus(forceRefresh);
    const catalog = footballBackendService.getCatalogStats();

    res.status(200).json({
      success: true,
      hasApiKey: footballBackendService.hasApiKey(),
      status: {
        requests: status.requests,
        subscription: status.subscription.plan,
        subscriptionDetails: status.subscription,
        account: status.account,
        provider: status.provider,
        quota: status.quota,
        planSeasonWindow: status.planSeasonWindow,
        sessionRequestsUsed: status.sessionRequestsUsed,
      },
      catalog,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      hasApiKey: footballBackendService.hasApiKey(),
      message: 'Erreur lors de la vérification du statut API-Football',
      error: error.message,
    });
  }
};

export const getSeasons = async (req: Request, res: Response): Promise<void> => {
  try {
    const refresh = req.query.refresh === 'true';
    const seasons = await footballBackendService.getAvailableSeasons(refresh);
    res.status(200).json({
      success: true,
      count: seasons.length,
      data: seasons,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des saisons',
      error: error.message,
    });
  }
};

export const getCountries = async (req: Request, res: Response): Promise<void> => {
  try {
    const refresh = req.query.refresh === 'true';
    const countries = await footballBackendService.getCountries(refresh);
    res.status(200).json({
      success: true,
      count: countries.length,
      data: countries,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des pays',
      error: error.message,
    });
  }
};

export const getLeagues = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      id,
      name,
      country,
      code,
      season,
      team,
      type,
      current,
      search,
      continent,
      women,
      grouped,
      refresh,
    } = req.query;

    const params = {
      id: id !== undefined && id !== '' ? Number(id) : undefined,
      name: name ? String(name) : undefined,
      country: country ? String(country) : undefined,
      code: code ? String(code) : undefined,
      season: season !== undefined && season !== '' ? Number(season) : undefined,
      team: team !== undefined && team !== '' ? Number(team) : undefined,
      type: type ? String(type) : undefined,
      current: current !== undefined && current !== '' ? String(current) === 'true' : undefined,
      search: search ? String(search) : undefined,
      continent: continent ? String(continent) : undefined,
      women: women !== undefined && women !== '' ? String(women) === 'true' : undefined,
      refresh: refresh === 'true',
    };

    if (grouped === 'country') {
      const countries = await footballBackendService.getLeaguesGroupedByCountry(params);
      const totalLeagues = countries.reduce((acc, c) => acc + c.leagueCount, 0);
      res.status(200).json({
        success: true,
        countriesCount: countries.length,
        count: totalLeagues,
        data: countries,
        quota: footballBackendService.getQuotaSnapshot(),
      });
      return;
    }

    const leagues = await footballBackendService.getLeagues(params);

    res.status(200).json({
      success: true,
      count: leagues.length,
      data: leagues,
      quota: footballBackendService.getQuotaSnapshot(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des championnats',
      error: error.message,
    });
  }
};

export const getLeagueDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const leagueId = Number(req.params.leagueId);
    if (!Number.isInteger(leagueId) || leagueId <= 0) {
      res.status(400).json({
        success: false,
        message: 'Paramètre leagueId invalide.',
      });
      return;
    }
    const season = req.query.season ? Number(req.query.season) : undefined;
    const details = await footballBackendService.getLeagueDetails(leagueId, season);
    if (!details) {
      res.status(404).json({
        success: false,
        message: `Championnat #${leagueId} introuvable.`,
      });
      return;
    }
    res.status(200).json({
      success: true,
      data: details,
      quota: footballBackendService.getQuotaSnapshot(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des détails du championnat',
      error: error.message,
    });
  }
};

export const getTeams = async (req: Request, res: Response): Promise<void> => {
  try {
    const { league, season, id, name, country, code, search, national, refresh } = req.query;

    if (!league && !id && !name && !country && !code && !search) {
      res.status(400).json({
        success: false,
        message: 'Fournissez au moins un filtre : "league", "id", "name", "country", "code" ou "search".',
      });
      return;
    }

    const numericLeague = league !== undefined && league !== '' ? Number(league) : undefined;
    if (league !== undefined && (!numericLeague || !Number.isInteger(numericLeague))) {
      res.status(400).json({
        success: false,
        message: 'Le paramètre "league" doit être un identifiant numérique API-Football valide.',
      });
      return;
    }

    const result = await footballBackendService.getTeams({
      league: numericLeague,
      season: season !== undefined && season !== '' ? Number(season) : undefined,
      id: id !== undefined && id !== '' ? Number(id) : undefined,
      name: name ? String(name) : undefined,
      country: country ? String(country) : undefined,
      code: code ? String(code) : undefined,
      search: search ? String(search) : undefined,
      national: national !== undefined && national !== '' ? String(national) === 'true' : undefined,
      refresh: refresh === 'true',
    });

    res.status(200).json({
      success: true,
      count: result.teams.length,
      season: result.season ?? null,
      availableSeasons: result.availableSeasons ?? [],
      fromCache: result.fromCache,
      pagesFetched: result.pagesFetched,
      planLimitation: result.planLimitation ?? null,
      data: result.teams,
      quota: footballBackendService.getQuotaSnapshot(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des équipes',
      error: error.message,
    });
  }
};

export const getTeamDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const teamId = Number(req.params.teamId);
    if (!Number.isInteger(teamId) || teamId <= 0) {
      res.status(400).json({
        success: false,
        message: 'Paramètre teamId invalide.',
      });
      return;
    }
    const details = await footballBackendService.getTeamDetails(teamId);
    if (!details) {
      res.status(404).json({
        success: false,
        message: `Équipe #${teamId} introuvable.`,
      });
      return;
    }
    res.status(200).json({
      success: true,
      data: details,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Erreur lors de la récupération des détails de l'équipe",
      error: error.message,
    });
  }
};

export const getSyncStatus = async (_req: Request, res: Response): Promise<void> => {
  try {
    res.status(200).json({
      success: true,
      hasApiKey: footballBackendService.hasApiKey(),
      progress: footballBackendService.getSyncProgress(),
      catalog: footballBackendService.getCatalogStats(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du statut de synchronisation',
      error: error.message,
    });
  }
};

export const triggerSync = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body || {};
    const wait = req.query.wait === 'true' || body.wait === true;
    const options = {
      maxRequests: body.maxRequests ? Math.min(Number(body.maxRequests), 500) : 40,
      reserveDailyQuota: body.reserveDailyQuota !== undefined ? Number(body.reserveDailyQuota) : 10,
      forceLeagues: Boolean(body.forceLeagues),
      countries: Array.isArray(body.countries) ? body.countries.map(String) : undefined,
      leagueIds: Array.isArray(body.leagueIds) ? body.leagueIds.map(Number).filter(Number.isInteger) : undefined,
      season: body.season ? Number(body.season) : undefined,
      includeHistoricalSeasons: Boolean(body.includeHistoricalSeasons),
    };

    if (wait) {
      const progress = await footballBackendService.runProgressiveSync(options);
      res.status(200).json({
        success: true,
        progress,
        catalog: footballBackendService.getCatalogStats(),
      });
      return;
    }

    // Lancement asynchrone non bloquant
    void footballBackendService.runProgressiveSync(options);
    res.status(202).json({
      success: true,
      message: 'Synchronisation progressive lancée en arrière-plan.',
      progress: footballBackendService.getSyncProgress(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors du lancement de la synchronisation',
      error: error.message,
    });
  }
};

export const lookupLogos = async (req: Request, res: Response): Promise<void> => {
  try {
    const teamsParam = req.query.teams ? String(req.query.teams).split(',').map((s) => s.trim()).filter(Boolean) : [];
    const leaguesParam = req.query.leagues ? String(req.query.leagues).split(',').map((s) => s.trim()).filter(Boolean) : [];
    const result = footballBackendService.lookupLogos({
      teams: teamsParam,
      leagues: leaguesParam,
    });
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la recherche de logos',
      error: error.message,
    });
  }
};

export const getLiveFixtures = async (req: Request, res: Response): Promise<void> => {
  try {
    const { league } = req.query;
    const fixtures = await footballBackendService.getLiveFixtures(league ? String(league) : undefined);
    const matchEvents = fixtures.map((f) => convertFixtureToMatchEvent(f));

    res.status(200).json({
      success: true,
      count: fixtures.length,
      fixtures,
      matchEvents,
      quota: footballBackendService.getQuotaSnapshot(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des matchs en direct',
      error: error.message,
    });
  }
};

export const getUpcomingFixtures = async (req: Request, res: Response): Promise<void> => {
  try {
    const { league, next, date, season } = req.query;
    const fixtures = await footballBackendService.getUpcomingFixtures({
      league: league ? String(league) : undefined,
      next: next ? Number(next) : 20,
      date: date ? String(date) : undefined,
      season: season ? Number(season) : undefined,
    });

    const matchEvents = fixtures.map((f) => convertFixtureToMatchEvent(f));

    res.status(200).json({
      success: true,
      count: fixtures.length,
      fixtures,
      matchEvents,
      quota: footballBackendService.getQuotaSnapshot(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des prochains matchs',
      error: error.message,
    });
  }
};

export const getOdds = async (req: Request, res: Response): Promise<void> => {
  try {
    const { fixtureId } = req.params;
    if (!fixtureId) {
      res.status(400).json({
        success: false,
        message: 'Le paramètre fixtureId est requis',
      });
      return;
    }

    const odds = await footballBackendService.getOddsForFixture(String(fixtureId));
    res.status(200).json({
      success: true,
      data: odds,
      quota: footballBackendService.getQuotaSnapshot(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des cotes',
      error: error.message,
    });
  }
};
