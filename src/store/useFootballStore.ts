import { create } from 'zustand';
import apiFootballService, {
  ApiFootballCountryGroup,
  ApiFootballCountryItem,
  ApiFootballLeagueItem,
  ApiFootballLeaguesQuery,
  ApiFootballTeamItem,
  ApiFootballFixtureItem,
  ApiFootballOddsItem,
  ApiFootballQuotaInfo,
} from '../services/apiFootballService';
import { MatchEvent } from '../types/bet';

export interface FootballStoreState {
  // Données catalogue
  seasons: number[];
  countries: ApiFootballCountryItem[];
  leagues: ApiFootballLeagueItem[];
  leaguesByCountry: ApiFootballCountryGroup[];
  selectedLeagueId: number | string | null;
  selectedSeason: number | null;
  availableSeasonsForLeague: number[];
  teams: ApiFootballTeamItem[];
  teamsByLeagueKey: Record<string, ApiFootballTeamItem[]>;

  // Données matchs & cotes
  liveFixtures: ApiFootballFixtureItem[];
  liveMatchEvents: MatchEvent[];
  upcomingFixtures: ApiFootballFixtureItem[];
  upcomingMatchEvents: MatchEvent[];
  activeOdds: Record<string, ApiFootballOddsItem>;

  // Statuts & États
  isLoadingLeagues: boolean;
  isLoadingTeams: boolean;
  isLoadingFixtures: boolean;
  error: string | null;
  hasApiKey: boolean;
  quota: ApiFootballQuotaInfo | null;
  catalogStats: any | null;
  accountStatus: {
    requests: { current: number; limit_day: number };
    subscription: string;
  } | null;

  // Actions
  setApiKey: (key: string) => void;
  checkStatus: (refresh?: boolean) => Promise<void>;
  fetchSeasons: (refresh?: boolean) => Promise<number[]>;
  fetchCountries: (refresh?: boolean) => Promise<ApiFootballCountryItem[]>;
  fetchLeagues: (params?: ApiFootballLeaguesQuery) => Promise<ApiFootballLeagueItem[]>;
  fetchLeaguesGroupedByCountry: (params?: ApiFootballLeaguesQuery) => Promise<ApiFootballCountryGroup[]>;
  fetchTeams: (leagueId: number | string, season?: number, options?: { refresh?: boolean; national?: boolean }) => Promise<ApiFootballTeamItem[]>;
  fetchLiveFixtures: (leagueId?: number | string) => Promise<MatchEvent[]>;
  fetchUpcomingFixtures: (options?: { league?: number | string; next?: number; date?: string }) => Promise<MatchEvent[]>;
  fetchOdds: (fixtureId: number | string) => Promise<ApiFootballOddsItem | null>;
  triggerSync: (options?: { maxRequests?: number; countries?: string[]; leagueIds?: number[] }) => Promise<void>;
  setSelectedLeagueId: (leagueId: number | string | null, season?: number) => void;
  setSelectedSeason: (season: number | null) => void;
  clearError: () => void;
}

export const useFootballStore = create<FootballStoreState>((set, get) => ({
  seasons: [],
  countries: [],
  leagues: [],
  leaguesByCountry: [],
  selectedLeagueId: null,
  selectedSeason: null,
  availableSeasonsForLeague: [],
  teams: [],
  teamsByLeagueKey: {},
  liveFixtures: [],
  liveMatchEvents: [],
  upcomingFixtures: [],
  upcomingMatchEvents: [],
  activeOdds: {},

  isLoadingLeagues: false,
  isLoadingTeams: false,
  isLoadingFixtures: false,
  error: null,
  hasApiKey: apiFootballService.hasApiKey(),
  quota: apiFootballService.getQuota(),
  catalogStats: null,
  accountStatus: null,

  setApiKey: (key: string) => {
    apiFootballService.setApiKey(key);
    set({ hasApiKey: apiFootballService.hasApiKey() });
    get().checkStatus(true);
  },

  checkStatus: async (refresh = false) => {
    try {
      const status = await apiFootballService.checkAccountStatus(refresh);
      set({
        accountStatus: {
          requests: status.requests,
          subscription: status.subscription,
        },
        hasApiKey: Boolean(status.hasApiKey),
        quota: status.quota || apiFootballService.getQuota(),
        catalogStats: status.catalog || null,
      });
    } catch (e: any) {
      set({ error: e.message });
    }
  },

  fetchSeasons: async (refresh = false) => {
    try {
      const seasons = await apiFootballService.getSeasons(refresh);
      set({ seasons });
      return seasons;
    } catch (e: any) {
      set({ error: e.message });
      return [];
    }
  },

  fetchCountries: async (refresh = false) => {
    try {
      const countries = await apiFootballService.getCountries(refresh);
      set({ countries });
      return countries;
    } catch (e: any) {
      set({ error: e.message });
      return [];
    }
  },

  fetchLeagues: async (params = {}) => {
    set({ isLoadingLeagues: true, error: null });
    try {
      const leagues = await apiFootballService.getLeagues(params);
      set({
        leagues,
        isLoadingLeagues: false,
        hasApiKey: apiFootballService.hasApiKey(),
        quota: apiFootballService.getQuota(),
      });
      return leagues;
    } catch (err: any) {
      set({ isLoadingLeagues: false, error: err.message });
      return [];
    }
  },

  fetchLeaguesGroupedByCountry: async (params = {}) => {
    set({ isLoadingLeagues: true, error: null });
    try {
      const grouped = await apiFootballService.getLeaguesGroupedByCountry(params);
      const flat = grouped.flatMap((g) => g.leagues);
      set({
        leaguesByCountry: grouped,
        leagues: flat,
        isLoadingLeagues: false,
        hasApiKey: apiFootballService.hasApiKey(),
        quota: apiFootballService.getQuota(),
      });
      return grouped;
    } catch (err: any) {
      set({ isLoadingLeagues: false, error: err.message });
      return [];
    }
  },

  fetchTeams: async (leagueId: number | string, season?: number, options = {}) => {
    set({ isLoadingTeams: true, error: null, selectedLeagueId: leagueId });
    try {
      const result = await apiFootballService.getTeamsDetailed(leagueId, {
        season,
        refresh: options.refresh,
        national: options.national,
      });
      const cacheKey = `${leagueId}::${result.season ?? 'auto'}`;
      set((state) => ({
        teams: result.teams,
        selectedSeason: result.season,
        availableSeasonsForLeague: result.availableSeasons,
        teamsByLeagueKey: {
          ...state.teamsByLeagueKey,
          [cacheKey]: result.teams,
        },
        isLoadingTeams: false,
        hasApiKey: apiFootballService.hasApiKey(),
        quota: apiFootballService.getQuota(),
      }));
      return result.teams;
    } catch (err: any) {
      set({ isLoadingTeams: false, error: err.message });
      return [];
    }
  },

  fetchLiveFixtures: async (leagueId?: number | string) => {
    set({ isLoadingFixtures: true, error: null });
    try {
      const fixtures = await apiFootballService.getLiveFixtures(leagueId);
      const matchEvents = fixtures.map((f) => apiFootballService.convertFixtureToMatchEvent(f));
      set({
        liveFixtures: fixtures,
        liveMatchEvents: matchEvents,
        isLoadingFixtures: false,
        hasApiKey: apiFootballService.hasApiKey(),
        quota: apiFootballService.getQuota(),
      });
      return matchEvents;
    } catch (err: any) {
      set({ isLoadingFixtures: false, error: err.message });
      return [];
    }
  },

  fetchUpcomingFixtures: async (options = {}) => {
    set({ isLoadingFixtures: true, error: null });
    try {
      const fixtures = await apiFootballService.getUpcomingFixtures(options);
      const matchEvents = fixtures.map((f) => apiFootballService.convertFixtureToMatchEvent(f));
      set({
        upcomingFixtures: fixtures,
        upcomingMatchEvents: matchEvents,
        isLoadingFixtures: false,
        hasApiKey: apiFootballService.hasApiKey(),
        quota: apiFootballService.getQuota(),
      });
      return matchEvents;
    } catch (err: any) {
      set({ isLoadingFixtures: false, error: err.message });
      return [];
    }
  },

  fetchOdds: async (fixtureId: number | string) => {
    try {
      const odds = await apiFootballService.getOddsForFixture(fixtureId);
      if (odds) {
        set((state) => ({
          activeOdds: {
            ...state.activeOdds,
            [String(fixtureId)]: odds,
          },
          quota: apiFootballService.getQuota(),
        }));
      }
      return odds;
    } catch {
      return null;
    }
  },

  triggerSync: async (options = {}) => {
    try {
      await apiFootballService.triggerProgressiveSync(options);
      await get().checkStatus(false);
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  setSelectedLeagueId: (leagueId: number | string | null, season?: number) => {
    set({ selectedLeagueId: leagueId, selectedSeason: season ?? null });
    if (leagueId) {
      get().fetchTeams(leagueId, season);
    }
  },

  setSelectedSeason: (season: number | null) => {
    set({ selectedSeason: season });
    const leagueId = get().selectedLeagueId;
    if (leagueId && season) {
      get().fetchTeams(leagueId, season);
    }
  },

  clearError: () => set({ error: null }),
}));

export default useFootballStore;
