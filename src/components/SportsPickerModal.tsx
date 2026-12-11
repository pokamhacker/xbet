import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
  Image,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { useBetStore } from '../store/useBetStore';
import { Colors } from '../theme/theme';
import { SPORTS_CATALOG, Competition, Team } from '../data/sportsCatalog';
import { isAfricanCountryName, resolveAfricanCountryLogo } from '../data/africanCountries';
import { TeamLogo } from './common/TeamLogo';
import { LeagueLogo } from './common/LeagueLogo';
import { useResponsive } from '../utils/responsive';
import { getTopSafeInset } from '../utils/systemTopBar';
import { SportsLeague, SportsTeam } from '../services/sportsApi';
import apiFootballService, {
  ApiFootballLeagueItem,
  ApiFootballTeamItem,
} from '../services/apiFootballService';
import { footballLogoRegistry } from '../services/footballLogoRegistry';
import {
  getBundledSnapshotLeagues,
  hasBundledOpenSnapshot,
} from '../data/openCatalogSnapshot';
import {
  FootballContinent,
  compareCountryDisplayOrder,
  getFallbackCountryFlag,
  getFrenchCountryName,
  inferDivisionTier,
  isWomenCompetition,
  normalizeGeoKey,
  resolveCompetitionContinent,
} from '../utils/footballGeo';

export type PickerCategoryTab =
  | 'Tous'
  | 'Par Pays'
  | 'Europe'
  | 'Afrique'
  | 'Amérique du Sud'
  | 'Amérique du Nord'
  | 'Amérique'
  | 'Asie'
  | 'Océanie'
  | 'International'
  | 'Féminin'
  | 'Coupes'
  | 'Football Réel'
  | 'FIFA'
  | 'Sélections'
  | 'Exotiques'
  | 'Fictifs / Cyber'
  | 'Personnalisés';

export interface EnrichedPickerCompetition extends Omit<SportsLeague, 'teams'> {
  teams: Array<Team | SportsTeam | EnrichedPickerTeam>;
  apiId?: number;
  countryFr?: string;
  countryCode?: string | null;
  countryFlag?: string | null;
  geoContinent?: FootballContinent;
  leagueType?: 'League' | 'Cup' | string;
  isWomen?: boolean;
  divisionTier?: number;
  seasons?: number[];
  currentSeason?: number | null;
  teamsCount?: number;
  isNew?: boolean;
  matchesCount?: number;
}

export interface EnrichedPickerTeam extends SportsTeam {
  apiTeamId?: number;
  national?: boolean;
  season?: number | null;
}

export interface SportsPickerModalProps {
  visible: boolean;
  mode: 'competition' | 'team';
  title?: string;
  filterCompetitionId?: string;
  selectedId?: string;
  initialCategoryTab?: PickerCategoryTab;
  onSelectCompetition?: (competition: Competition | SportsLeague | EnrichedPickerCompetition) => void;
  onSelectTeam?: (
    team: Team | SportsTeam | EnrichedPickerTeam,
    competition?: Competition | SportsLeague | EnrichedPickerCompetition
  ) => void;
  onClose: () => void;
}

/**
 * Affiche le drapeau officiel d'un pays (`country.flag` API-Football), avec repli PNG
 * pour React Native natif lorsque l'URL source est un SVG, et fallback discret sans image cassée.
 */
const CountryFlagIcon: React.FC<{
  flagUrl?: string | null;
  countryName?: string | null;
  countryCode?: string | null;
  size?: number;
}> = ({ flagUrl, countryName, countryCode, size = 16 }) => {
  const [failedStage, setFailedStage] = useState(0);

  useEffect(() => {
    setFailedStage(0);
  }, [flagUrl, countryName, countryCode]);

  const candidates = useMemo(() => {
    const list: string[] = [];
    const push = (u?: string | null) => {
      if (!u || typeof u !== 'string') return;
      const trimmed = u.trim();
      if (!trimmed || footballLogoRegistry.isUrlFailed(trimmed)) return;
      if (!list.includes(trimmed)) list.push(trimmed);
    };

    const pngFallback =
      getFallbackCountryFlag(countryName, countryCode) ||
      resolveAfricanCountryLogo(countryName || undefined);

    // Sur iOS/Android natif, RN Image ne rend pas les .svg directement : prioriser PNG équivalent
    if (Platform.OS !== 'web' && flagUrl?.toLowerCase().endsWith('.svg')) {
      push(pngFallback);
      push(flagUrl);
    } else {
      push(flagUrl);
      push(pngFallback);
    }
    return list;
  }, [flagUrl, countryName, countryCode]);

  const active = failedStage < candidates.length ? candidates[failedStage] : null;
  const height = Math.round(size * 0.72);

  if (!active) {
    return <Ionicons name="globe-outline" size={Math.max(12, size - 2)} color="#94A3B8" />;
  }

  return (
    <Image
      source={{ uri: active }}
      style={{ width: size, height, borderRadius: 2 }}
      resizeMode="cover"
      onError={() => {
        footballLogoRegistry.markUrlFailed(active);
        setFailedStage((prev) => prev + 1);
      }}
    />
  );
};

function mapGeoContinentToLegacy(c: FootballContinent): SportsLeague['continent'] {
  if (c === 'Europe') return 'Europe';
  if (c === 'Afrique') return 'Afrique';
  if (c === 'Amérique du Sud' || c === 'Amérique du Nord') return 'Amerique';
  if (c === 'Asie' || c === 'Océanie') return 'Asie';
  return 'International';
}

function mapApiLeagueToPicker(item: ApiFootballLeagueItem): EnrichedPickerCompetition {
  const countryName = item.country?.name || 'World';
  const countryFr = item.meta?.countryNameFr || getFrenchCountryName(countryName);
  const geoContinent =
    item.meta?.continent || resolveCompetitionContinent(countryName, item.league.name);
  const isWomen = item.meta?.isWomen ?? isWomenCompetition(item.league.name);
  const divisionTier =
    item.meta?.divisionTier ?? inferDivisionTier(item.league.name, item.league.type, item.league.id);
  const seasons = (item.seasons || [])
    .map((s) => Number(s.year))
    .filter((y) => Number.isInteger(y))
    .sort((a, b) => b - a);
  const currentSeasonObj = (item.seasons || []).find((s) => s.current);
  const currentSeason = item.meta?.currentSeason ?? currentSeasonObj?.year ?? seasons[0] ?? null;

  const isNationalComp =
    (countryName === 'World' || countryName === 'International') &&
    /(world cup|euro|nations league|africa cup|afcon|copa america|gold cup|asian cup|olympics|friendlies)/i.test(
      item.league.name
    );

  const category: SportsLeague['category'] = isNationalComp
    ? 'national'
    : divisionTier <= 1
    ? 'major'
    : divisionTier <= 4
    ? 'lower'
    : 'exotic';

  return {
    id: String(item.league.id),
    apiId: item.league.id,
    name: item.league.name,
    sport: 'Football',
    country: countryFr,
    countryFr,
    countryCode: item.country?.code || null,
    countryFlag:
      item.country?.flag ||
      footballLogoRegistry.resolveOfficialCountryFlag(countryName, item.country?.code),
    continent: mapGeoContinentToLegacy(geoContinent),
    geoContinent,
    leagueType: item.league.type || 'League',
    isWomen,
    divisionTier,
    seasons,
    currentSeason,
    badge: item.league.logo || '',
    logo: item.league.logo || '',
    teams: [],
    teamsCount: item.meta?.teamsCount || 0,
    category,
  };
}

export const SportsPickerModal: React.FC<SportsPickerModalProps> = ({
  visible,
  mode,
  title,
  filterCompetitionId,
  selectedId,
  initialCategoryTab,
  onSelectCompetition,
  onSelectTeam,
  onClose,
}) => {
  const { theme } = useThemeStore();
  const { customLeagues, customTeams } = useBetStore();
  const { modalSheetStyle, insets } = useResponsive();
  const modalTopInset = getTopSafeInset(insets.top);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<PickerCategoryTab>('Tous');
  const [useLeagueConstraint, setUseLeagueConstraint] = useState<boolean>(!!filterCompetitionId);
  const [expandedCountry, setExpandedCountry] = useState<string | null>(null);

  // États catalogue API-Football V3 (pré-hydraté instantanément depuis le snapshot embarqué : 0 ms)
  const [apiLeagues, setApiLeagues] = useState<EnrichedPickerCompetition[]>(() =>
    hasBundledOpenSnapshot() ? getBundledSnapshotLeagues().map(mapApiLeagueToPicker) : []
  );
  const [loadingLeagues, setLoadingLeagues] = useState<boolean>(false);
  const leaguesSyncedRef = useRef<boolean>(false);
  const [dynamicTeams, setDynamicTeams] = useState<EnrichedPickerTeam[]>([]);
  const [loadingTeams, setLoadingTeams] = useState<boolean>(false);
  const [requestedSeason, setRequestedSeason] = useState<number | undefined>(undefined);
  const [selectedSeason, setSelectedSeason] = useState<number | undefined>(undefined);
  const [availableSeasons, setAvailableSeasons] = useState<number[]>([]);
  const [teamPlanNote, setTeamPlanNote] = useState<string | null>(null);

  // Charger / rafraîchir le catalogue complet API-Football V3 dès l'ouverture sans jamais bloquer le spinner
  useEffect(() => {
    if (!visible) {
      setLoadingLeagues(false);
      return;
    }
    if (leaguesSyncedRef.current && apiLeagues.length > 0) {
      setLoadingLeagues(false);
      return;
    }

    let cancelled = false;
    // N'afficher le spinner que si aucun championnat n'est encore affiché
    if (apiLeagues.length === 0) {
      setLoadingLeagues(true);
    }

    apiFootballService
      .getLeagues()
      .then((fbLeagues) => {
        if (cancelled) return;
        leaguesSyncedRef.current = true;
        if (fbLeagues && fbLeagues.length > 0) {
          const mapped = fbLeagues.map(mapApiLeagueToPicker);
          setApiLeagues(mapped);
        }
        setLoadingLeagues(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadingLeagues(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible]);

  // Réinitialiser les états locaux à l'ouverture de la modale
  useEffect(() => {
    if (visible) {
      setSearchQuery('');
      setUseLeagueConstraint(!!filterCompetitionId);
      setActiveTab(initialCategoryTab || 'Tous');
      setExpandedCountry(null);
      setRequestedSeason(undefined);
      setSelectedSeason(undefined);
      setTeamPlanNote(null);
    }
  }, [visible, filterCompetitionId, initialCategoryTab]);

  // Compétition active résolue (API-Football en priorité, puis SPORTS_CATALOG, puis Custom)
  const constrainedCompetition = useMemo<EnrichedPickerCompetition | Competition | undefined>(() => {
    if (!filterCompetitionId) return undefined;
    const clean = filterCompetitionId.trim().toLowerCase();
    const fromApi = apiLeagues.find(
      (l) =>
        l.id.toLowerCase() === clean ||
        l.name.toLowerCase() === clean ||
        (l.apiId !== undefined && String(l.apiId) === clean)
    );
    if (fromApi) return fromApi;

    const fromCatalog = SPORTS_CATALOG.find(
      (c) => c.id.toLowerCase() === clean || c.name.toLowerCase() === clean
    );
    if (fromCatalog) return fromCatalog;

    const fromCustom = customLeagues.find(
      (cl) => cl.id.toLowerCase() === clean || cl.name.toLowerCase() === clean
    );
    if (fromCustom) {
      return {
        id: fromCustom.id,
        name: fromCustom.name,
        category: 'major',
        sport: fromCustom.sport || 'Football',
        country: fromCustom.country || 'Personnalisé',
        logo: fromCustom.logo || '',
        teams: [],
      };
    }
    return undefined;
  }, [filterCompetitionId, apiLeagues, customLeagues]);

  // Charge toutes les équipes de la ligue & saison sélectionnées via API-Football V3 (pagination complète)
  useEffect(() => {
    if (!visible || mode !== 'team') {
      setLoadingTeams(false);
      return;
    }

    const targetLeague =
      filterCompetitionId ||
      (selectedId && !selectedId.startsWith('team-') ? selectedId : undefined);

    if (!targetLeague) {
      setDynamicTeams([]);
      setLoadingTeams(false);
      return;
    }

    // Ne pas appeler API-Football pour les ligues FIFA eSport ou Custom créées localement
    const targetLower = targetLeague.toLowerCase();
    if (
      targetLower.startsWith('custo-') ||
      targetLower.includes('fifa') ||
      targetLower.includes('fc2') ||
      (constrainedCompetition as any)?.category === 'fifa'
    ) {
      setDynamicTeams([]);
      setAvailableSeasons([]);
      setLoadingTeams(false);
      return;
    }

    const matchedApi = apiLeagues.find(
      (l) => l.id === targetLeague || l.name.toLowerCase() === targetLower
    );
    const matchedCatalog = SPORTS_CATALOG.find(
      (c) => c.id === targetLeague || c.name.toLowerCase() === targetLower
    );
    const leagueName = matchedApi?.name || matchedCatalog?.name || targetLeague;
    const countryHint = matchedApi?.country || matchedCatalog?.country;
    const resolvedNumericId =
      matchedApi?.apiId ??
      footballLogoRegistry.resolveApiLeagueId(targetLeague, leagueName, countryHint);

    let cancelled = false;
    setLoadingTeams(true);
    setTeamPlanNote(null);

    apiFootballService
      .getTeamsDetailed(resolvedNumericId ?? targetLeague, {
        season: requestedSeason,
        countryHint,
      })
      .then((res) => {
        if (cancelled) return;
        const mapped: EnrichedPickerTeam[] = (res.teams || []).map((item: ApiFootballTeamItem) => ({
          id: `team-${item.team.id}`,
          apiTeamId: item.team.id,
          name: item.team.name,
          shortName: item.team.code || undefined,
          badge: item.team.logo || '',
          logo: item.team.logo || '',
          country: item.team.country || undefined,
          national: Boolean(item.team.national),
          season: res.season,
          leagueId: String(resolvedNumericId ?? targetLeague),
          leagueName,
        }));
        setDynamicTeams(mapped);
        if (res.availableSeasons && res.availableSeasons.length > 0) {
          setAvailableSeasons(res.availableSeasons);
        } else if (matchedApi?.seasons && matchedApi.seasons.length > 0) {
          setAvailableSeasons(matchedApi.seasons);
        }
        if (res.season) {
          setSelectedSeason(res.season);
        }
        setTeamPlanNote(res.planLimitation);
        setLoadingTeams(false);
      })
      .catch(() => {
        if (!cancelled) {
          setDynamicTeams([]);
          setLoadingTeams(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, mode, filterCompetitionId, selectedId, requestedSeason, apiLeagues, constrainedCompetition]);

  // Onglets de navigation couvrant toutes les zones géographiques & types demandés
  const tabs: PickerCategoryTab[] = useMemo(
    () =>
      mode === 'competition'
        ? [
            'Tous',
            'Par Pays',
            'Europe',
            'Afrique',
            'Amérique du Sud',
            'Amérique du Nord',
            'Asie',
            'Océanie',
            'International',
            'Féminin',
            'Coupes',
            'Sélections',
            'FIFA',
            'Personnalisés',
          ]
        : [
            'Tous',
            'Europe',
            'Afrique',
            'Amérique du Sud',
            'Amérique du Nord',
            'Asie',
            'Océanie',
            'Sélections',
            'FIFA',
            'Personnalisés',
          ],
    [mode]
  );

  // Fusion intelligente : catalogue API-Football V3 EN PRIORITÉ + compléments FIFA / Custom / fallback local
  const combinedCompetitions = useMemo<EnrichedPickerCompetition[]>(() => {
    const list: EnrichedPickerCompetition[] = [];
    const seenApiIds = new Set<number>();
    const seenCountryNameKeys = new Set<string>();

    // 1. Ligues personnalisées créées dans le Studio en tête si présentes
    for (const cl of customLeagues) {
      const cTeams: Team[] = customTeams
        .filter((ct) => ct.leagueId === cl.id)
        .map((ct) => ({
          id: ct.id,
          name: ct.name,
          shortName: ct.shortName,
          logo: ct.logo || '',
          country: ct.country || cl.country,
          leagueId: cl.id,
        }));

      const geoCont = resolveCompetitionContinent(cl.country, cl.name);
      list.push({
        id: cl.id,
        name: cl.name,
        category: 'custom' as any,
        sport: cl.sport || 'Football',
        country: cl.country || 'Personnalisé',
        countryFr: cl.country || 'Personnalisé',
        geoContinent: geoCont,
        continent: mapGeoContinentToLegacy(geoCont),
        badge: cl.logo || '',
        logo: cl.logo || '',
        teams: cTeams,
        teamsCount: cTeams.length,
        divisionTier: 0,
      });
    }

    // 2. Catalogue complet API-Football V3 (TOUTES divisions, coupes, continents, féminin)
    for (const al of apiLeagues) {
      if (al.apiId) seenApiIds.add(al.apiId);
      const ck = `${normalizeGeoKey(al.countryFr || al.country)}::${normalizeGeoKey(al.name)}`;
      seenCountryNameKeys.add(ck);
      list.push(al);
    }

    // 3. Compléter avec FIFA / Cyber / entrées locales absentes du flux API (sans dupliquer!)
    for (const sc of SPORTS_CATALOG) {
      const isFifaOrCyber = sc.category === 'fifa' || sc.category === 'cybersport';
      const idMatch = sc.logo?.match(/leagues\/(\d+)\.png/);
      const scApiId = idMatch ? parseInt(idMatch[1], 10) : undefined;
      if (!isFifaOrCyber && scApiId && seenApiIds.has(scApiId)) continue;

      const scCountryFr = getFrenchCountryName(sc.country);
      const ck = `${normalizeGeoKey(scCountryFr)}::${normalizeGeoKey(sc.name)}`;
      if (!isFifaOrCyber && seenCountryNameKeys.has(ck)) continue;

      const geoCont = resolveCompetitionContinent(sc.country, sc.name);
      list.push({
        id: sc.id,
        apiId: scApiId,
        name: sc.name,
        sport: sc.sport,
        country: scCountryFr,
        countryFr: scCountryFr,
        countryFlag: footballLogoRegistry.resolveOfficialCountryFlag(sc.country),
        continent: sc.continent || mapGeoContinentToLegacy(geoCont),
        geoContinent: geoCont,
        leagueType: /cup|coupe|copa|coppa|pokal/i.test(sc.name) ? 'Cup' : 'League',
        isWomen: isWomenCompetition(sc.name),
        divisionTier: isFifaOrCyber ? 5 : inferDivisionTier(sc.name, 'League', scApiId),
        badge: sc.logo,
        logo: sc.logo,
        teams: sc.teams,
        teamsCount: sc.teams?.length || 0,
        category: sc.category,
        matchesCount: sc.matchesCount,
        isNew: sc.isNew,
      });
    }

    return list;
  }, [apiLeagues, customLeagues, customTeams]);

  const matchesCategoryTab = useCallback(
    (comp: EnrichedPickerCompetition, tab: PickerCategoryTab): boolean => {
      if (tab === 'Tous' || tab === 'Par Pays') return true;
      const geo = comp.geoContinent || resolveCompetitionContinent(comp.country, comp.name);
      const isFifa = comp.category === 'fifa' || comp.name.startsWith('FIFA') || comp.name.startsWith('FC ');
      const isCustom = (comp as any).category === 'custom' || comp.id.startsWith('custo-');

      switch (tab) {
        case 'Europe':
          return !isFifa && geo === 'Europe';
        case 'Afrique':
          return !isFifa && (geo === 'Afrique' || isAfricanCountryName(comp.country));
        case 'Amérique du Sud':
          return !isFifa && geo === 'Amérique du Sud';
        case 'Amérique du Nord':
          return !isFifa && geo === 'Amérique du Nord';
        case 'Amérique':
          return !isFifa && (geo === 'Amérique du Sud' || geo === 'Amérique du Nord');
        case 'Asie':
          return !isFifa && geo === 'Asie';
        case 'Océanie':
          return !isFifa && geo === 'Océanie';
        case 'International':
          return !isFifa && geo === 'International';
        case 'Féminin':
          return Boolean(comp.isWomen || isWomenCompetition(comp.name));
        case 'Coupes':
          return !isFifa && String(comp.leagueType || '').toLowerCase() === 'cup';
        case 'Sélections':
          return comp.category === 'national';
        case 'FIFA':
          return isFifa;
        case 'Football Réel':
          return !isFifa && !isCustom && comp.category !== 'cybersport';
        case 'Exotiques':
          return comp.category === 'exotic';
        case 'Fictifs / Cyber':
          return comp.category === 'cybersport';
        case 'Personnalisés':
          return isCustom;
        default:
          return true;
      }
    },
    []
  );

  // Liste plate des compétitions filtrées
  const filteredCompetitions = useMemo(() => {
    if (mode !== 'competition') return [];
    let list = combinedCompetitions.filter((c) => matchesCategoryTab(c, activeTab));

    if (searchQuery.trim() !== '') {
      const q = normalizeGeoKey(searchQuery);
      list = list.filter(
        (c) =>
          normalizeGeoKey(c.name).includes(q) ||
          normalizeGeoKey(c.country).includes(q) ||
          normalizeGeoKey(c.countryFr).includes(q) ||
          normalizeGeoKey(c.geoContinent).includes(q) ||
          (c.teams && c.teams.some((t) => normalizeGeoKey(t.name).includes(q)))
      );
    }

    return list;
  }, [mode, activeTab, searchQuery, combinedCompetitions, matchesCategoryTab]);

  // Organisation hiérarchique par PAYS -> CHAMPIONNATS (D1, D2, D3, Coupes, Féminin, ...)
  const groupedByCountry = useMemo(() => {
    if (mode !== 'competition' || activeTab !== 'Par Pays') return [];

    const map = new Map<
      string,
      {
        countryKey: string;
        countryDisplay: string;
        countryCode?: string | null;
        flagUrl?: string | null;
        continent: FootballContinent;
        leagues: EnrichedPickerCompetition[];
      }
    >();

    for (const comp of filteredCompetitions) {
      if (comp.category === 'fifa' || comp.category === 'cybersport') continue;
      const cDisplay = comp.countryFr || comp.country || 'International';
      const cKey = normalizeGeoKey(cDisplay);
      let g = map.get(cKey);
      if (!g) {
        g = {
          countryKey: cKey,
          countryDisplay: cDisplay,
          countryCode: comp.countryCode,
          flagUrl: comp.countryFlag || footballLogoRegistry.resolveOfficialCountryFlag(cDisplay, comp.countryCode),
          continent: comp.geoContinent || resolveCompetitionContinent(cDisplay, ''),
          leagues: [],
        };
        map.set(cKey, g);
      }
      if (!g.flagUrl && comp.countryFlag) g.flagUrl = comp.countryFlag;
      g.leagues.push(comp);
    }

    const groups = Array.from(map.values()).map((g) => {
      g.leagues.sort((a, b) => {
        const tierDiff = (a.divisionTier ?? 50) - (b.divisionTier ?? 50);
        if (tierDiff !== 0) return tierDiff;
        return a.name.localeCompare(b.name, 'fr');
      });
      return g;
    });

    groups.sort((a, b) => compareCountryDisplayOrder(a.countryDisplay, b.countryDisplay));
    return groups;
  }, [mode, activeTab, filteredCompetitions]);

  // Liste des équipes filtrées (API-Football en priorité absolue, sans mélange clubs/sélections ni doublon)
  const filteredTeams = useMemo(() => {
    if (mode !== 'team') return [];

    let allTeamEntries: { team: Team | SportsTeam | EnrichedPickerTeam; comp: Competition | SportsLeague | EnrichedPickerCompetition }[] = [];

    // 1. Équipes API-Football V3 complètes de la ligue sélectionnée (toutes pages)
    if (dynamicTeams.length > 0) {
      const parentComp: EnrichedPickerCompetition = (constrainedCompetition as EnrichedPickerCompetition) || {
        id: filterCompetitionId || 'api-league',
        name: filterCompetitionId || 'Championnat',
        sport: 'Football',
        badge: '',
        logo: '',
        teams: [],
      };
      for (const t of dynamicTeams) {
        allTeamEntries.push({ team: t, comp: parentComp });
      }
    }

    // 2. Équipes personnalisées créées dans le Studio
    for (const ct of customTeams) {
      const parentComp = customLeagues.find((cl) => cl.id === ct.leagueId);
      const compObj: EnrichedPickerCompetition = {
        id: ct.leagueId,
        name: parentComp ? parentComp.name : 'Championnat personnalisé',
        category: 'custom' as any,
        sport: parentComp?.sport || 'Football',
        country: parentComp?.country || 'Personnalisé',
        badge: parentComp?.logo || '',
        logo: parentComp?.logo || '',
        teams: [],
      };
      allTeamEntries.push({
        team: {
          id: ct.id,
          name: ct.name,
          shortName: ct.shortName,
          logo: ct.logo || '',
          country: ct.country,
          leagueId: ct.leagueId,
        },
        comp: compObj,
      });
    }

    // 3. Complément catalogue local uniquement si non restreint OU si aucune équipe API n'a été trouvée
    if (!useLeagueConstraint || dynamicTeams.length === 0) {
      for (const comp of SPORTS_CATALOG) {
        for (const team of comp.teams) {
          allTeamEntries.push({ team, comp });
        }
      }
    }

    // Restriction à la ligue active
    if (useLeagueConstraint && filterCompetitionId) {
      const cleanFilter = filterCompetitionId.trim().toLowerCase();
      const normFilter = cleanFilter.replace(/[^a-z0-9]/g, '');
      const isFifaFilter = cleanFilter.includes('fifa') || cleanFilter.includes('fc2') || cleanFilter.startsWith('fc ');
      const constrainedApiId = (constrainedCompetition as EnrichedPickerCompetition)?.apiId;

      allTeamEntries = allTeamEntries.filter((e) => {
        const compId = String(e.comp.id || '').toLowerCase();
        const compName = String(e.comp.name || '').toLowerCase();
        const compApiId = (e.comp as EnrichedPickerCompetition).apiId;
        const teamLeagueId = String((e.team as any).leagueId || '').toLowerCase();

        if (constrainedApiId && (compApiId === constrainedApiId || teamLeagueId === String(constrainedApiId))) {
          return true;
        }
        if (compId === cleanFilter || compName === cleanFilter || teamLeagueId === cleanFilter) {
          return true;
        }
        const normCompId = compId.replace(/[^a-z0-9]/g, '');
        const normCompName = compName.replace(/[^a-z0-9]/g, '');
        const isCompFifa = e.comp.category === 'fifa' || compId.includes('fifa') || compId.includes('fc2');
        return (
          normFilter.length >= 4 &&
          isCompFifa === isFifaFilter &&
          (normCompId === normFilter ||
            normCompName === normFilter ||
            normCompName.includes(normFilter) ||
            normFilter.includes(normCompName))
        );
      });
    }

    // Filtre par Onglet de Catégorie
    if (activeTab !== 'Tous') {
      allTeamEntries = allTeamEntries.filter((e) => {
        const isNat = Boolean((e.team as EnrichedPickerTeam).national || e.comp.category === 'national');
        if (activeTab === 'Sélections') return isNat;
        const enrichedComp: EnrichedPickerCompetition = {
          ...(e.comp as any),
          geoContinent:
            (e.comp as EnrichedPickerCompetition).geoContinent ||
            resolveCompetitionContinent(e.comp.country || e.team.country, e.comp.name),
        };
        return matchesCategoryTab(enrichedComp, activeTab);
      });
    }

    // Filtre recherche texte
    if (searchQuery.trim() !== '') {
      const q = normalizeGeoKey(searchQuery);
      allTeamEntries = allTeamEntries.filter(
        (e) =>
          normalizeGeoKey(e.team.name).includes(q) ||
          normalizeGeoKey(e.team.shortName).includes(q) ||
          normalizeGeoKey(e.team.country).includes(q) ||
          normalizeGeoKey(e.comp.name).includes(q)
      );
    }

    // Déduplication propre par identifiant unique API-Football (ou nom + statut national pour les équipes locales)
    // Ne mélange JAMAIS clubs et équipes nationales !
    const seenKeys = new Set<string>();
    const deduplicated: typeof allTeamEntries = [];
    for (const entry of allTeamEntries) {
      const apiTeamId = (entry.team as EnrichedPickerTeam).apiTeamId;
      const isNat = Boolean((entry.team as EnrichedPickerTeam).national || entry.comp.category === 'national');
      const key = apiTeamId
        ? `id:${apiTeamId}`
        : `name:${normalizeGeoKey(entry.team.name)}::nat:${isNat ? 1 : 0}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        deduplicated.push(entry);
      }
    }

    return deduplicated;
  }, [
    mode,
    activeTab,
    searchQuery,
    useLeagueConstraint,
    filterCompetitionId,
    dynamicTeams,
    constrainedCompetition,
    customTeams,
    customLeagues,
    matchesCategoryTab,
  ]);

  const handleSelectComp = useCallback(
    (item: EnrichedPickerCompetition) => {
      if (onSelectCompetition) onSelectCompetition(item);
      // Préchargement non bloquant des équipes via API-Football V3 (respecte le cache SQLite + AsyncStorage)
      if (item.apiId) {
        apiFootballService.getTeamsDetailed(item.apiId, { season: item.currentSeason ?? undefined }).catch(() => {});
      }
      onClose();
    },
    [onSelectCompetition, onClose]
  );

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.modalOverlay, { paddingTop: modalTopInset }]}>
        <View
          style={[
            styles.sheetContainer,
            modalSheetStyle,
            {
              backgroundColor: theme.cardBackground,
            },
          ]}
        >
          {/* Header avec Poignée & Titre */}
          <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sheetTitle, { color: theme.textPrimary }]}>
                {title || (mode === 'competition' ? 'Sélectionner un championnat' : 'Choisir une équipe')}
              </Text>
              <Text style={[styles.sheetSubtitle, { color: theme.textSecondary }]}>
                {mode === 'competition'
                  ? activeTab === 'Par Pays'
                    ? `${groupedByCountry.length} pays • ${filteredCompetitions.length} compétitions`
                    : `${filteredCompetitions.length} compétitions disponibles`
                  : `${filteredTeams.length} équipes référencées${selectedSeason ? ` • Saison ${selectedSeason}` : ''}`}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Restricteur de Ligue si actif */}
          {mode === 'team' && constrainedCompetition && (
            <View
              style={[
                styles.leagueConstraintBar,
                { backgroundColor: theme.primarySoft || (theme.isDark ? '#2A2E39' : '#EFF6FF') },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                <Ionicons name="filter" size={15} color={theme.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.constraintText, { color: theme.primary }]} numberOfLines={1}>
                  {useLeagueConstraint
                    ? `Filtré sur : ${constrainedCompetition.name}`
                    : 'Toutes les ligues affichées'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setUseLeagueConstraint(!useLeagueConstraint)}
                style={[styles.toggleConstraintBtn, { borderColor: theme.primary }]}
              >
                <Text style={[styles.toggleConstraintText, { color: theme.primary }]}>
                  {useLeagueConstraint ? 'Tout afficher' : 'Restreindre'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Sélecteur de Saison pour les équipes d'une ligue API-Football */}
          {mode === 'team' && useLeagueConstraint && availableSeasons.length > 1 && (
            <View style={styles.seasonBarWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.seasonBarContent}
              >
                <Text style={[styles.seasonLabel, { color: theme.textSecondary }]}>Saison :</Text>
                {availableSeasons.slice(0, 8).map((yr) => {
                  const isActive = selectedSeason === yr;
                  return (
                    <TouchableOpacity
                      key={yr}
                      onPress={() => {
                        setSelectedSeason(yr);
                        setRequestedSeason(yr);
                      }}
                      style={[
                        styles.seasonChip,
                        isActive
                          ? { backgroundColor: theme.primary, borderColor: theme.primary }
                          : {
                              backgroundColor: theme.isDark ? '#1E2430' : '#F1F5F9',
                              borderColor: theme.isDark ? '#334155' : '#CBD5E1',
                            },
                      ]}
                    >
                      <Text
                        style={[
                          styles.seasonChipText,
                          { color: isActive ? '#FFFFFF' : theme.textSecondary },
                        ]}
                      >
                        {yr}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {mode === 'team' && teamPlanNote && (
            <View style={styles.planNoteWrap}>
              <Ionicons name="information-circle-outline" size={14} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.planNoteText} numberOfLines={2}>
                {teamPlanNote}
              </Text>
            </View>
          )}

          {/* Barre de Recherche Instantanée */}
          <View
            style={[
              styles.searchBarWrap,
              {
                backgroundColor: theme.isDark ? '#181A20' : '#F1F5F9',
                borderColor: theme.isDark ? '#2A2E39' : '#E2E8F0',
              },
            ]}
          >
            <Ionicons name="search" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
            <TextInput
              style={[styles.searchInput, { color: theme.isDark ? '#FFFFFF' : '#0F172A' }]}
              placeholder={
                mode === 'competition'
                  ? 'Rechercher un championnat, pays (ex: Cameroun, Angleterre)...'
                  : 'Rechercher une équipe, sigle (ex: RMA)...'
              }
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          {/* Onglets de Catégories & Continents */}
          <View style={styles.tabsScrollWrap}>
            <FlatList
              horizontal
              data={tabs}
              keyExtractor={(item) => item}
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={styles.tabsContainer}
              renderItem={({ item }) => {
                const isActive = activeTab === item;
                return (
                  <TouchableOpacity
                    style={[
                      styles.tabBadge,
                      isActive && { backgroundColor: theme.primary, borderColor: theme.primary },
                      !isActive && {
                        backgroundColor: theme.isDark ? '#2A2E39' : '#F8FAFC',
                        borderColor: theme.isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                    onPress={() => setActiveTab(item)}
                  >
                    {item === 'FIFA' && (
                      <Ionicons
                        name="game-controller"
                        size={13}
                        color={isActive ? theme.colors?.primaryText || '#FFFFFF' : theme.primary}
                        style={{ marginRight: 4 }}
                      />
                    )}
                    {item === 'Par Pays' && (
                      <Ionicons
                        name="flag-outline"
                        size={13}
                        color={isActive ? theme.colors?.primaryText || '#FFFFFF' : theme.primary}
                        style={{ marginRight: 4 }}
                      />
                    )}
                    <Text
                      style={[
                        styles.tabBadgeText,
                        isActive && {
                          color: theme.colors?.primaryText || '#FFFFFF',
                          fontWeight: '800',
                        },
                        !isActive && { color: theme.isDark ? '#CBD5E1' : '#475569' },
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>

          {/* Liste des Résultats */}
          {mode === 'competition' ? (
            loadingLeagues ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.primary} />
                <Text style={[styles.loadingText, { color: theme.isDark ? '#CBD5E1' : '#64748B' }]}>
                  Synchronisation des championnats API-Football V3...
                </Text>
              </View>
            ) : activeTab === 'Par Pays' ? (
              <FlatList
                data={groupedByCountry}
                keyExtractor={(g) => g.countryKey}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
                contentContainerStyle={styles.listContent}
                initialNumToRender={20}
                maxToRenderPerBatch={20}
                renderItem={({ item: group }) => {
                  const isExpanded =
                    expandedCountry === group.countryKey || searchQuery.trim().length > 0;
                  return (
                    <View
                      style={[
                        styles.countryGroupCard,
                        {
                          backgroundColor: theme.isDark ? '#181A20' : '#FFFFFF',
                          borderColor: theme.isDark ? '#2A2E39' : '#E2E8F0',
                        },
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.countryHeaderRow}
                        activeOpacity={0.75}
                        onPress={() =>
                          setExpandedCountry(isExpanded ? null : group.countryKey)
                        }
                      >
                        <View style={styles.countryFlagWrap}>
                          <CountryFlagIcon
                            flagUrl={group.flagUrl}
                            countryName={group.countryDisplay}
                            countryCode={group.countryCode}
                            size={22}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.countryTitle,
                              { color: theme.isDark ? '#F8FAFC' : '#0F172A' },
                            ]}
                          >
                            {group.countryDisplay}
                          </Text>
                          <Text style={styles.countryMeta}>
                            {group.continent} · {group.leagues.length} compétition
                            {group.leagues.length > 1 ? 's' : ''}
                          </Text>
                        </View>
                        <Ionicons
                          name={isExpanded ? 'chevron-up' : 'chevron-down'}
                          size={18}
                          color={theme.textSecondary}
                        />
                      </TouchableOpacity>

                      {isExpanded && (
                        <View
                          style={[
                            styles.countryLeaguesList,
                            { borderTopColor: theme.isDark ? '#2A2E39' : '#F1F5F9' },
                          ]}
                        >
                          {group.leagues.map((league) => {
                            const isSelected =
                              selectedId === league.id || selectedId === league.name;
                            return (
                              <TouchableOpacity
                                key={league.id}
                                style={[
                                  styles.nestedLeagueRow,
                                  isSelected && {
                                    backgroundColor: theme.isDark ? '#263042' : '#EFF6FF',
                                  },
                                ]}
                                activeOpacity={0.7}
                                onPress={() => handleSelectComp(league)}
                              >
                                <View style={{ marginRight: 10 }}>
                                  <LeagueLogo
                                    leagueName={league.name}
                                    logoUrl={league.badge || league.logo}
                                    size={26}
                                  />
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={[
                                      styles.nestedLeagueName,
                                      { color: theme.isDark ? '#F8FAFC' : '#0F172A' },
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {league.name}
                                  </Text>
                                  <Text style={styles.nestedLeagueMeta} numberOfLines={1}>
                                    {league.leagueType === 'Cup' ? 'Coupe' : 'Championnat'}
                                    {league.isWomen ? ' · Féminin' : ''}
                                    {league.currentSeason ? ` · ${league.currentSeason}` : ''}
                                    {league.teamsCount ? ` · ${league.teamsCount} équipes` : ''}
                                  </Text>
                                </View>
                                {isSelected ? (
                                  <Ionicons name="checkmark-circle" size={18} color={theme.primary} />
                                ) : (
                                  <Ionicons name="chevron-forward" size={15} color="#94A3B8" />
                                )}
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.emptyWrap}>
                    <Ionicons name="search-outline" size={36} color="#94A3B8" style={{ marginBottom: 8 }} />
                    <Text style={styles.emptyText}>Aucun pays ou championnat correspondant.</Text>
                  </View>
                }
              />
            ) : (
              <FlatList
                data={filteredCompetitions}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
                contentContainerStyle={styles.listContent}
                initialNumToRender={20}
                maxToRenderPerBatch={25}
                renderItem={({ item }) => {
                  const isSelected = selectedId === item.id || selectedId === item.name;
                  const isFifaComp =
                    item.category === 'fifa' || item.name.startsWith('FIFA') || item.name.startsWith('FC ');
                  const badgeUri = item.badge || item.logo;
                  return (
                    <TouchableOpacity
                      style={[
                        styles.listItemCard,
                        {
                          backgroundColor: isSelected
                            ? theme.isDark
                              ? '#2A2E39'
                              : '#EFF6FF'
                            : theme.isDark
                            ? '#181A20'
                            : '#FFFFFF',
                          borderColor: isSelected
                            ? theme.primary
                            : theme.isDark
                            ? '#2A2E39'
                            : '#E2E8F0',
                        },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => handleSelectComp(item)}
                    >
                      <View style={styles.itemLogoWrap}>
                        <LeagueLogo leagueName={item.name} logoUrl={badgeUri} size={34} />
                        {isFifaComp && (
                          <View style={styles.fifaMiniBadge}>
                            <Ionicons name="game-controller" size={10} color="#FFFFFF" />
                          </View>
                        )}
                      </View>
                      <View style={styles.itemInfoWrap}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text
                            style={[
                              styles.itemTitle,
                              { color: theme.isDark ? '#F8FAFC' : '#0F172A', flex: 1 },
                            ]}
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                          {item.isWomen && (
                            <View style={styles.womenTagBadge}>
                              <Text style={styles.womenTagText}>F</Text>
                            </View>
                          )}
                          {item.isNew && (
                            <View style={styles.newTagBadge}>
                              <Text style={styles.newTagText}>NOUVEAU</Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.itemMetaRow}>
                          {item.country && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <CountryFlagIcon
                                flagUrl={item.countryFlag}
                                countryName={item.country}
                                countryCode={item.countryCode}
                                size={15}
                              />
                              <Text style={styles.metaCountryText}>{item.country}</Text>
                            </View>
                          )}
                          <Text style={styles.metaCountText} numberOfLines={1}>
                            {item.matchesCount
                              ? ` · ${item.matchesCount} matchs`
                              : item.teamsCount && item.teamsCount > 0
                              ? ` · ${item.teamsCount} équipes`
                              : item.teams && item.teams.length > 0
                              ? ` · ${item.teams.length} équipes`
                              : item.currentSeason
                              ? ` · Saison ${item.currentSeason}`
                              : ''}
                          </Text>
                        </View>
                      </View>
                      {isSelected && (
                        <Ionicons name="checkmark-circle" size={22} color={theme.primary} />
                      )}
                    </TouchableOpacity>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.emptyWrap}>
                    <Ionicons name="search-outline" size={36} color="#94A3B8" style={{ marginBottom: 8 }} />
                    <Text style={styles.emptyText}>Aucun championnat correspondant.</Text>
                  </View>
                }
              />
            )
          ) : loadingTeams ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.primary} />
              <Text style={[styles.loadingText, { color: theme.isDark ? '#CBD5E1' : '#64748B' }]}>
                Chargement des équipes officielles API-Football V3...
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredTeams}
              keyExtractor={(item, idx) =>
                `${item.comp.id}-${(item.team as EnrichedPickerTeam).apiTeamId || item.team.id}-${idx}`
              }
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={styles.listContent}
              initialNumToRender={20}
              maxToRenderPerBatch={25}
              renderItem={({ item }) => {
                const isSelected = selectedId === item.team.name || selectedId === item.team.id;
                const teamBadgeUri = (item.team as any).badge || item.team.logo;
                const isNationalTeam = Boolean((item.team as EnrichedPickerTeam).national);
                return (
                  <TouchableOpacity
                    style={[
                      styles.listItemCard,
                      {
                        backgroundColor: isSelected
                          ? theme.isDark
                            ? '#2A2E39'
                            : '#EFF6FF'
                          : theme.isDark
                          ? '#181A20'
                          : '#FFFFFF',
                        borderColor: isSelected
                          ? theme.primary
                          : theme.isDark
                          ? '#2A2E39'
                          : '#E2E8F0',
                      },
                    ]}
                    activeOpacity={0.7}
                    onPress={() => {
                      if (onSelectTeam) onSelectTeam(item.team, item.comp);
                      onClose();
                    }}
                  >
                    <View style={styles.itemLogoWrap}>
                      <TeamLogo
                        teamName={item.team.name}
                        logoUrl={teamBadgeUri}
                        leagueName={item.comp?.name}
                        isNationalTeam={isNationalTeam ? true : undefined}
                        size={34}
                      />
                    </View>
                    <View style={styles.itemInfoWrap}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text
                          style={[
                            styles.itemTitle,
                            { color: theme.isDark ? '#F8FAFC' : '#0F172A', flexShrink: 1 },
                          ]}
                          numberOfLines={1}
                        >
                          {item.team.name}
                        </Text>
                        {item.team.shortName && (
                          <View style={styles.shortNameBadge}>
                            <Text style={styles.shortNameText}>{item.team.shortName}</Text>
                          </View>
                        )}
                        {isNationalTeam && (
                          <View style={styles.nationalTagBadge}>
                            <Text style={styles.nationalTagText}>SÉLECTION</Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.itemMetaRow}>
                        <View style={{ marginRight: 5 }}>
                          <LeagueLogo
                            leagueName={item.comp.name}
                            logoUrl={(item.comp as any).badge || item.comp.logo}
                            size={14}
                          />
                        </View>
                        <Text style={styles.compSubName} numberOfLines={1}>
                          {item.comp.name}
                        </Text>
                        {item.team.country && (
                          <Text style={styles.metaCountryText} numberOfLines={1}>
                            {' '}
                            · {getFrenchCountryName(item.team.country)}
                          </Text>
                        )}
                      </View>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={22} color={theme.primary} />
                    )}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Ionicons name="search-outline" size={36} color="#94A3B8" style={{ marginBottom: 8 }} />
                  <Text style={styles.emptyText}>Aucune équipe trouvée pour cette sélection.</Text>
                </View>
              }
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    maxHeight: '90%',
    minHeight: '65%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 20,
  },
  sheetHandle: {
    width: 44,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sheetSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  leagueConstraintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 18,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    marginBottom: 8,
  },
  constraintText: {
    fontSize: 12,
    fontWeight: '700',
  },
  toggleConstraintBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  toggleConstraintText: {
    fontSize: 11,
    fontWeight: '700',
  },
  seasonBarWrap: {
    marginBottom: 8,
  },
  seasonBarContent: {
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 6,
  },
  seasonLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    marginRight: 2,
  },
  seasonChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  seasonChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  planNoteWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 18,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
  },
  planNoteText: {
    flex: 1,
    fontSize: 11,
    color: '#B45309',
    fontWeight: '600',
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 18,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 4,
  },
  tabsScrollWrap: {
    marginBottom: 12,
  },
  tabsContainer: {
    paddingHorizontal: 18,
    gap: 8,
  },
  tabBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  tabBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 8,
  },
  countryGroupCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  countryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  countryFlagWrap: {
    width: 30,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  countryTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  countryMeta: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  countryLeaguesList: {
    borderTopWidth: 1,
    paddingVertical: 4,
  },
  nestedLeagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  nestedLeagueName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  nestedLeagueMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  listItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  itemLogoWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fifaMiniBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: Colors.primary,
    borderRadius: 8,
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  itemInfoWrap: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  shortNameBadge: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 6,
  },
  shortNameText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: Colors.primary,
  },
  nationalTagBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    marginLeft: 6,
  },
  nationalTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
  },
  womenTagBadge: {
    backgroundColor: 'rgba(236, 72, 153, 0.14)',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  womenTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#DB2777',
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  compSubName: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    flexShrink: 1,
  },
  metaCountryText: {
    fontSize: 12,
    color: '#64748B',
  },
  metaCountText: {
    fontSize: 12,
    color: '#94A3B8',
    flexShrink: 1,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
  },
  newTagBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  newTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

export default SportsPickerModal;
