import {
  FIFA_LEAGUES_LIST,
  FIFA_DEFAULT_TEAMS,
  FifaLeague,
  FifaTeamData,
  getFifaLeagueLogo,
} from '../constants/fifaLeagues';
import { BetSlip, MatchEvent } from '../types/bet';
import { combineDateAndTime } from './dateFormatter';
import { formatCleanOdds } from './oddsFormatter';
import { generateCouponId, generateShareCode, normalizeTicketIdPrefix } from './pokerEngine';
import { generateRoundScheduleSequence } from './scheduleHelper';
import { normalizeBetSelectionLabel } from './scoreAdapter';

export type FifaCombineMode = 'exact_score' | 'multi_options';

export type FifaOptionCategory =
  | 'exact_score'
  | 'victoire'
  | 'total'
  | 'btts_plus'
  | 'double_chance'
  | 'handicap'
  | 'total_pair';

export type FifaPeriodKey = 'regular' | 'first_half' | 'second_half';
export type FifaPeriodPreference = FifaPeriodKey | 'mixed';
export type FifaExactScoreRange = 'high_fifa' | 'medium_fifa' | 'all_fifa';

export interface FifaOptionChoice {
  key: string;
  label: string;
  odd: string;
  category: FifaOptionCategory;
  scoreHome?: number;
  scoreAway?: number;
}

export interface FifaCombineDraftEvent {
  id: string;
  index: number;
  isManualPinned: boolean;
  leagueId: string;
  leagueName: string;
  leagueLogo: string;
  leagueCategory: 'FC 24' | 'FC 25' | 'FC 26';
  homeTeam: { name: string; logo: string; shortName?: string };
  awayTeam: { name: string; logo: string; shortName?: string };
  period: FifaPeriodKey;
  optionCategory: FifaOptionCategory;
  prediction: string;
  odd: string;
  exactHome: number;
  exactAway: number;
  matchDate: string; // JJ.MM.AAAA
  matchTime: string; // HH:mm
  hasCustomTwoHalvesScore?: boolean;
  ht1Home?: string;
  ht1Away?: string;
  ht2Home?: string;
  ht2Away?: string;
}

export const FIFA_OPTION_CATEGORY_META: Array<{
  id: FifaOptionCategory;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
}> = [
  {
    id: 'victoire',
    label: 'Victoire (1X2)',
    shortLabel: 'Victoire',
    icon: 'trophy-outline',
    description: 'V1, Match nul X, V2',
  },
  {
    id: 'total',
    label: 'Total buts',
    shortLabel: 'Total',
    icon: 'stats-chart-outline',
    description: 'Total, Total 1, Total 2 (+/-)',
  },
  {
    id: 'btts_plus',
    label: 'Chaque équipe marque +',
    shortLabel: 'Chaque éq. +',
    icon: 'football-outline',
    description: 'Chaque équipe va marquer (N) ou plus',
  },
  {
    id: 'exact_score',
    label: 'Score exact',
    shortLabel: 'Score exact',
    icon: 'grid-outline',
    description: 'Score exact FIFA (ex: 7-6, 5-4...)',
  },
  {
    id: 'double_chance',
    label: 'Double chance',
    shortLabel: 'Double ch.',
    icon: 'shield-checkmark-outline',
    description: '1X, 12, 2X',
  },
  {
    id: 'handicap',
    label: 'Handicap',
    shortLabel: 'Handicap',
    icon: 'swap-vertical-outline',
    description: 'Handicap 1 / 2 (+/- 1.5 à 3.5)',
  },
  {
    id: 'total_pair',
    label: 'Total pair',
    shortLabel: 'Total pair',
    icon: 'apps-outline',
    description: 'Total pair Oui / Non',
  },
];

export function getTeamsForFifaLeague(league: FifaLeague): FifaTeamData[] {
  const nameLower = (league.name || '').toLowerCase();
  const isSuperligue =
    league.id.includes('superligue') ||
    nameLower.includes('superligue') ||
    nameLower.includes('rush');
  const list = isSuperligue
    ? FIFA_DEFAULT_TEAMS.europe
    : FIFA_DEFAULT_TEAMS[league.flagType] || FIFA_DEFAULT_TEAMS.europe;
  return list && list.length >= 2 ? list : FIFA_DEFAULT_TEAMS.europe;
}

export function getFifaLeagueByIdOrName(idOrName?: string): FifaLeague {
  if (idOrName) {
    const clean = idOrName.trim().toLowerCase();
    const found = FIFA_LEAGUES_LIST.find(
      (l) => l.id.toLowerCase() === clean || l.name.toLowerCase() === clean
    );
    if (found) return found;
  }
  return FIFA_LEAGUES_LIST[0];
}

export function applyFifaPeriodSuffix(period: FifaPeriodKey, baseLabel: string): string {
  const clean = baseLabel
    .replace(/[\s\.:,-]+1[èe]re\s*mi-temps[\s\.:,-]*$/i, '')
    .replace(/[\s\.:,-]+2[èe]me\s*mi-temps[\s\.:,-]*$/i, '')
    .trim();
  if (period === 'first_half') return `${clean}. 1ère mi-temps`;
  if (period === 'second_half') return `${clean}. 2ème mi-temps`;
  return clean;
}

const FIFA_EXACT_SCORE_ODDS_REGULAR: Record<string, number> = {
  '7-6': 14.0,
  '8-6': 13.5,
  '6-5': 15.0,
  '7-5': 14.5,
  '5-4': 16.5,
  '6-4': 16.0,
  '8-7': 15.0,
  '7-7': 16.5,
  '6-6': 17.5,
  '5-5': 19.0,
  '8-8': 21.0,
  '9-6': 16.0,
  '9-7': 17.0,
  '6-7': 19.0,
  '6-8': 23.0,
  '5-6': 18.5,
  '4-5': 20.0,
  '7-8': 22.0,
  '4-3': 18.0,
  '4-2': 19.5,
  '3-2': 21.0,
  '5-3': 17.0,
  '5-2': 20.5,
  '3-3': 24.0,
  '4-4': 21.0,
  '2-1': 26.0,
  '3-1': 24.0,
  '2-2': 27.0,
  '1-2': 28.0,
  '2-3': 25.0,
  '3-4': 22.0,
  '1-0': 41.0,
  '2-0': 34.0,
  '0-0': 58.0,
  '1-1': 36.0,
};

const FIFA_EXACT_SCORE_ODDS_HALF: Record<string, number> = {
  '3-2': 8.5,
  '3-3': 9.8,
  '2-3': 11.5,
  '4-2': 10.2,
  '4-3': 11.0,
  '3-4': 14.5,
  '5-3': 16.0,
  '4-4': 18.5,
  '2-4': 19.0,
  '2-2': 10.5,
  '2-1': 9.2,
  '3-1': 10.8,
  '1-2': 12.0,
  '1-1': 11.5,
  '4-1': 14.0,
  '5-2': 15.5,
  '1-0': 14.5,
  '2-0': 13.0,
  '0-0': 19.0,
  '0-1': 17.5,
};

export function estimateFifaExactScoreOdd(
  h: number,
  a: number,
  period: FifaPeriodKey = 'regular'
): string {
  const key = `${h}-${a}`;
  if (period !== 'regular') {
    const knownHalf = FIFA_EXACT_SCORE_ODDS_HALF[key];
    if (knownHalf) return formatCleanOdds(knownHalf);
    const total = h + a;
    const diff = Math.abs(h - a);
    const center = 6;
    const dist = Math.abs(total - center);
    const est = 8.5 + dist * 3.1 + diff * 2.4;
    return formatCleanOdds(Math.min(180, Math.round(est * 2) / 2));
  }

  const known = FIFA_EXACT_SCORE_ODDS_REGULAR[key];
  if (known) return formatCleanOdds(known);
  const total = h + a;
  const diff = Math.abs(h - a);
  const center = 12;
  const dist = Math.abs(total - center);
  const est = 13.0 + dist * 3.6 + diff * 2.8;
  return formatCleanOdds(Math.min(250, Math.round(est * 2) / 2));
}

export const FIFA_EXACT_SCORE_PRESETS_REGULAR: Array<[number, number]> = [
  [7, 6],
  [8, 6],
  [7, 5],
  [6, 5],
  [6, 4],
  [5, 4],
  [5, 3],
  [8, 7],
  [9, 6],
  [7, 7],
  [6, 6],
  [5, 5],
  [4, 4],
  [4, 3],
  [3, 2],
  [6, 7],
  [5, 6],
  [4, 5],
  [6, 8],
  [7, 8],
];

export const FIFA_EXACT_SCORE_PRESETS_MEDIUM: Array<[number, number]> = [
  [3, 2],
  [4, 2],
  [4, 3],
  [3, 1],
  [2, 1],
  [3, 3],
  [2, 2],
  [4, 4],
  [2, 3],
  [1, 2],
  [2, 4],
  [3, 4],
  [5, 3],
  [5, 4],
  [1, 3],
  [4, 1],
];

export const FIFA_EXACT_SCORE_PRESETS_HALF: Array<[number, number]> = [
  [3, 2],
  [4, 2],
  [4, 3],
  [3, 3],
  [2, 2],
  [2, 1],
  [3, 1],
  [5, 3],
  [4, 4],
  [2, 3],
  [3, 4],
  [2, 4],
  [1, 2],
  [1, 1],
];

export function getFifaOptionsForCategory(
  category: FifaOptionCategory,
  period: FifaPeriodKey = 'regular',
  exactRange: FifaExactScoreRange = 'high_fifa'
): FifaOptionChoice[] {
  const withP = (lbl: string) => applyFifaPeriodSuffix(period, lbl);
  const isHalf = period !== 'regular';

  switch (category) {
    case 'victoire':
      return isHalf
        ? [
            { key: 'v1', label: withP('1X2. V1'), odd: '1.664', category },
            { key: 'x', label: withP('1X2. X'), odd: '5.96', category },
            { key: 'v2', label: withP('1X2. V2'), odd: '3.18', category },
            { key: 'v1_alt', label: withP('1X2. V1'), odd: '2.07', category },
            { key: 'v2_alt', label: withP('1X2. V2'), odd: '2.655', category },
          ]
        : [
            { key: 'v1', label: withP('1X2. V1'), odd: '1.51', category },
            { key: 'x', label: withP('1X2. X'), odd: '8.68', category },
            { key: 'v2', label: withP('1X2. V2'), odd: '3.22', category },
            { key: 'v1_fav', label: withP('1X2. V1'), odd: '1.85', category },
            { key: 'v2_fav', label: withP('1X2. V2'), odd: '2.42', category },
          ];

    case 'total':
      return isHalf
        ? [
            { key: 'ht_o55', label: withP('Total. (5.5) Plus de'), odd: '1.19', category },
            { key: 'ht_u55', label: withP('Total. (5.5) Moins de'), odd: '4.12', category },
            { key: 'ht_o65', label: withP('Total. (6.5) Plus de'), odd: '1.52', category },
            { key: 'ht_u65', label: withP('Total. (6.5) Moins de'), odd: '2.42', category },
            { key: 'ht_o75', label: withP('Total. (7.5) Plus de'), odd: '2.12', category },
            { key: 'ht_u75', label: withP('Total. (7.5) Moins de'), odd: '1.68', category },
            { key: 'ht_o85', label: withP('Total. (8.5) Plus de'), odd: '3.18', category },
            { key: 'ht_u85', label: withP('Total. (8.5) Moins de'), odd: '1.32', category },
            { key: 'ht_t1_o35', label: withP('Total 1. (3.5) Plus de'), odd: '1.64', category },
            { key: 'ht_t2_o25', label: withP('Total 2. (2.5) Plus de'), odd: '1.68', category },
          ]
        : [
            { key: 'tot_o115', label: withP('Total. (11.5) Plus de'), odd: '1.13', category },
            { key: 'tot_u115', label: withP('Total. (11.5) Moins de'), odd: '5.07', category },
            { key: 'tot_o125', label: withP('Total. (12.5) Plus de'), odd: '1.285', category },
            { key: 'tot_u125', label: withP('Total. (12.5) Moins de'), odd: '3.51', category },
            { key: 'tot_o135', label: withP('Total. (13.5) Plus de'), odd: '1.485', category },
            { key: 'tot_u135', label: withP('Total. (13.5) Moins de'), odd: '2.56', category },
            { key: 'tot_o145', label: withP('Total. (14.5) Plus de'), odd: '1.805', category },
            { key: 'tot_u145', label: withP('Total. (14.5) Moins de'), odd: '2.005', category },
            { key: 'tot_o155', label: withP('Total. (15.5) Plus de'), odd: '2.26', category },
            { key: 'tot_u155', label: withP('Total. (15.5) Moins de'), odd: '1.64', category },
            { key: 'tot_o165', label: withP('Total. (16.5) Plus de'), odd: '2.925', category },
            { key: 't1_o65', label: withP('Total 1. (6.5) Plus de'), odd: '1.296', category },
            { key: 't1_o75', label: withP('Total 1. (7.5) Plus de'), odd: '1.63', category },
            { key: 't1_o85', label: withP('Total 1. (8.5) Plus de'), odd: '2.18', category },
            { key: 't2_o55', label: withP('Total 2. (5.5) Plus de'), odd: '1.4', category },
            { key: 't2_o65', label: withP('Total 2. (6.5) Plus de'), odd: '1.864', category },
          ];

    case 'btts_plus':
      return isHalf
        ? [
            { key: 'btts2_oui', label: withP('Chaque Equipe va marquer (2) Ou Plus - Oui'), odd: '1.125', category },
            { key: 'btts2_non', label: withP('Chaque Equipe va marquer (2) Ou Plus - Non'), odd: '4.59', category },
            { key: 'btts3_oui', label: withP('Chaque Equipe va marquer (3) Ou Plus - Oui'), odd: '1.768', category },
            { key: 'btts3_non', label: withP('Chaque Equipe va marquer (3) Ou Plus - Non'), odd: '2.04', category },
            { key: 'btts4_oui', label: withP('Chaque Equipe va marquer (4) Ou Plus - Oui'), odd: '3.456', category },
            { key: 'btts4_non', label: withP('Chaque Equipe va marquer (4) Ou Plus - Non'), odd: '1.28', category },
            { key: 'btts_oui', label: withP('Deux équipes vont marquer - Oui'), odd: '1.15', category },
          ]
        : [
            { key: 'btts4_oui', label: withP('Chaque Equipe va marquer (4) Ou Plus - Oui'), odd: '1.14', category },
            { key: 'btts5_oui', label: withP('Chaque Equipe va marquer (5) Ou Plus - Oui'), odd: '1.195', category },
            { key: 'btts5_non', label: withP('Chaque Equipe va marquer (5) Ou Plus - Non'), odd: '3.74', category },
            { key: 'btts6_oui', label: withP('Chaque Equipe va marquer (6) Ou Plus - Oui'), odd: '1.625', category },
            { key: 'btts6_non', label: withP('Chaque Equipe va marquer (6) Ou Plus - Non'), odd: '2.21', category },
            { key: 'btts7_oui', label: withP('Chaque Equipe va marquer (7) Ou Plus - Oui'), odd: '2.435', category },
            { key: 'btts7_non', label: withP('Chaque Equipe va marquer (7) Ou Plus - Non'), odd: '1.504', category },
            { key: 'btts8_oui', label: withP('Chaque Equipe va marquer (8) Ou Plus - Oui'), odd: '4.24', category },
            { key: 'btts8_non', label: withP('Chaque Equipe va marquer (8) Ou Plus - Non'), odd: '1.175', category },
            { key: 'btts_oui', label: withP('Deux équipes vont marquer - Oui'), odd: '1.18', category },
          ];

    case 'double_chance':
      return isHalf
        ? [
            { key: 'dc_1x', label: withP('Double chance. 1X'), odd: '1.296', category },
            { key: 'dc_12', label: withP('Double chance. 12'), odd: '1.065', category },
            { key: 'dc_2x', label: withP('Double chance. 2X'), odd: '2.11', category },
          ]
        : [
            { key: 'dc_1x', label: withP('Double chance. 1X'), odd: '1.29', category },
            { key: 'dc_12', label: withP('Double chance. 12'), odd: '1.05', category },
            { key: 'dc_2x', label: withP('Double chance. 2X'), odd: '2.36', category },
          ];

    case 'handicap':
      return isHalf
        ? [
            { key: 'hc_1_m15', label: withP('Handicap. 1 (-1.5)'), odd: '2.15', category },
            { key: 'hc_2_p15', label: withP('Handicap. 2 (+1.5)'), odd: '1.65', category },
            { key: 'hc_1_p15', label: withP('Handicap. 1 (+1.5)'), odd: '1.22', category },
            { key: 'hc_2_m15', label: withP('Handicap. 2 (-1.5)'), odd: '3.95', category },
          ]
        : [
            { key: 'hc_1_m15', label: withP('Handicap. 1 (-1.5)'), odd: '1.62', category },
            { key: 'hc_2_p15', label: withP('Handicap. 2 (+1.5)'), odd: '2.21', category },
            { key: 'hc_1_m25', label: withP('Handicap. 1 (-2.5)'), odd: '2.02', category },
            { key: 'hc_2_p25', label: withP('Handicap. 2 (+2.5)'), odd: '1.74', category },
            { key: 'hc_1_m35', label: withP('Handicap. 1 (-3.5)'), odd: '2.65', category },
            { key: 'hc_2_p35', label: withP('Handicap. 2 (+3.5)'), odd: '1.44', category },
            { key: 'hc_1_p15', label: withP('Handicap. 1 (+1.5)'), odd: '1.18', category },
            { key: 'hc_2_m15', label: withP('Handicap. 2 (-1.5)'), odd: '4.35', category },
          ];

    case 'total_pair':
      return [
        { key: 'tp_oui', label: withP('Total pair. Oui'), odd: '1.85', category },
        { key: 'tp_non', label: withP('Total pair. Non'), odd: '1.85', category },
      ];

    case 'exact_score':
    default: {
      const pairs = isHalf
        ? FIFA_EXACT_SCORE_PRESETS_HALF
        : exactRange === 'medium_fifa'
        ? FIFA_EXACT_SCORE_PRESETS_MEDIUM
        : exactRange === 'all_fifa'
        ? [...FIFA_EXACT_SCORE_PRESETS_REGULAR, ...FIFA_EXACT_SCORE_PRESETS_MEDIUM.slice(0, 8)]
        : FIFA_EXACT_SCORE_PRESETS_REGULAR;
      return pairs.map(([h, a]) => ({
        key: `cs_${h}_${a}`,
        label: withP(`Score exact. ${h}-${a}`),
        odd: estimateFifaExactScoreOdd(h, a, period),
        category: 'exact_score',
        scoreHome: h,
        scoreAway: a,
      }));
    }
  }
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function buildMatchupKey(leagueId: string, homeName: string, awayName: string): string {
  const a = homeName.trim().toLowerCase();
  const b = awayName.trim().toLowerCase();
  return `${leagueId}::${a < b ? `${a}|${b}` : `${b}|${a}`}`;
}

export function pickRandomFifaMatchup(
  usedMatchupKeys: Set<string>,
  preferredLeague?: FifaLeague
): { league: FifaLeague; home: FifaTeamData; away: FifaTeamData } {
  for (let attempt = 0; attempt < 30; attempt++) {
    const league = preferredLeague || pickRandom(FIFA_LEAGUES_LIST);
    const teams = getTeamsForFifaLeague(league);
    const home = pickRandom(teams);
    const awayPool = teams.filter((t) => t.name.toLowerCase() !== home.name.toLowerCase());
    const away = pickRandom(awayPool.length > 0 ? awayPool : teams);
    const key = buildMatchupKey(league.id, home.name, away.name);
    if (!usedMatchupKeys.has(key)) {
      usedMatchupKeys.add(key);
      return { league, home, away };
    }
  }
  const fallbackLeague = preferredLeague || pickRandom(FIFA_LEAGUES_LIST);
  const teams = getTeamsForFifaLeague(fallbackLeague);
  const home = teams[0];
  const away = teams[1] || teams[0];
  return { league: fallbackLeague, home, away };
}

function jitterOdd(rawOdd: string): string {
  const base = parseFloat(rawOdd);
  if (isNaN(base) || base <= 1.02) return rawOdd;
  // Micro-variation réaliste de ±3% pour éviter les cotes identiques sur un gros combiné
  const factor = 0.97 + Math.random() * 0.06;
  const val = Math.max(1.03, base * factor);
  return formatCleanOdds(Number(val.toFixed(base >= 10 ? 1 : 2)));
}

export function resolvePeriodFromPreference(pref: FifaPeriodPreference): FifaPeriodKey {
  if (pref === 'mixed') {
    const roll = Math.random();
    if (roll < 0.6) return 'regular';
    if (roll < 0.82) return 'first_half';
    return 'second_half';
  }
  return pref;
}

export function generateRandomFifaDraftEvent(params: {
  index: number;
  isManualPinned: boolean;
  mode: FifaCombineMode;
  enabledOptions: FifaOptionCategory[];
  periodPreference: FifaPeriodPreference;
  exactScoreRange: FifaExactScoreRange;
  matchDate: string;
  matchTime: string;
  usedMatchupKeys: Set<string>;
  preferredLeague?: FifaLeague;
}): FifaCombineDraftEvent {
  const {
    index,
    isManualPinned,
    mode,
    enabledOptions,
    periodPreference,
    exactScoreRange,
    matchDate,
    matchTime,
    usedMatchupKeys,
    preferredLeague,
  } = params;

  const { league, home, away } = pickRandomFifaMatchup(usedMatchupKeys, preferredLeague);
  const period = resolvePeriodFromPreference(periodPreference);

  const activeCategories: FifaOptionCategory[] =
    mode === 'exact_score'
      ? ['exact_score']
      : enabledOptions.length > 0
      ? enabledOptions
      : ['victoire', 'total', 'btts_plus'];

  const chosenCategory = pickRandom(activeCategories);
  const optionsPool = getFifaOptionsForCategory(chosenCategory, period, exactScoreRange);
  const chosen = pickRandom(optionsPool);

  return {
    id: `fifa-comb-${Date.now()}-${index}-${Math.floor(Math.random() * 100000)}`,
    index,
    isManualPinned,
    leagueId: league.id,
    leagueName: league.name,
    leagueLogo: getFifaLeagueLogo(league.flagType, league.id),
    leagueCategory: league.category,
    homeTeam: { name: home.name, logo: home.logo, shortName: home.shortName },
    awayTeam: { name: away.name, logo: away.logo, shortName: away.shortName },
    period,
    optionCategory: chosenCategory,
    prediction: chosen.label,
    odd: chosenCategory === 'exact_score' ? chosen.odd : jitterOdd(chosen.odd),
    exactHome: chosen.scoreHome ?? (period === 'regular' ? 7 : 3),
    exactAway: chosen.scoreAway ?? (period === 'regular' ? 5 : 2),
    matchDate,
    matchTime,
  };
}

export function syncFifaDraftSchedule(
  events: FifaCombineDraftEvent[],
  startDate: string,
  startTime: string,
  intervalMinutes: number
): FifaCombineDraftEvent[] {
  const safeInterval = Math.max(0, Math.min(1440, Number(intervalMinutes) || 0));
  const seq = generateRoundScheduleSequence(startDate, startTime, safeInterval, events.length, 1);
  return events.map((ev, idx) => {
    const slot = seq[idx];
    return {
      ...ev,
      index: idx,
      isManualPinned: idx < 2,
      matchDate: slot ? slot.dateStr : ev.matchDate,
      matchTime: slot ? slot.timeStr : ev.matchTime,
    };
  });
}

export function buildFifaCombineBetSlip(params: {
  events: FifaCombineDraftEvent[];
  stake: number;
  customTicketId?: string;
  placedDate: string;
  placedTime: string;
  isLiveBadge: boolean;
  liveElapsedInput: string;
  enableCashout: boolean;
  customCashoutAmount?: string;
}): BetSlip {
  const {
    events,
    stake,
    customTicketId,
    placedDate,
    placedTime,
    isLiveBadge,
    liveElapsedInput,
    enableCashout,
    customCashoutAmount,
  } = params;

  const parseElapsed = (input: string): number | undefined => {
    const clean = (input || '').trim();
    if (!clean) return undefined;
    const m = clean.match(/^(\d{1,3}):(\d{1,2})$/);
    if (m) return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    const num = parseInt(clean, 10);
    return !isNaN(num) && num >= 0 ? num * 60 : undefined;
  };

  const placedDateTime = combineDateAndTime(placedDate, placedTime);
  const customElapsedSec = parseElapsed(liveElapsedInput);
  const nowMs = Date.now();

  const mappedEvents: MatchEvent[] = events.map((ev, idx) => {
    const evDateTime = combineDateAndTime(ev.matchDate, ev.matchTime);
    const numericOdd = Math.max(1.01, parseFloat(String(ev.odd).replace(',', '.')) || 1.5);
    const formattedLeague = ev.leagueName.toUpperCase().startsWith('FIFA')
      ? ev.leagueName
      : `FIFA. ${ev.leagueName}`;
    const normalizedPred = normalizeBetSelectionLabel(
      ev.prediction,
      ev.homeTeam.name,
      ev.awayTeam.name
    );

    let scoreFinal: string | undefined;
    let scoreDetail: string | undefined;
    if (ev.hasCustomTwoHalvesScore) {
      const h1 = Math.max(0, parseInt(ev.ht1Home || '0', 10) || 0);
      const a1 = Math.max(0, parseInt(ev.ht1Away || '0', 10) || 0);
      const h2 = Math.max(0, parseInt(ev.ht2Home || '0', 10) || 0);
      const a2 = Math.max(0, parseInt(ev.ht2Away || '0', 10) || 0);
      scoreFinal = `${h1 + h2}:${a1 + a2}`;
      scoreDetail = `${h1 + h2}:${a1 + a2} (${h1}:${a1},${h2}:${a2})`;
    }

    const matchEv: MatchEvent = {
      id: `fifa-ev-${nowMs}-${idx}`,
      sport: 'FIFA',
      league: formattedLeague,
      date: evDateTime.formatted,
      startDate: evDateTime.toISOString(),
      matchDate: ev.matchDate,
      matchTime: ev.matchTime,
      homeTeam: { name: ev.homeTeam.name, logo: ev.homeTeam.logo },
      awayTeam: { name: ev.awayTeam.name, logo: ev.awayTeam.logo },
      prediction: normalizedPred,
      odd: numericOdd,
      actualScore: scoreFinal,
      finalScore: scoreFinal,
      halftimeScore: scoreDetail,
      status: 'Accepté',
      isLive: isLiveBadge,
      isFifa: true,
      elapsedSeconds: customElapsedSec,
      durationSeconds: 366,
      gameCategory: 'esports',
    };
    if (scoreFinal) {
      (matchEv as any).scoreFinal = scoreFinal;
      (matchEv as any).scoreDetail = scoreDetail;
    }
    (matchEv as any).hasCustomElapsed = typeof customElapsedSec === 'number';
    (matchEv as any).liveStartedAt = nowMs;
    return matchEv;
  });

  const rawId = (customTicketId || '').trim();
  const finalId = rawId !== '' ? normalizeTicketIdPrefix(rawId) : generateCouponId();
  const totalOddsRaw = mappedEvents.reduce((acc, ev) => acc * (ev.odd || 1), 1);
  const totalOdds =
    totalOddsRaw >= 100
      ? Math.round(totalOddsRaw * 100) / 100
      : Math.round(totalOddsRaw * 1000) / 1000;
  const potentialPayout = Math.round(stake * totalOdds * 100) / 100;
  const firstEv = mappedEvents[0];

  return {
    id: finalId,
    ticketNumber: finalId,
    createdAt: placedDateTime.formatted,
    startDate: firstEv?.startDate || placedDateTime.toISOString(),
    matchDate: firstEv?.matchDate || placedDate,
    matchTime: firstEv?.matchTime || placedTime,
    type: mappedEvents.length > 1 ? 'Combiné' : 'Simple',
    eventsCount: mappedEvents.length,
    completedCount: 0,
    totalOdds,
    stake,
    potentialPayout,
    status: 'Accepté',
    isLive: isLiveBadge,
    sport: 'FIFA',
    league: firstEv?.league || 'FIFA. FC 26. 5x5 Rush. Superligue',
    events: mappedEvents,
    isForSale: enableCashout,
    cashoutAmount: parseInt(customCashoutAmount || '', 10) || Math.round(stake * 0.94),
    shareCode: generateShareCode(),
    gameCategory: 'esports',
  };
}
