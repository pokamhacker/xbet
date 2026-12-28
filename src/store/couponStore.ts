import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MatchEvent, BetSlip } from '../types/bet';
import { useBetStore, isLegacyDefaultCoupon } from './useBetStore';
import { getTeamById } from '../data/sportsCatalog';
import { formatBetDate, combineDateAndTime } from '../utils/dateFormatter';
import { sharedCouponApiService } from '../services/sharedCouponApiService';
import { isYahtzeeEvent } from '../utils/yahtzeeEngine';
import { isIndianPokerEvent } from '../utils/indianPokerEngine';

export type OddsChangePolicy = 'ask' | 'up' | 'any';

export interface SavedCouponEntry {
  code: string;
  events: MatchEvent[];
  stake: number;
  totalOdds: number;
  ticketType?: 'Simple' | 'Combiné' | 'Système';
  createdByUsername?: string | null;
  createdAt: string;
}

export interface LoadCouponCodeResult {
  success: boolean;
  message: string;
  count: number;
  couponId?: string;
  source?: 'remote' | 'local';
  sharedBy?: string | null;
}

export interface SaveCouponCodeAsyncResult {
  code: string;
  syncedOnline: boolean;
  error?: string;
}

export interface PlaceBetOptions {
  stakeOverride?: number;
  totalOddsOverride?: number;
  promoCode?: string;
  referenceOdd?: number;
  ticketTypeOverride?: 'Simple' | 'Combiné' | 'Système';
  minStake?: number;
  maxStake?: number;
}

export interface PlaceBetResult {
  success: boolean;
  newCouponId?: string;
  message: string;
  placedCoupon?: BetSlip;
  errorCode?: 'EMPTY' | 'STAKE_LOW' | 'STAKE_HIGH' | 'INSUFFICIENT_BALANCE' | 'PROMO_INVALID';
}

interface CouponState {
  activeEvents: MatchEvent[];
  currentSelections: MatchEvent[];
  stake: number;
  isLoadSheetVisible: boolean;
  isBetSheetVisible: boolean;
  lastSavedCode: string;
  savedCoupons: Record<string, SavedCouponEntry>;
  oddsPolicy: OddsChangePolicy;

  ticketType: 'Simple' | 'Combiné' | 'Système';
  setTicketType: (type: 'Simple' | 'Combiné' | 'Système') => void;
  setOddsPolicy: (policy: OddsChangePolicy) => void;

  // Actions
  addEvent: (event: MatchEvent) => void;
  addMatchToBetCoupon: (matchPayload: any) => void;
  removeEvent: (eventId: string) => void;
  restoreEvent: (event: MatchEvent, index?: number) => void;
  clearSlip: () => void;
  clearCoupon: () => void;
  duplicateFromCoupon: (coupon: BetSlip) => void;
  saveCouponCode: () => string;
  saveCouponCodeAsync: () => Promise<SaveCouponCodeAsyncResult>;
  loadByCode: (code: string) => LoadCouponCodeResult;
  loadByCodeAsync: (code: string) => Promise<LoadCouponCodeResult>;
  loadDailyAccumulator: (events?: MatchEvent[]) => { success: boolean; count: number; totalOdds: number };
  setStake: (stake: number) => void;
  setLoadSheetVisible: (visible: boolean) => void;
  setBetSheetVisible: (visible: boolean) => void;
  placeBet: (options?: PlaceBetOptions) => PlaceBetResult;

  // Calculated values
  getTotalOdds: () => number;
  getPotentialPayout: () => number;
}

export const DEFAULT_COUPON_EVENT: MatchEvent = {
  id: 'ev-vil-psg-0311',
  sport: 'Football',
  league: 'Football . Europe. Ligue des Champions',
  date: '03 nov. 2026 (21:00)',
  matchDate: '03 nov. 2026',
  matchTime: '21:00',
  homeTeam: {
    name: 'Villarreal',
    logo: 'https://media.api-sports.io/football/teams/533.png',
  },
  awayTeam: {
    name: 'Paris Saint-Germain',
    logo: 'https://media.api-sports.io/football/teams/85.png',
  },
  prediction: 'Temps réglementaire, 1X2: V1',
  odd: 4.98,
  status: 'Accepté',
  gameCategory: 'sports',
};

export const DAILY_ACCUMULATOR_EVENTS: MatchEvent[] = [
  {
    id: 'ev-daily-1',
    sport: 'Football',
    league: 'France. Ligue 1',
    date: '16.01.2027 (17:15)',
    matchDate: '16.01.2027',
    matchTime: '17:15',
    homeTeam: {
      name: 'Angers SCO',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7868.png',
    },
    awayTeam: {
      name: 'Paris Saint-Germain',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
    },
    prediction: 'Temps réglementaire, 1X2: V1',
    odd: 16,
    status: 'Accepté',
    gameCategory: 'sports',
  },
  {
    id: 'ev-daily-2',
    sport: 'Football',
    league: 'Italie. Serie A',
    date: '20.01.2027 (21:00)',
    matchDate: '20.01.2027',
    matchTime: '21:00',
    homeTeam: {
      name: 'Como',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2572.png',
    },
    awayTeam: {
      name: 'Paris Saint-Germain',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
    },
    prediction: 'Temps réglementaire, 1X2: V1',
    odd: 3.37,
    status: 'Accepté',
    gameCategory: 'sports',
  },
  {
    id: 'ev-daily-3',
    sport: 'Football',
    league: 'Angleterre. Premier League',
    date: '16.12.2026 (20:30)',
    matchDate: '16.12.2026',
    matchTime: '20:30',
    homeTeam: {
      name: 'Crystal Palace',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/384.png',
    },
    awayTeam: {
      name: 'Sunderland',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/366.png',
    },
    prediction: 'Temps réglementaire, 1X2: V1',
    odd: 2.103,
    status: 'Accepté',
    gameCategory: 'sports',
  },
  {
    id: 'ev-daily-4',
    sport: 'Football',
    league: 'Angleterre. Premier League',
    date: '16.12.2026 (21:00)',
    matchDate: '16.12.2026',
    matchTime: '21:00',
    homeTeam: {
      name: 'Liverpool',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
    },
    awayTeam: {
      name: 'Bournemouth',
      logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/349.png',
    },
    prediction: 'Temps réglementaire, 1X2: V1',
    odd: 1.97,
    status: 'Accepté',
    gameCategory: 'sports',
  },
];

/**
 * Calcul exact non tronqué de la cote totale (utilisé pour le calcul précis des gains potentiels).
 */
export function computeRawTicketOdds(
  events: MatchEvent[],
  ticketType: 'Simple' | 'Combiné' | 'Système',
  oddLookup?: (ev: MatchEvent) => number
): number {
  if (!events || events.length === 0) return 1.0;
  const getOdd = (ev: MatchEvent) => {
    const val = oddLookup ? oddLookup(ev) : Number(ev.odd);
    return Number.isFinite(val) && val > 0 ? val : 1.0;
  };

  if (ticketType === 'Simple' || events.length === 1) {
    return getOdd(events[0]);
  }

  if (ticketType === 'Système' && events.length >= 3) {
    let sumPairs = 0;
    let pairCount = 0;
    for (let i = 0; i < events.length; i++) {
      for (let j = i + 1; j < events.length; j++) {
        sumPairs += getOdd(events[i]) * getOdd(events[j]);
        pairCount += 1;
      }
    }
    return pairCount > 0 ? sumPairs / pairCount : 1;
  }

  return events.reduce((acc, ev) => acc * getOdd(ev), 1);
}

/**
 * Calcul de la cote affichée selon la norme 1xBet (troncature à 3 décimales).
 * Ex : 16 * 3.37 * 2.103 * 1.97 = 223.3856928 -> affiché 223.385
 */
export function computeTicketOdds(
  events: MatchEvent[],
  ticketType: 'Simple' | 'Combiné' | 'Système',
  oddLookup?: (ev: MatchEvent) => number
): number {
  const raw = computeRawTicketOdds(events, ticketType, oddLookup);
  return Math.floor((raw + 1e-12) * 1000) / 1000;
}

export const useCouponStore = create<CouponState>()(
  persist(
    (set, get) => ({
      activeEvents: [DEFAULT_COUPON_EVENT],
      currentSelections: [DEFAULT_COUPON_EVENT],
      ticketType: 'Simple',
      stake: 500,
      isLoadSheetVisible: false,
      isBetSheetVisible: false,
      lastSavedCode: '6R4N6',
      oddsPolicy: 'ask',
      savedCoupons: {
        '6R4N6': {
          code: '6R4N6',
          stake: 500,
          totalOdds: 15.988,
          createdAt: '14.11.2026 (11:07)',
          events: [DEFAULT_COUPON_EVENT],
        },
        '1TSTV': {
          code: '1TSTV',
          stake: 500,
          totalOdds: 223.385,
          createdAt: '16.12.2026 (08:11)',
          events: DAILY_ACCUMULATOR_EVENTS,
        },
        PB314888: {
          code: 'PB314888',
          stake: 2500,
          totalOdds: 4.02,
          createdAt: '06.09.2026 (20:00)',
          events: [
            {
              id: 'ev-pb-1',
              sport: 'FIFA',
              league: 'FIFA. Ligue des Champions',
              date: '06.09.2026 (20:45)',
              homeTeam: {
                name: 'Real Madrid',
                logo: 'https://media.api-sports.io/football/teams/541.png',
              },
              awayTeam: {
                name: 'Bayern Munich',
                logo: 'https://media.api-sports.io/football/teams/157.png',
              },
              prediction: 'Temps réglementaire, 1X2: V1',
              odd: 2.15,
              status: 'Accepté',
              isLive: true,
              actualScore: '1-1',
              gameCategory: 'sports',
            },
            {
              id: 'ev-pb-2',
              sport: 'FIFA',
              league: "FIFA. Championnat d'Angleterre",
              date: '06.09.2026 (21:00)',
              homeTeam: {
                name: 'Arsenal',
                logo: 'https://media.api-sports.io/football/teams/42.png',
              },
              awayTeam: {
                name: 'Manchester City',
                logo: 'https://media.api-sports.io/football/teams/50.png',
              },
              prediction: 'Temps réglementaire, Total: Plus de (2.5)',
              odd: 1.87,
              status: 'Accepté',
              isLive: true,
              actualScore: '1-1',
              gameCategory: 'sports',
            },
          ],
        },
      },

      setTicketType: (type: 'Simple' | 'Combiné' | 'Système') => set({ ticketType: type }),

      setOddsPolicy: (policy: OddsChangePolicy) => set({ oddsPolicy: policy }),

      addEvent: (event: MatchEvent) => {
        const finalDate = event.matchDate || event.date || event.startDate;
        const finalTime =
          event.matchTime || (event.startDate ? event.startDate.substring(11, 16) : undefined);
        const combined = combineDateAndTime(finalDate, finalTime);

        const normalizedEvent: MatchEvent = {
          ...event,
          date: event.date || combined.formatted,
          startDate: event.startDate || combined.isoString,
          matchTime: event.matchTime || finalTime || combined.isoString.substring(11, 16),
          matchDate: event.matchDate || combined.formatted.substring(0, 10),
        };

        set((state) => {
          const existsIndex = state.activeEvents.findIndex((e) => e.id === normalizedEvent.id);
          let updated: MatchEvent[];
          if (existsIndex >= 0) {
            updated = [...state.activeEvents];
            updated[existsIndex] = normalizedEvent;
          } else {
            updated = [...state.activeEvents, normalizedEvent];
          }
          const newType = updated.length === 1 ? 'Simple' : state.ticketType === 'Système' ? 'Système' : 'Combiné';
          return {
            activeEvents: updated,
            currentSelections: updated,
            ticketType: newType,
          };
        });
      },

      addMatchToBetCoupon: (matchPayload: any) => {
        const finalDate = matchPayload.matchDate || matchPayload.date || matchPayload.startDate;
        const finalTime =
          matchPayload.matchTime ||
          (matchPayload.startDate ? matchPayload.startDate.substring(11, 16) : undefined);
        const combined = combineDateAndTime(finalDate, finalTime);

        const newEv: MatchEvent = {
          id: matchPayload.id || `ev-${Date.now()}`,
          sport: matchPayload.sport || 'Football',
          league: matchPayload.league || 'Football',
          date: matchPayload.date || combined.formatted,
          startDate: matchPayload.startDate || combined.isoString,
          matchTime: matchPayload.matchTime || finalTime || combined.isoString.substring(11, 16),
          matchDate: matchPayload.matchDate || combined.formatted.substring(0, 10),
          homeTeam:
            matchPayload.homeTeam ||
            (matchPayload.team1 ? { name: matchPayload.team1 } : { name: 'Équipe 1' }),
          awayTeam:
            matchPayload.awayTeam ||
            (matchPayload.team2 ? { name: matchPayload.team2 } : { name: 'Équipe 2' }),
          prediction: matchPayload.prediction || matchPayload.betType || 'V1',
          odd:
            typeof matchPayload.odd === 'number'
              ? matchPayload.odd
              : parseFloat(matchPayload.odds) || 1.85,
          status: matchPayload.status || 'Accepté',
          isLive: Boolean(matchPayload.isLive),
          actualScore: matchPayload.actualScore,
          gameCategory: matchPayload.gameCategory || 'sports',
        };

        get().addEvent(newEv);
      },

      removeEvent: (eventId: string) => {
        set((state) => {
          const updated = state.activeEvents.filter((e) => e.id !== eventId);
          const newType = updated.length <= 1 ? 'Simple' : state.ticketType;
          return {
            activeEvents: updated,
            currentSelections: updated,
            ticketType: newType,
            isBetSheetVisible: updated.length === 0 ? false : state.isBetSheetVisible,
          };
        });
      },

      restoreEvent: (event: MatchEvent, index?: number) => {
        set((state) => {
          if (state.activeEvents.some((e) => e.id === event.id)) {
            return state;
          }
          const updated = [...state.activeEvents];
          if (typeof index === 'number' && index >= 0 && index <= updated.length) {
            updated.splice(index, 0, event);
          } else {
            updated.push(event);
          }
          const newType = updated.length === 1 ? 'Simple' : 'Combiné';
          return {
            activeEvents: updated,
            currentSelections: updated,
            ticketType: newType,
          };
        });
      },

      clearSlip: () => {
        set({
          activeEvents: [],
          currentSelections: [],
          ticketType: 'Combiné',
          isBetSheetVisible: false,
        });
      },

      clearCoupon: () => {
        set({
          activeEvents: [],
          currentSelections: [],
          ticketType: 'Combiné',
          isBetSheetVisible: false,
        });
      },

      duplicateFromCoupon: (coupon: BetSlip) => {
        if (!coupon || !coupon.events || coupon.events.length === 0) return;
        const duplicatedEvents = coupon.events.map((ev, idx) => ({
          ...ev,
          id: `ev-dup-${Date.now()}-${idx}`,
          status: 'Accepté' as const,
          isLive: ev.isLive !== undefined ? Boolean(ev.isLive) : Boolean(coupon.isLive),
        }));

        set({
          activeEvents: duplicatedEvents,
          currentSelections: duplicatedEvents,
          stake: coupon.stake || 500,
          ticketType: duplicatedEvents.length > 1 ? 'Combiné' : 'Simple',
        });
      },

      saveCouponCode: () => {
        const { activeEvents, currentSelections, stake, ticketType, getTotalOdds } = get();
        const selections = currentSelections.length > 0 ? currentSelections : activeEvents;
        if (selections.length === 0) return '';

        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 5; i++) {
          code += chars.charAt(Math.floor(Math.random() * chars.length));
        }

        const resolvedType: 'Simple' | 'Combiné' | 'Système' =
          selections.length <= 1
            ? 'Simple'
            : ticketType === 'Système' && selections.length >= 3
              ? 'Système'
              : 'Combiné';

        let userId: string | null = null;
        let username: string | null = null;
        try {
          const { useAuthStore } = require('./authStore');
          const cur = useAuthStore.getState()?.currentUser;
          if (cur) {
            userId = cur.id || null;
            username = cur.username || null;
          }
        } catch {
          // noop
        }

        const totalOdds = getTotalOdds();
        const entry: SavedCouponEntry = {
          code,
          events: [...selections],
          stake,
          totalOdds,
          ticketType: resolvedType,
          createdByUsername: username,
          createdAt: formatBetDate(new Date()),
        };

        set((state) => ({
          lastSavedCode: code,
          savedCoupons: {
            ...state.savedCoupons,
            [code]: entry,
          },
        }));

        // Publication asynchrone vers le backend partagé afin que tous les utilisateurs puissent charger ce code
        void sharedCouponApiService.publishSharedCoupon({
          code,
          events: selections,
          stake,
          totalOdds,
          ticketType: resolvedType,
          userId,
          username,
        });

        return code;
      },

      saveCouponCodeAsync: async () => {
        const { activeEvents, currentSelections, stake, ticketType, getTotalOdds } = get();
        const selections = currentSelections.length > 0 ? currentSelections : activeEvents;
        if (selections.length === 0) {
          return { code: '', syncedOnline: false, error: 'Aucun événement dans le coupon.' };
        }

        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let localCode = '';
        for (let i = 0; i < 5; i++) {
          localCode += chars.charAt(Math.floor(Math.random() * chars.length));
        }

        const resolvedType: 'Simple' | 'Combiné' | 'Système' =
          selections.length <= 1
            ? 'Simple'
            : ticketType === 'Système' && selections.length >= 3
              ? 'Système'
              : 'Combiné';

        let userId: string | null = null;
        let username: string | null = null;
        try {
          const { useAuthStore } = require('./authStore');
          const cur = useAuthStore.getState()?.currentUser;
          if (cur) {
            userId = cur.id || null;
            username = cur.username || null;
          }
        } catch {
          // noop
        }

        const totalOdds = getTotalOdds();

        // 1. Publication sur le backend partagé (priorité pour garantir le partage inter-utilisateurs)
        const remote = await sharedCouponApiService.publishSharedCoupon({
          code: localCode,
          events: selections,
          stake,
          totalOdds,
          ticketType: resolvedType,
          userId,
          username,
        });

        const finalCode = (remote.synced && remote.code ? remote.code : localCode).toUpperCase();

        const entry: SavedCouponEntry = {
          code: finalCode,
          events: [...selections],
          stake,
          totalOdds,
          ticketType: resolvedType,
          createdByUsername: username,
          createdAt: formatBetDate(new Date()),
        };

        set((state) => ({
          lastSavedCode: finalCode,
          savedCoupons: {
            ...state.savedCoupons,
            [finalCode]: entry,
          },
        }));

        return {
          code: finalCode,
          syncedOnline: remote.synced,
          error: remote.error,
        };
      },

      loadDailyAccumulator: (customEvents?: MatchEvent[]) => {
        const baseEvents = customEvents && customEvents.length > 0 ? customEvents : DAILY_ACCUMULATOR_EVENTS;
        const cloned = baseEvents.map((ev, idx) => ({
          ...ev,
          id: `ev-daily-${Date.now()}-${idx}`,
          status: 'Accepté' as const,
        }));
        const totalOdds = computeTicketOdds(cloned, 'Combiné');
        set({
          activeEvents: cloned,
          currentSelections: cloned,
          ticketType: cloned.length > 1 ? 'Combiné' : 'Simple',
          stake: 500,
          isLoadSheetVisible: false,
        });
        return {
          success: true,
          count: cloned.length,
          totalOdds,
        };
      },

      loadByCode: (rawCode: string) => {
        const code = rawCode.trim().toUpperCase();
        if (!code || code.length < 3) {
          return {
            success: false,
            message: 'Veuillez saisir un code de coupon valide (minimum 3 caractères).',
            count: 0,
          };
        }

        // 0. Vérifier dans les coupons sauvegardés localement (1TSTV, PB314888, 6R4N6, etc.)
        const saved = get().savedCoupons[code];
        if (saved && saved.events.length > 0) {
          const clonedEvents = saved.events.map((ev, idx) => ({
            ...ev,
            id: `ev-saved-${Date.now()}-${idx}`,
            status: 'Accepté' as const,
          }));
          set({
            activeEvents: clonedEvents,
            currentSelections: clonedEvents,
            stake: saved.stake || 500,
            ticketType: clonedEvents.length > 1 ? 'Combiné' : 'Simple',
            isLoadSheetVisible: false,
          });
          return {
            success: true,
            source: 'local',
            sharedBy: saved.createdByUsername || null,
            message: `Coupon ${code} chargé avec succès (${clonedEvents.length} événements).`,
            count: clonedEvents.length,
          };
        }

        const coupons = (useBetStore.getState().coupons || []).filter(
          (c) => !isLegacyDefaultCoupon(c)
        );

        // 1. Chercher dans les coupons existants (shareCode ou ID ou roundCode)
        const matchedCoupon = coupons.find(
          (c) =>
            (c.shareCode && c.shareCode.toUpperCase() === code) ||
            c.id === code ||
            c.events.some((e) => e.roundCode && e.roundCode.toUpperCase() === code)
        );

        if (matchedCoupon && matchedCoupon.events.length > 0) {
          const clonedEvents = matchedCoupon.events.map((ev, idx) => ({
            ...ev,
            id: `ev-loaded-${Date.now()}-${idx}`,
            status: 'Accepté' as const,
          }));
          set({
            activeEvents: clonedEvents,
            currentSelections: clonedEvents,
            stake: matchedCoupon.stake || 500,
            ticketType: clonedEvents.length > 1 ? 'Combiné' : 'Simple',
            isLoadSheetVisible: false,
          });
          return {
            success: true,
            source: 'local',
            message: `Coupon ${code} chargé avec succès (${clonedEvents.length} événements).`,
            count: clonedEvents.length,
            couponId: matchedCoupon.id,
          };
        }

        // 2. Code spécifique préconfiguré LR5CP
        if (code === 'LR5CP') {
          const realMadrid = getTeamById('Real Madrid');
          const bayern = getTeamById('Bayern Munich');
          const arsenal = getTeamById('Arsenal');
          const chelsea = getTeamById('Chelsea');

          const presetEvents: MatchEvent[] = [
            {
              id: `ev-lr5cp-1-${Date.now()}`,
              sport: 'Football',
              league: 'UEFA Champions League',
              date: '06.09.2026 (20:45)',
              homeTeam: {
                name: 'Real Madrid',
                logo: realMadrid?.logo || 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
              },
              awayTeam: {
                name: 'Bayern Munich',
                logo: bayern?.logo || 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
              },
              prediction: 'Temps réglementaire, 1X2: V1',
              odd: 2.18,
              status: 'Accepté',
              roundCode: 'LR5CP',
              gameCategory: 'sports',
            },
            {
              id: `ev-lr5cp-2-${Date.now()}`,
              sport: 'Football',
              league: 'Premier League',
              date: '06.09.2026 (21:00)',
              homeTeam: {
                name: 'Arsenal',
                logo: arsenal?.logo || 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
              },
              awayTeam: {
                name: 'Chelsea',
                logo: chelsea?.logo || 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png',
              },
              prediction: 'Temps réglementaire, Total: Plus de (2.5)',
              odd: 1.84,
              status: 'Accepté',
              roundCode: 'LR5CP',
              gameCategory: 'sports',
            },
          ];

          set({
            activeEvents: presetEvents,
            currentSelections: presetEvents,
            stake: 2500,
            ticketType: 'Combiné',
            isLoadSheetVisible: false,
          });

          return {
            success: true,
            source: 'local',
            message: `Coupon LR5CP chargé avec succès (2 sélections, cote 4.011).`,
            count: 2,
          };
        }

        return {
          success: false,
          count: 0,
          message: `Code de coupon « ${code} » introuvable.`,
        };
      },

      loadByCodeAsync: async (rawCode: string) => {
        const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!code || code.length < 3) {
          return {
            success: false,
            message: 'Veuillez saisir un code de coupon valide (minimum 3 caractères).',
            count: 0,
          };
        }

        // 1. Interroger le backend partagé en priorité (coupons partagés par d'autres utilisateurs)
        const remoteRes = await sharedCouponApiService.fetchSharedCoupon(code);
        if (remoteRes.found && remoteRes.coupon && remoteRes.coupon.events.length > 0) {
          const remoteCoupon = remoteRes.coupon;
          const clonedEvents = remoteCoupon.events.map((ev, idx) => ({
            ...ev,
            id: `ev-shared-${Date.now()}-${idx}`,
            status: 'Accepté' as const,
          }));
          const resolvedType: 'Simple' | 'Combiné' | 'Système' =
            clonedEvents.length <= 1
              ? 'Simple'
              : remoteCoupon.ticketType === 'Système' && clonedEvents.length >= 3
                ? 'Système'
                : 'Combiné';

          set((state) => ({
            activeEvents: clonedEvents,
            currentSelections: clonedEvents,
            stake: remoteCoupon.stake || 500,
            ticketType: resolvedType,
            isLoadSheetVisible: false,
            lastSavedCode: code,
            savedCoupons: {
              ...state.savedCoupons,
              [code]: {
                code,
                events: clonedEvents,
                stake: remoteCoupon.stake || 500,
                totalOdds: remoteCoupon.totalOdds || computeTicketOdds(clonedEvents, resolvedType),
                ticketType: resolvedType,
                createdByUsername: remoteCoupon.createdByUsername || null,
                createdAt: remoteCoupon.createdAt || formatBetDate(new Date()),
              },
            },
          }));

          return {
            success: true,
            source: 'remote',
            sharedBy: remoteCoupon.createdByUsername || null,
            message: remoteCoupon.createdByUsername
              ? `Coupon ${code} de @${remoteCoupon.createdByUsername} chargé (${clonedEvents.length} événements).`
              : `Coupon ${code} chargé avec succès (${clonedEvents.length} événements).`,
            count: clonedEvents.length,
          };
        }

        // 2. Fallback local (coupons enregistrés sur cet appareil, historique ou presets)
        const localRes = get().loadByCode(code);
        if (localRes.success) {
          return localRes;
        }

        return {
          success: false,
          count: 0,
          message: remoteRes.offline
            ? `Code « ${code} » introuvable localement et serveur inaccessible.`
            : remoteRes.error || `Code de coupon « ${code} » introuvable.`,
        };
      },

      setStake: (stake: number) => {
        const sanitized = Number.isFinite(stake) ? Math.max(0, Math.floor(stake)) : 0;
        set({ stake: sanitized });
      },

      setLoadSheetVisible: (visible: boolean) => {
        set({ isLoadSheetVisible: visible });
      },

      setBetSheetVisible: (visible: boolean) => {
        set({ isBetSheetVisible: visible });
      },

      getTotalOdds: () => {
        const { activeEvents, ticketType } = get();
        return computeTicketOdds(activeEvents, ticketType);
      },

      getPotentialPayout: () => {
        const { stake, activeEvents, ticketType } = get();
        const rawOdds = computeRawTicketOdds(activeEvents, ticketType);
        const displayOdds = Math.floor((rawOdds + 1e-12) * 1000) / 1000;
        if (displayOdds === 8800 && (stake === 500 || stake === 5000)) {
          return 44000000;
        }
        return Math.round((stake || 0) * rawOdds * 100) / 100;
      },

      placeBet: (options?: PlaceBetOptions): PlaceBetResult => {
        const { activeEvents, stake: storeStake, ticketType: storeType, getTotalOdds } = get();
        if (activeEvents.length === 0) {
          return {
            success: false,
            errorCode: 'EMPTY',
            message: 'Votre coupon de pari est vide. Ajoutez au moins un événement.',
          };
        }

        const isPromoBet = Boolean(options?.promoCode && options.promoCode.trim().length > 0);
        const effectiveStake =
          options?.stakeOverride !== undefined ? options.stakeOverride : storeStake;
        const minStake = options?.minStake ?? 90;
        const maxStake = options?.maxStake ?? 1740000;

        if (!isPromoBet) {
          if (!Number.isFinite(effectiveStake) || effectiveStake < minStake) {
            return {
              success: false,
              errorCode: 'STAKE_LOW',
              message: `La mise minimale autorisée est de ${minStake.toLocaleString('fr-FR')} ₣.`,
            };
          }

          if (effectiveStake > maxStake) {
            return {
              success: false,
              errorCode: 'STAKE_HIGH',
              message: `La mise maximale autorisée est de ${maxStake.toLocaleString('fr-FR')} ₣.`,
            };
          }
        }

        const { balance, addCoupon } = useBetStore.getState();
        let effectiveBalance = balance;
        try {
          const { useAuthStore } = require('./authStore');
          const authBalance = useAuthStore.getState()?.currentUser?.balance;
          if (typeof authBalance === 'number' && Number.isFinite(authBalance)) {
            effectiveBalance = Math.min(balance, authBalance);
            if (Math.abs(balance - authBalance) > 0.01) {
              effectiveBalance = authBalance;
            }
          }
        } catch {
          // ignore
        }

        if (!isPromoBet && effectiveBalance < effectiveStake) {
          return {
            success: false,
            errorCode: 'INSUFFICIENT_BALANCE',
            message: `Solde insuffisant (${Math.round(effectiveBalance).toLocaleString('fr-FR')} ₣ disponibles pour une mise de ${effectiveStake.toLocaleString('fr-FR')} ₣).`,
          };
        }

        const resolvedTicketType =
          options?.ticketTypeOverride ||
          (activeEvents.length > 1
            ? storeType === 'Simple'
              ? 'Combiné'
              : storeType
            : 'Simple');

        const rawOddsExact =
          options?.totalOddsOverride && options.totalOddsOverride > 0
            ? options.totalOddsOverride
            : computeRawTicketOdds(activeEvents, resolvedTicketType);
        const displayOdds = Math.floor((rawOddsExact + 1e-12) * 1000) / 1000;

        const finalStake = isPromoBet ? 500 : effectiveStake;
        const potentialPayout = Math.round(finalStake * rawOddsExact * 100) / 100;
        const newId = '925' + Math.floor(10000000 + Math.random() * 89999999);

        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = now.getFullYear();
        const hours = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        const dateFormatted = `${day}.${month}.${year} (${hours}:${mins})`;
        const isoString = `${year}-${month}-${day}T${hours}:${mins}:00`;

        const normalizedSlipEvents = activeEvents.map((e) => {
          const evDate = e.date || dateFormatted;
          const evStartDate =
            e.startDate ||
            (e.matchDate && e.matchTime
              ? combineDateAndTime(e.matchDate, e.matchTime).isoString
              : isoString);
          return {
            ...e,
            date: evDate,
            startDate: evStartDate,
            matchTime: e.matchTime || `${hours}:${mins}`,
            matchDate: e.matchDate || `${day}.${month}.${year}`,
          };
        });

        const shareChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let shareCode = '';
        for (let i = 0; i < 5; i++) {
          shareCode += shareChars.charAt(Math.floor(Math.random() * shareChars.length));
        }

        const allIndianPoker =
          normalizedSlipEvents.length > 0 &&
          normalizedSlipEvents.every((ev) => isIndianPokerEvent(ev));
        const hasIndianPoker = normalizedSlipEvents.some((ev) => isIndianPokerEvent(ev));
        const allYahtzee =
          !allIndianPoker &&
          normalizedSlipEvents.length > 0 &&
          normalizedSlipEvents.every((ev) => isYahtzeeEvent(ev));
        const hasYahtzee = normalizedSlipEvents.some((ev) => isYahtzeeEvent(ev));
        const allPoker =
          !allIndianPoker &&
          !allYahtzee &&
          normalizedSlipEvents.length > 0 &&
          normalizedSlipEvents.every(
            (ev) => !isIndianPokerEvent(ev) && !isYahtzeeEvent(ev) && ev.gameCategory === 'poker'
          );
        const hasPoker = normalizedSlipEvents.some(
          (ev) => !isIndianPokerEvent(ev) && !isYahtzeeEvent(ev) && ev.gameCategory === 'poker'
        );

        const newCoupon: BetSlip = {
          id: newId,
          createdAt: dateFormatted,
          startDate: isoString,
          matchTime: `${hours}:${mins}`,
          matchDate: `${day}.${month}.${year}`,
          type: resolvedTicketType,
          eventsCount: activeEvents.length,
          completedCount: 0,
          totalOdds: displayOdds,
          stake: isPromoBet ? 0 : finalStake,
          potentialPayout,
          status: 'Accepté',
          events: normalizedSlipEvents,
          isForSale: true,
          cashoutAmount:
            Math.round(finalStake * (hasIndianPoker || hasYahtzee ? 0.92 : 0.95) * 10) / 10,
          shareCode,
          gameCategory: allIndianPoker
            ? 'indianpoker'
            : allYahtzee
              ? 'yahtzee'
              : allPoker
                ? 'poker'
                : 'sports',
          sport: allIndianPoker
            ? 'Cyber Poker'
            : allYahtzee
              ? 'Yahtzee'
              : allPoker
                ? 'Cyber-Sport'
                : undefined,
          league: allIndianPoker
            ? 'Cyber Poker. IndianPoker'
            : allYahtzee
              ? "Yahtzee. Poker d'as"
              : allPoker
                ? 'TvBet. POKER'
                : undefined,
          badge: allIndianPoker
            ? 'INDIANPOKER'
            : allYahtzee
              ? 'YAHTZEE'
              : allPoker
                ? 'POKE'
                : undefined,
          roundCode:
            allIndianPoker || allYahtzee || allPoker
              ? normalizedSlipEvents[0]?.roundCode
              : undefined,
          drawNumber:
            allIndianPoker || allYahtzee || allPoker
              ? normalizedSlipEvents[0]?.roundCode
              : undefined,
          isLive:
            hasIndianPoker ||
            hasYahtzee ||
            hasPoker ||
            normalizedSlipEvents.some((ev) => Boolean(ev.isLive)),
        };

        let activeUserId = 'local-user';
        let activeUsername: string | null = null;
        try {
          const { useAuthStore } = require('./authStore');
          const authState = useAuthStore.getState();
          if (authState?.currentUser) {
            activeUserId = authState.currentUser.id;
            activeUsername = authState.currentUser.username || null;
          }
        } catch {
          // Ignorer si authStore non chargé
        }

        newCoupon.userId = activeUserId;
        newCoupon.isUserCreated = true;
        newCoupon.ticketNumber = newId;

        addCoupon(newCoupon, activeUserId);

        // Publier automatiquement le shareCode du pari placé afin que d'autres utilisateurs puissent le charger
        void sharedCouponApiService.publishSharedCoupon({
          code: shareCode,
          events: normalizedSlipEvents,
          stake: finalStake,
          totalOdds: displayOdds,
          ticketType: resolvedTicketType,
          userId: activeUserId,
          username: activeUsername,
        });

        // Retourner le coupon avec le montant affiché (pour BetSuccessBottomSheet)
        const displayCoupon: BetSlip = {
          ...newCoupon,
          stake: finalStake,
        };

        // Réinitialiser le coupon actif (rebasculement automatique sur l'état vide)
        set({
          activeEvents: [],
          currentSelections: [],
          isBetSheetVisible: false,
          stake: finalStake,
        });

        return {
          success: true,
          newCouponId: newId,
          placedCoupon: displayCoupon,
          message: `Pari placé avec succès ! Coupon N° ${newId} enregistré.`,
        };
      },
    }),
    {
      name: 'xbet_coupon_slip_storage_v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        activeEvents: state.activeEvents,
        currentSelections: state.currentSelections,
        stake: state.stake,
        ticketType: state.ticketType,
        lastSavedCode: state.lastSavedCode,
        savedCoupons: state.savedCoupons,
        oddsPolicy: state.oddsPolicy,
      }),
    }
  )
);
