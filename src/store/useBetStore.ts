import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BetSlip, BetStatus, CustomLeague, CustomTeam, MatchEvent } from '../types/bet';
import { generateRealisticPokerDraw, generateShareCode, normalizeTicketIdPrefix } from '../utils/pokerEngine';
import {
  adaptEventResultToPrediction,
  normalizeBetSelectionLabel,
  ensureTwoHalvesScoreFormat,
} from '../utils/scoreAdapter';
import {
  isYahtzeeEvent,
  normalizeYahtzeePredictionLabel,
  generateYahtzeeDrawForPrediction,
} from '../utils/yahtzeeEngine';
import {
  isIndianPokerEvent,
  normalizeIndianPokerPredictionLabel,
  generateIndianPokerDrawForPrediction,
} from '../utils/indianPokerEngine';
import { betApiService } from '../services/betApiService';
import { sharedCouponApiService } from '../services/sharedCouponApiService';
import { combineDateAndTime, formatBetDate } from '../utils/dateFormatter';
import {
  PRELOADED_FOOTBALL_LEAGUES,
  PRELOADED_FOOTBALL_TEAMS,
} from '../data/customFootballCatalog';
import { isLegacyDefaultCoupon } from '../constants/legacyDefaultCoupons';

export { isLegacyDefaultCoupon };

interface BetState {
  balance: number;
  activeSlip: MatchEvent[];
  coupons: BetSlip[];
  deletedCouponIds: string[];
  customLeagues: CustomLeague[];
  customTeams: CustomTeam[];

  // Actions
  addCoupon: (coupon: BetSlip, userId?: string) => void;
  addMatchToBetCoupon: (matchPayload: any) => void;
  updateCouponStatus: (couponId: string, status: BetStatus) => void;
  validateCouponWithResult: (
    couponId: string,
    isWon: boolean,
    customScores?: {
      [eventId: string]:
        | string
        | {
            scoreFinal?: string;
            halftimeScore?: string;
            prediction?: string;
            odd?: number;
          };
    }
  ) => void;
  updateEventScore: (
    couponId: string,
    eventId: string,
    score: string,
    status: BetStatus,
    halftimeScore?: string,
    prediction?: string,
    odd?: number
  ) => void;
  toggleCashout: (couponId: string, amount?: number) => void;
  executeCashout: (couponId: string) => void;
  duplicateCoupon: (couponId: string) => MatchEvent[];
  deleteCoupon: (couponId: string) => void;
  deleteCoupons: (couponIds: string[]) => void;
  setBalance: (amount: number) => void;
  deposit: (amount: number) => void;
  withdraw: (amount: number) => void;
  addCustomLeague: (league: CustomLeague) => void;
  removeCustomLeague: (leagueId: string) => void;
  addCustomTeam: (team: CustomTeam) => void;
  removeCustomTeam: (teamId: string) => void;
  syncUserBets: (userId: string) => Promise<void>;
  getCouponsForUser: (userId?: string) => BetSlip[];
}

const INITIAL_COUPONS: BetSlip[] = [];

const roundMoney = (val: number): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
};

const isPaidCouponStatus = (status?: string | null): boolean => {
  const s = String(status || '').trim().toLowerCase();
  return (
    s === 'payé' ||
    s === 'paye' ||
    s === 'gagné' ||
    s === 'gagne' ||
    s === 'gain' ||
    s === 'paid'
  );
};

const computeCouponWinPayout = (coupon: BetSlip): number => {
  const pot = Number(coupon.potentialPayout);
  if (Number.isFinite(pot) && pot > 0) return roundMoney(pot);
  const act = Number(coupon.actualPayout);
  if (Number.isFinite(act) && act > 0) return roundMoney(act);
  const stake = Number(coupon.stake) || 0;
  const odds = Number(coupon.totalOdds) || 1;
  return roundMoney(stake * odds);
};

const INITIAL_LEAGUES: CustomLeague[] = [
  ...PRELOADED_FOOTBALL_LEAGUES,
  {
    id: 'custo-1',
    name: 'Tournoi des Champions Studio',
    sport: 'Football',
    country: 'International',
    icon: 'trophy',
    logo: 'https://media.api-sports.io/football/leagues/2.png',
    category: 'custom',
  },
  {
    id: 'custo-2',
    name: 'Super Ligue des Quartiers',
    sport: 'Football',
    country: 'France',
    icon: 'shield',
    logo: 'https://media.api-sports.io/football/leagues/61.png',
    category: 'custom',
  },
  {
    id: 'custo-3',
    name: 'E-Soccer Cyber Cup 2026',
    sport: 'Cyber-Sport',
    country: 'Global',
    icon: 'game-controller',
    logo: 'https://media.api-sports.io/football/leagues/1.png',
    category: 'custom',
  },
];

const INITIAL_TEAMS: CustomTeam[] = [
  ...PRELOADED_FOOTBALL_TEAMS,
  { id: 'ct1', leagueId: 'custo-1', name: 'FC Stars Studio', shortName: 'FCS', country: 'France', logo: 'https://media.api-sports.io/football/teams/85.png' },
  { id: 'ct2', leagueId: 'custo-1', name: 'Olympique Galactique', shortName: 'OLG', country: 'France', logo: 'https://media.api-sports.io/football/teams/541.png' },
  { id: 'ct3', leagueId: 'custo-1', name: 'Athletic Red Bulls', shortName: 'ARB', country: 'Espagne', logo: 'https://media.api-sports.io/football/teams/173.png' },
  { id: 'ct4', leagueId: 'custo-1', name: 'Inter Cyber Stars', shortName: 'ICS', country: 'Italie', logo: 'https://media.api-sports.io/football/teams/505.png' },
  { id: 'ct5', leagueId: 'custo-2', name: 'AS Belleville', shortName: 'BEL', country: 'France', logo: 'https://media.api-sports.io/football/teams/116.png' },
  { id: 'ct6', leagueId: 'custo-2', name: 'Étoile de Montmartre', shortName: 'EDM', country: 'France', logo: 'https://media.api-sports.io/football/teams/111.png' },
  { id: 'ct7', leagueId: 'custo-3', name: 'Cyber Titans', shortName: 'CYB', country: 'Global', logo: 'https://media.api-sports.io/football/teams/50.png' },
  { id: 'ct8', leagueId: 'custo-3', name: 'Neo Warriors', shortName: 'NEO', country: 'Global', logo: 'https://media.api-sports.io/football/teams/529.png' },
];

export const useBetStore = create<BetState>()(
  persist(
    (set, get) => ({
      balance: 26522743.89,
      activeSlip: [],
      coupons: [],
      deletedCouponIds: [],
      customLeagues: INITIAL_LEAGUES,
      customTeams: INITIAL_TEAMS,

      addCoupon: (coupon: BetSlip, userId?: string) => {
        // Exclure formellement les mini-jeux (crash, kamikaze, apple, etc.) de l'historique des paris sportifs
        const gCat = (coupon.gameCategory || '').toLowerCase();
        const firstEvCat = (coupon.events?.[0]?.gameCategory || '').toLowerCase();
        const firstEvSport = (coupon.events?.[0]?.sport || '').toLowerCase();
        const firstEvLeague = (coupon.events?.[0]?.league || '').toLowerCase();
        const firstEvBadge = (coupon.events?.[0]?.badge || '').toLowerCase();

        const isMiniGame =
          ['crash', 'apple', 'kamikaze', 'royal_feast', 'minigame', 'arcade', '1xgames'].includes(gCat) ||
          ['crash', 'apple', 'kamikaze', 'royal_feast', 'minigame', 'arcade', '1xgames'].includes(firstEvCat) ||
          firstEvBadge === 'crash' ||
          firstEvBadge === 'apple' ||
          firstEvBadge === 'kamikaze' ||
          firstEvSport.includes('mini-jeu') ||
          firstEvSport.includes('mini-game') ||
          firstEvLeague.includes('crash') ||
          firstEvLeague.includes('apple of fortune') ||
          firstEvLeague.includes('kamikaze') ||
          firstEvLeague.includes('1xgames');

        if (isMiniGame) {
          // Les mini-jeux gèrent directement le solde et ne doivent pas apparaître dans l'historique des paris
          return;
        }

        let targetUserId = userId || coupon.userId;
        if (!targetUserId || targetUserId === 'user-demo-1') {
          try {
            const { useAuthStore } = require('./authStore');
            targetUserId = useAuthStore.getState().currentUser?.id;
          } catch (e) {}
        }
        targetUserId =
          targetUserId && targetUserId !== 'user-demo-1' ? targetUserId : 'local-user';

        // Horodatage strict : combine date et heure sans décalage
        const combined = combineDateAndTime(
          coupon.matchDate || coupon.startDate || coupon.createdAt,
          coupon.matchTime
        );

        const normalizedCouponId = normalizeTicketIdPrefix(coupon.id);

        // Normalisation de chaque événement avec conservation stricte de son heure de début et un ID scoppé au coupon
        const normalizedEvents = (coupon.events || []).map((ev, idx) => {
          const evTime = ev.matchTime || coupon.matchTime || combined.isoString.substring(11, 16);
          const evDate = ev.matchDate || coupon.matchDate;
          const evCombined = combineDateAndTime(ev.startDate || ev.date || evDate, evTime);
          const evHomeName = typeof ev.homeTeam === 'string' ? ev.homeTeam : ev.homeTeam?.name;
          const evAwayName = typeof ev.awayTeam === 'string' ? ev.awayTeam : ev.awayTeam?.name;
          const isYahtzeeEv = isYahtzeeEvent(ev);
          const isPokerOrBonus =
            !isYahtzeeEv &&
            (String(ev.sport || '').toUpperCase().includes('POKER') ||
              String(ev.sport || '').toUpperCase() === 'BONUS');
          const rawEvId = String(ev.id || `ev-${idx + 1}`).trim();
          const scopedEvId = rawEvId.includes(normalizedCouponId)
            ? rawEvId
            : `item_${normalizedCouponId}_${idx + 1}_${rawEvId.replace(/[^a-zA-Z0-9_-]/g, '').slice(-12) || 'ev'}`;

          return {
            ...ev,
            id: scopedEvId,
            prediction: isYahtzeeEv
              ? normalizeYahtzeePredictionLabel(ev.prediction)
              : isPokerOrBonus
                ? ev.prediction
                : normalizeBetSelectionLabel(ev.prediction, evHomeName, evAwayName),
            date: ev.date || evCombined.formatted,
            startDate: ev.startDate || evCombined.isoString,
            matchTime: ev.matchTime || evTime,
            matchDate: ev.matchDate || evDate || combined.formatted.substring(0, 10),
          };
        });

        const couponWithUser: BetSlip = {
          ...coupon,
          id: normalizedCouponId,
          userId: targetUserId,
          isUserCreated: true,
          ticketNumber: normalizeTicketIdPrefix(coupon.ticketNumber || normalizedCouponId),
          createdAt: coupon.createdAt || combined.formatted,
          startDate: coupon.startDate || combined.isoString,
          matchTime: coupon.matchTime || combined.isoString.substring(11, 16),
          matchDate: coupon.matchDate || combined.formatted.substring(0, 10),
          events: normalizedEvents,
        };

        set((state) => ({
          coupons: [couponWithUser, ...state.coupons.filter((c) => c.id !== couponWithUser.id)],
          balance: roundMoney(Math.max(0, Number(state.balance) - (Number(coupon.stake) || 0))),
        }));

        // Sauvegarde asynchrone sur le backend
        if (targetUserId && targetUserId !== 'local-user') {
          betApiService.saveBetToBackend(couponWithUser, targetUserId);
        }

        // Publier également le code de partage du coupon afin que tous les utilisateurs puissent le charger
        if (couponWithUser.shareCode && couponWithUser.events.length > 0) {
          let username: string | null = null;
          try {
            const { useAuthStore } = require('./authStore');
            username = useAuthStore.getState()?.currentUser?.username || null;
          } catch {
            // noop
          }
          const resolvedType: 'Simple' | 'Combiné' | 'Système' =
            couponWithUser.events.length <= 1
              ? 'Simple'
              : couponWithUser.type === 'Système'
                ? 'Système'
                : 'Combiné';
          void sharedCouponApiService.publishSharedCoupon({
            code: couponWithUser.shareCode,
            events: couponWithUser.events,
            stake: Number(couponWithUser.stake) || 500,
            totalOdds: Number(couponWithUser.totalOdds) || 1,
            ticketType: resolvedType,
            userId: targetUserId,
            username,
          });
        }
      },

      addMatchToBetCoupon: (matchPayload: any) => {
        const finalDate = matchPayload.matchDate || matchPayload.date || matchPayload.startDate;
        const finalTime = matchPayload.matchTime || (matchPayload.startDate ? matchPayload.startDate.substring(11, 16) : undefined);
        const combined = combineDateAndTime(finalDate, finalTime);
        const homeObj = matchPayload.homeTeam || (matchPayload.team1 ? { name: matchPayload.team1 } : { name: 'Équipe 1' });
        const awayObj = matchPayload.awayTeam || (matchPayload.team2 ? { name: matchPayload.team2 } : { name: 'Équipe 2' });
        const homeName = typeof homeObj === 'string' ? homeObj : homeObj?.name;
        const awayName = typeof awayObj === 'string' ? awayObj : awayObj?.name;
        const rawPred = matchPayload.prediction || matchPayload.betType || '1X2. V1';

        const newEv: MatchEvent = {
          id: matchPayload.id || `ev-${Date.now()}`,
          sport: matchPayload.sport || 'Football',
          league: matchPayload.league || 'Football',
          date: matchPayload.date || combined.formatted,
          startDate: matchPayload.startDate || combined.isoString,
          matchTime: matchPayload.matchTime || finalTime || combined.isoString.substring(11, 16),
          matchDate: matchPayload.matchDate || combined.formatted.substring(0, 10),
          homeTeam: homeObj,
          awayTeam: awayObj,
          prediction: normalizeBetSelectionLabel(rawPred, homeName, awayName),
          odd: typeof matchPayload.odd === 'number' ? matchPayload.odd : (parseFloat(matchPayload.odds) || 1.85),
          status: matchPayload.status || 'Accepté',
          isLive: Boolean(matchPayload.isLive),
          actualScore: matchPayload.actualScore,
          gameCategory: matchPayload.gameCategory || 'sports',
        };

        set((state) => ({
          activeSlip: [...state.activeSlip, newEv],
        }));

        // Synchroniser également avec couponStore si initialisé
        try {
          const { useCouponStore } = require('./couponStore');
          useCouponStore.getState().addEvent(newEv);
        } catch (e) {}
      },

      updateCouponStatus: (couponId: string, status: BetStatus) => {
        let actualPayout = 0;
        set((state) => {
          let balanceDelta = 0;
          const updatedCoupons = state.coupons.map((c) => {
            if (c.id !== couponId) return c;
            const wasPaid = isPaidCouponStatus(c.status);
            const isWinning = isPaidCouponStatus(status);
            const isLost = status === 'Perdu' || status === 'Perte';
            const isSettled = isWinning || isLost || status === 'Annulé';
            const winPayout = computeCouponWinPayout(c);
            actualPayout = isWinning ? winPayout : 0;

            if (isWinning && !wasPaid) {
              balanceDelta += winPayout;
            } else if (!isWinning && wasPaid) {
              balanceDelta -= Number(c.actualPayout) || winPayout;
            }

            const updatedEvents = c.events
              ? c.events.map((ev) => {
                  if (!isSettled) {
                    return {
                      ...ev,
                      status: 'Accepté' as BetStatus,
                    };
                  }
                  if (status === 'Annulé') {
                    return { ...ev, isLive: false };
                  }
                  const adapted = adaptEventResultToPrediction(ev, isWinning);
                  if (isIndianPokerEvent(ev)) {
                    const ipRes =
                      adapted.indianPokerResult ||
                      generateIndianPokerDrawForPrediction(
                        ev.prediction || '1X2. V1',
                        isWinning,
                        `${ev.id || ev.roundCode || c.id}`
                      );
                    return {
                      ...ev,
                      status: (isWinning ? 'Gain' : 'Perdu') as BetStatus,
                      isLive: false,
                      actualScore: `${ipRes.score1}:${ipRes.score2}`,
                      finalScore: `${ipRes.score1}:${ipRes.score2}`,
                      halftimeScore: ipRes.winningComboLine,
                      indianPokerResult: ipRes,
                    };
                  }
                  if (isYahtzeeEvent(ev)) {
                    const yzRes =
                      adapted.yahtzeeResult ||
                      generateYahtzeeDrawForPrediction(
                        ev.prediction || '1X2. V1',
                        isWinning,
                        `${ev.id || ev.roundCode || c.id}`
                      );
                    return {
                      ...ev,
                      status: (isWinning ? 'Gain' : 'Perdu') as BetStatus,
                      isLive: false,
                      actualScore: `${yzRes.score1}:${yzRes.score2}`,
                      finalScore: `${yzRes.score1}:${yzRes.score2}`,
                      halftimeScore: yzRes.diceLine,
                      yahtzeeResult: yzRes,
                    };
                  }
                  const completeScore = ensureTwoHalvesScoreFormat({
                    event: ev,
                    rawScoreFinal: ev.actualScore || ev.finalScore,
                    rawScoreDetail: ev.halftimeScore,
                    isWin: isWinning,
                  });
                  return {
                    ...ev,
                    status: (isWinning ? 'Gain' : 'Perdu') as BetStatus,
                    isLive: false,
                    actualScore: completeScore.scoreFinal,
                    halftimeScore: completeScore.scoreDetail,
                    pokerResult: adapted.pokerResult || ev.pokerResult,
                    mkResult: adapted.mkResult || ev.mkResult,
                  };
                })
              : c.events;

            return {
              ...c,
              status,
              isLive: isSettled ? false : c.isLive,
              events: updatedEvents,
              completedCount: isWinning || isLost ? c.eventsCount : 0,
              actualPayout,
            };
          });

          return {
            coupons: updatedCoupons,
            balance: roundMoney(Math.max(0, Number(state.balance) + balanceDelta)),
          };
        });
        betApiService.updateBetStatusOnBackend(couponId, status, actualPayout);
      },

      validateCouponWithResult: (
        couponId: string,
        isWon: boolean,
        customScores?: {
          [eventId: string]:
            | string
            | {
                scoreFinal?: string;
                halftimeScore?: string;
                prediction?: string;
                odd?: number;
              };
        }
      ) => {
        let finalStatus: BetStatus = isWon ? 'Payé' : 'Perdu';
        let payout = 0;
        let syncedItems: Array<{
          eventId: string;
          itemIndex: number;
          homeTeam?: string;
          awayTeam?: string;
          score: string;
          status: BetStatus;
          prediction?: string;
          odd?: number;
        }> = [];
        let updatedTotalOdds: number | undefined;
        let updatedPotentialPayout: number | undefined;

        set((state) => {
          let balanceChange = 0;
          const updatedCoupons = state.coupons.map((coupon) => {
            if (coupon.id !== couponId) return coupon;

            let anyOddChanged = false;
            const updatedEvents = coupon.events.map((event, idx) => {
              const evKey = event.id || `ev-${idx}`;
              const customEntry =
                (event.id ? customScores?.[event.id] : undefined) ?? customScores?.[evKey];
              const customFinal =
                typeof customEntry === 'string'
                  ? customEntry.includes('(')
                    ? customEntry.split('(')[0].trim()
                    : customEntry
                  : customEntry?.scoreFinal;
              const customDetail =
                typeof customEntry === 'string'
                  ? customEntry.includes('(')
                    ? customEntry
                    : undefined
                  : customEntry?.halftimeScore;
              const customPredRaw =
                typeof customEntry === 'object' && customEntry?.prediction
                  ? customEntry.prediction.trim()
                  : undefined;
              const customOddNum =
                typeof customEntry === 'object' &&
                typeof customEntry?.odd === 'number' &&
                Number.isFinite(customEntry.odd) &&
                customEntry.odd >= 1.01
                  ? customEntry.odd
                  : undefined;

              const isIndianPokerEv = isIndianPokerEvent(event);
              const isYahtzeeEv = !isIndianPokerEv && isYahtzeeEvent(event);
              const isPokerOrBonus =
                !isIndianPokerEv &&
                !isYahtzeeEv &&
                (event.gameCategory === 'poker' ||
                  String(event.sport || '').toUpperCase().includes('POKER') ||
                  String(event.sport || '').toUpperCase() === 'BONUS');
              const homeName =
                typeof event.homeTeam === 'string' ? event.homeTeam : event.homeTeam?.name;
              const awayName =
                typeof event.awayTeam === 'string' ? event.awayTeam : event.awayTeam?.name;

              const nextPrediction = customPredRaw
                ? isIndianPokerEv
                  ? normalizeIndianPokerPredictionLabel(customPredRaw)
                  : isYahtzeeEv
                    ? normalizeYahtzeePredictionLabel(customPredRaw)
                    : isPokerOrBonus
                      ? customPredRaw
                      : normalizeBetSelectionLabel(customPredRaw, homeName, awayName)
                : event.prediction;
              const nextOdd = customOddNum !== undefined ? customOddNum : event.odd;
              if (customOddNum !== undefined && customOddNum !== event.odd) {
                anyOddChanged = true;
              }

              const eventWithNewPred: MatchEvent = {
                ...event,
                prediction: nextPrediction,
                odd: nextOdd,
              };
              const adapted = adaptEventResultToPrediction(eventWithNewPred, isWon);

              if (isIndianPokerEv) {
                const ipRes =
                  adapted.indianPokerResult ||
                  generateIndianPokerDrawForPrediction(
                    nextPrediction || '1X2. V1',
                    isWon,
                    `${event.id || event.roundCode || coupon.id}`
                  );
                const nextIpEv: MatchEvent = {
                  ...eventWithNewPred,
                  status: (isWon ? 'Gain' : 'Perdu') as BetStatus,
                  isLive: false,
                  actualScore: `${ipRes.score1}:${ipRes.score2}`,
                  finalScore: `${ipRes.score1}:${ipRes.score2}`,
                  halftimeScore: ipRes.winningComboLine,
                  indianPokerResult: ipRes,
                };
                if (customPredRaw !== undefined || customOddNum !== undefined || customFinal !== undefined) {
                  syncedItems.push({
                    eventId: event.id || evKey,
                    itemIndex: idx,
                    homeTeam: homeName,
                    awayTeam: awayName,
                    score: `${ipRes.score1}:${ipRes.score2}`,
                    status: nextIpEv.status,
                    prediction: nextPrediction,
                    odd: nextOdd,
                  });
                }
                return nextIpEv;
              }

              if (isYahtzeeEv) {
                const yzRes =
                  adapted.yahtzeeResult ||
                  generateYahtzeeDrawForPrediction(
                    nextPrediction || '1X2. V1',
                    isWon,
                    `${event.id || event.roundCode || coupon.id}`
                  );
                const nextYzEv: MatchEvent = {
                  ...eventWithNewPred,
                  status: (isWon ? 'Gain' : 'Perdu') as BetStatus,
                  isLive: false,
                  actualScore: `${yzRes.score1}:${yzRes.score2}`,
                  finalScore: `${yzRes.score1}:${yzRes.score2}`,
                  halftimeScore: yzRes.diceLine,
                  yahtzeeResult: yzRes,
                };
                if (customPredRaw !== undefined || customOddNum !== undefined || customFinal !== undefined) {
                  syncedItems.push({
                    eventId: event.id || evKey,
                    itemIndex: idx,
                    homeTeam: homeName,
                    awayTeam: awayName,
                    score: `${yzRes.score1}:${yzRes.score2}`,
                    status: nextYzEv.status,
                    prediction: nextPrediction,
                    odd: nextOdd,
                  });
                }
                return nextYzEv;
              }

              const completeScore = ensureTwoHalvesScoreFormat({
                event: eventWithNewPred,
                rawScoreFinal: customFinal || event.actualScore || adapted.actualScore,
                rawScoreDetail: customDetail || event.halftimeScore || adapted.halftimeScore,
                isWin: isWon,
              });

              const nextEv: MatchEvent = {
                ...eventWithNewPred,
                status: (isWon ? 'Gain' : 'Perdu') as BetStatus,
                isLive: false,
                actualScore: completeScore.scoreFinal,
                finalScore: completeScore.scoreFinal,
                halftimeScore: completeScore.scoreDetail,
                pokerResult: adapted.pokerResult || event.pokerResult,
                mkResult: adapted.mkResult || event.mkResult,
              };
              (nextEv as any).scoreFinal = completeScore.scoreFinal;
              (nextEv as any).scoreDetail = completeScore.scoreDetail;

              if (customPredRaw !== undefined || customOddNum !== undefined || customFinal !== undefined) {
                syncedItems.push({
                  eventId: event.id || evKey,
                  itemIndex: idx,
                  homeTeam: homeName,
                  awayTeam: awayName,
                  score: completeScore.scoreFinal,
                  status: nextEv.status,
                  prediction: nextPrediction,
                  odd: nextOdd,
                });
              }

              return nextEv;
            });

            let nextTotalOdds = coupon.totalOdds;
            let nextPotentialPayout = coupon.potentialPayout;
            if (anyOddChanged) {
              const rawProd = updatedEvents.reduce(
                (acc, ev) => acc * (Number(ev.odd) > 0 ? Number(ev.odd) : 1),
                1
              );
              nextTotalOdds = Math.floor((rawProd + 1e-12) * 1000) / 1000;
              nextPotentialPayout = roundMoney((Number(coupon.stake) || 0) * rawProd);
            }
            updatedTotalOdds = nextTotalOdds;
            updatedPotentialPayout = nextPotentialPayout;

            const newStatus: BetStatus = isWon ? 'Payé' : 'Perdu';
            const wasPaid = isPaidCouponStatus(coupon.status);
            const oldPaidPayout = Number(coupon.actualPayout) || computeCouponWinPayout(coupon);
            const winPayout = computeCouponWinPayout({
              ...coupon,
              totalOdds: nextTotalOdds,
              potentialPayout: nextPotentialPayout,
            });
            finalStatus = newStatus;
            if (isWon && !wasPaid) {
              balanceChange += winPayout;
              payout = winPayout;
            } else if (isWon && wasPaid) {
              balanceChange += winPayout - oldPaidPayout;
              payout = winPayout;
            } else if (!isWon && wasPaid) {
              balanceChange -= oldPaidPayout;
              payout = 0;
            }

            return {
              ...coupon,
              status: newStatus,
              isLive: false,
              totalOdds: nextTotalOdds,
              potentialPayout: nextPotentialPayout,
              completedCount: coupon.eventsCount,
              actualPayout: isWon ? winPayout : 0,
              events: updatedEvents,
            };
          });

          return {
            coupons: updatedCoupons,
            balance: roundMoney(Math.max(0, Number(state.balance) + balanceChange)),
          };
        });

        if (syncedItems.length === 0) {
          betApiService.updateBetStatusOnBackend(couponId, finalStatus, payout);
        } else {
          syncedItems.forEach((it) => {
            betApiService.updateBetScoreOnBackend(couponId, it.eventId, it.score, it.status, finalStatus, {
              prediction: it.prediction,
              odd: it.odd,
              totalOdds: updatedTotalOdds,
              potentialPayout: updatedPotentialPayout,
              actualPayout: payout,
              itemIndex: it.itemIndex,
              homeTeam: it.homeTeam,
              awayTeam: it.awayTeam,
            });
          });
        }
      },

      updateEventScore: (
        couponId: string,
        eventId: string,
        score: string,
        status: BetStatus,
        halftimeScore?: string,
        prediction?: string,
        odd?: number
      ) => {
        let updatedCouponStatus: BetStatus | undefined;
        let syncedPrediction: string | undefined;
        let syncedOdd: number | undefined;
        let syncedTotalOdds: number | undefined;
        let syncedPotentialPayout: number | undefined;
        let syncedActualPayout: number | undefined;
        let syncedItemIndex: number | undefined;
        let syncedHomeTeam: string | undefined;
        let syncedAwayTeam: string | undefined;

        set((state) => {
          let balanceDelta = 0;
          const nextCoupons = state.coupons.map((c) => {
            if (c.id !== couponId) return c;
            const wasPaid = isPaidCouponStatus(c.status);
            const oldPaidPayout = Number(c.actualPayout) || computeCouponWinPayout(c);
            let oddChanged = false;

            const newEvents = c.events.map((e, idx) => {
              const evKey = e.id || `ev-${idx}`;
              if (e.id !== eventId && evKey !== eventId) return e;

              const isIndianPokerEv = isIndianPokerEvent(e);
              const isYahtzeeEv = !isIndianPokerEv && isYahtzeeEvent(e);
              const isPokerOrBonus =
                !isIndianPokerEv &&
                !isYahtzeeEv &&
                (e.gameCategory === 'poker' ||
                  String(e.sport || '').toUpperCase().includes('POKER') ||
                  String(e.sport || '').toUpperCase() === 'BONUS');
              const homeName = typeof e.homeTeam === 'string' ? e.homeTeam : e.homeTeam?.name;
              const awayName = typeof e.awayTeam === 'string' ? e.awayTeam : e.awayTeam?.name;

              const cleanPred =
                typeof prediction === 'string' && prediction.trim().length > 0
                  ? isIndianPokerEv
                    ? normalizeIndianPokerPredictionLabel(prediction.trim())
                    : isYahtzeeEv
                      ? normalizeYahtzeePredictionLabel(prediction.trim())
                      : isPokerOrBonus
                        ? prediction.trim()
                        : normalizeBetSelectionLabel(prediction.trim(), homeName, awayName)
                  : e.prediction;
              const cleanOdd =
                typeof odd === 'number' && Number.isFinite(odd) && odd >= 1.01 ? odd : e.odd;
              if (cleanOdd !== e.odd) {
                oddChanged = true;
              }
              syncedPrediction = cleanPred;
              syncedOdd = cleanOdd;
              syncedItemIndex = idx;
              syncedHomeTeam = homeName;
              syncedAwayTeam = awayName;

              const baseEv: MatchEvent = {
                ...e,
                prediction: cleanPred,
                odd: cleanOdd,
              };

              const isAcceptedStatus = status === 'Accepté' || status === 'En cours';
              const isWin = status === 'Gain' || status === 'Payé' || status === 'Gagné';

              if (isIndianPokerEv) {
                if (isAcceptedStatus) {
                  return {
                    ...baseEv,
                    status: 'Accepté' as BetStatus,
                    isLive: true,
                  };
                }
                const nextIpRes = generateIndianPokerDrawForPrediction(
                  cleanPred || '1X2. V1',
                  isWin,
                  `${e.id || e.roundCode || c.id}_${cleanPred}_${isWin ? 'W' : 'L'}`
                );
                return {
                  ...baseEv,
                  status: (isWin ? 'Gain' : 'Perdu') as BetStatus,
                  isLive: false,
                  actualScore: `${nextIpRes.score1}:${nextIpRes.score2}`,
                  finalScore: `${nextIpRes.score1}:${nextIpRes.score2}`,
                  halftimeScore: nextIpRes.winningComboLine,
                  indianPokerResult: nextIpRes,
                };
              }

              if (isYahtzeeEv) {
                if (isAcceptedStatus) {
                  return {
                    ...baseEv,
                    status: 'Accepté' as BetStatus,
                    isLive: true,
                  };
                }
                const nextYzRes = generateYahtzeeDrawForPrediction(
                  cleanPred || '1X2. V1',
                  isWin,
                  `${e.id || e.roundCode || c.id}_${cleanPred}_${isWin ? 'W' : 'L'}`
                );
                return {
                  ...baseEv,
                  status: (isWin ? 'Gain' : 'Perdu') as BetStatus,
                  isLive: false,
                  actualScore: `${nextYzRes.score1}:${nextYzRes.score2}`,
                  finalScore: `${nextYzRes.score1}:${nextYzRes.score2}`,
                  halftimeScore: nextYzRes.diceLine,
                  yahtzeeResult: nextYzRes,
                };
              }
              const rawFinal = score && score.includes('(') ? score.split('(')[0].trim() : score;
              const rawDetail = halftimeScore || (score && score.includes('(') ? score : e.halftimeScore);

              if (isAcceptedStatus) {
                const updatedAcceptedEv: MatchEvent = {
                  ...baseEv,
                  status: 'Accepté',
                  isLive: Boolean(e.isLive ?? true),
                  actualScore: rawFinal || e.actualScore,
                  finalScore: rawFinal || e.finalScore,
                  halftimeScore: rawDetail || e.halftimeScore,
                };
                if (rawFinal) (updatedAcceptedEv as any).scoreFinal = rawFinal;
                if (rawDetail) (updatedAcceptedEv as any).scoreDetail = rawDetail;
                return updatedAcceptedEv;
              }

              const completeScore = ensureTwoHalvesScoreFormat({
                event: baseEv,
                rawScoreFinal: rawFinal,
                rawScoreDetail: rawDetail,
                isWin,
              });
              const normalizedStatus: BetStatus = isWin ? 'Gain' : 'Perdu';
              const updatedEv: MatchEvent = {
                ...baseEv,
                actualScore: completeScore.scoreFinal,
                finalScore: completeScore.scoreFinal,
                status: normalizedStatus,
                isLive: false,
                halftimeScore: completeScore.scoreDetail,
              };
              (updatedEv as any).scoreFinal = completeScore.scoreFinal;
              (updatedEv as any).scoreDetail = completeScore.scoreDetail;
              return updatedEv;
            });

            let nextTotalOdds = c.totalOdds;
            let nextPotentialPayout = c.potentialPayout;
            if (oddChanged) {
              const rawProd = newEvents.reduce(
                (acc, ev) => acc * (Number(ev.odd) > 0 ? Number(ev.odd) : 1),
                1
              );
              nextTotalOdds = Math.floor((rawProd + 1e-12) * 1000) / 1000;
              nextPotentialPayout = roundMoney((Number(c.stake) || 0) * rawProd);
            }

            const nonBonusEvents = newEvents.filter(
              (e) =>
                String(e.sport || '').toUpperCase() !== 'BONUS' &&
                String(e.league || '').toUpperCase() !== 'BONUS'
            );
            const targetEvents = nonBonusEvents.length > 0 ? nonBonusEvents : newEvents;
            const completedEventsCount = targetEvents.filter((e) => {
              const s = String(e.status || '').toLowerCase();
              return (
                s === 'gain' ||
                s === 'payé' ||
                s === 'gagné' ||
                s === 'gagne' ||
                s === 'perdu' ||
                s === 'perte'
              );
            }).length;

            const allCompleted =
              targetEvents.length > 0 && completedEventsCount === targetEvents.length;
            const allWon =
              allCompleted &&
              targetEvents.every((e) => {
                const s = String(e.status || '').toLowerCase();
                return s === 'gain' || s === 'payé' || s === 'gagné' || s === 'gagne';
              });
            const anyLost = targetEvents.some((e) => {
              const s = String(e.status || '').toLowerCase();
              return s === 'perdu' || s === 'perte';
            });

            let newCouponStatus: BetStatus = 'Accepté';
            if (allCompleted) {
              if (allWon) newCouponStatus = 'Payé';
              else if (anyLost) newCouponStatus = 'Perdu';
            }
            updatedCouponStatus = newCouponStatus;

            const winPayout = computeCouponWinPayout({
              ...c,
              totalOdds: nextTotalOdds,
              potentialPayout: nextPotentialPayout,
            });
            if (newCouponStatus === 'Payé' && !wasPaid) {
              balanceDelta += winPayout;
            } else if (wasPaid && newCouponStatus !== 'Payé') {
              balanceDelta -= oldPaidPayout;
            } else if (wasPaid && newCouponStatus === 'Payé' && oddChanged) {
              balanceDelta += winPayout - oldPaidPayout;
            }

            const nextActualPayout = allWon
              ? winPayout
              : anyLost && allCompleted
                ? 0
                : c.actualPayout;

            syncedTotalOdds = nextTotalOdds;
            syncedPotentialPayout = nextPotentialPayout;
            syncedActualPayout = nextActualPayout;

            return {
              ...c,
              events: newEvents,
              totalOdds: nextTotalOdds,
              potentialPayout: nextPotentialPayout,
              status: newCouponStatus,
              isLive: allCompleted ? false : c.isLive,
              completedCount: completedEventsCount,
              actualPayout: nextActualPayout,
            };
          });

          return {
            coupons: nextCoupons,
            balance: roundMoney(Math.max(0, Number(state.balance) + balanceDelta)),
          };
        });

        betApiService.updateBetScoreOnBackend(couponId, eventId, score, status, updatedCouponStatus, {
          prediction: syncedPrediction,
          odd: syncedOdd,
          totalOdds: syncedTotalOdds,
          potentialPayout: syncedPotentialPayout,
          actualPayout: syncedActualPayout,
          itemIndex: syncedItemIndex,
          homeTeam: syncedHomeTeam,
          awayTeam: syncedAwayTeam,
        });
      },

      toggleCashout: (couponId: string, amount?: number) => {
        set((state) => ({
          coupons: state.coupons.map((c) => {
            if (c.id !== couponId) return c;
            const nextForSale = !c.isForSale;
            const defaultCashout = Math.round(c.stake * 0.95);
            return {
              ...c,
              isForSale: nextForSale,
              cashoutAmount: amount || c.cashoutAmount || defaultCashout,
            };
          }),
        }));
      },

      executeCashout: (couponId: string) => {
        let payout = 0;
        set((state) => {
          const coupon = state.coupons.find((c) => c.id === couponId);
          if (!coupon || coupon.status === 'Vendu' || isPaidCouponStatus(coupon.status)) {
            return state;
          }

          payout = roundMoney(
            Number(coupon.cashoutAmount) || Math.round((Number(coupon.stake) || 500) * 0.94)
          );
          return {
            balance: roundMoney(Number(state.balance) + payout),
            coupons: state.coupons.map((c) =>
              c.id === couponId
                ? { ...c, status: 'Vendu', isForSale: false, isLive: false, actualPayout: payout }
                : c
            ),
          };
        });

        if (payout > 0) {
          betApiService.updateBetStatusOnBackend(couponId, 'Vendu', payout);
        }
      },

      duplicateCoupon: (couponId: string) => {
        const coupon = get().coupons.find((c) => c.id === couponId);
        if (!coupon) return [];
        const realEvents = coupon.events.filter(
          (e) => String(e.sport || '').toUpperCase() !== 'BONUS'
        );
        set({ activeSlip: [...realEvents] });
        return realEvents;
      },

      deleteCoupon: (couponId: string) => {
        const idStr = String(couponId);
        set((state) => ({
          coupons: state.coupons.filter((c) => String(c.id) !== idStr),
          deletedCouponIds: Array.from(new Set([...(state.deletedCouponIds || []), idStr])),
        }));
        betApiService.deleteBetOnBackend(couponId);
      },

      deleteCoupons: (couponIds: string[]) => {
        if (!couponIds || couponIds.length === 0) return;
        const idSet = new Set(couponIds.map((id) => String(id)));
        set((state) => ({
          coupons: state.coupons.filter((c) => !idSet.has(String(c.id))),
          deletedCouponIds: Array.from(
            new Set([...(state.deletedCouponIds || []), ...Array.from(idSet)])
          ),
        }));
        couponIds.forEach((id) => betApiService.deleteBetOnBackend(id));
      },

      setBalance: (amount: number) => {
        set({ balance: roundMoney(Math.max(0, Number(amount) || 0)) });
      },

      deposit: (amount: number) => {
        const delta = Number(amount);
        if (!Number.isFinite(delta) || delta <= 0) return;
        set((state) => ({ balance: roundMoney(Number(state.balance) + delta) }));
      },

      withdraw: (amount: number) => {
        const delta = Number(amount);
        if (!Number.isFinite(delta) || delta <= 0) return;
        set((state) => ({ balance: roundMoney(Math.max(0, Number(state.balance) - delta)) }));
      },

      addCustomLeague: (league: CustomLeague) => {
        set((state) => ({
          customLeagues: [...state.customLeagues, league],
        }));
      },

      removeCustomLeague: (leagueId: string) => {
        set((state) => ({
          customLeagues: state.customLeagues.filter((l) => l.id !== leagueId),
          customTeams: state.customTeams.filter((t) => t.leagueId !== leagueId),
        }));
      },

      addCustomTeam: (team: CustomTeam) => {
        set((state) => ({
          customTeams: [...state.customTeams, team],
        }));
      },

      removeCustomTeam: (teamId: string) => {
        set((state) => ({
          customTeams: state.customTeams.filter((t) => t.id !== teamId),
        }));
      },

      syncUserBets: async (userId: string) => {
        if (!userId) return;
        // Nettoyer immédiatement tout ancien pari par défaut présent en mémoire
        set((state) => {
          const cleaned = state.coupons.filter((c) => !isLegacyDefaultCoupon(c));
          return cleaned.length === state.coupons.length ? state : { coupons: cleaned };
        });

        try {
          const remoteBets = await betApiService.fetchUserBets(userId);
          const legacyRemoteDefaults = (remoteBets || []).filter((b) => isLegacyDefaultCoupon(b));
          if (legacyRemoteDefaults.length > 0) {
            legacyRemoteDefaults.forEach((b) => {
              betApiService.deleteBetOnBackend(b.id);
            });
          }

          const validRemoteBets = (remoteBets || []).filter((b) => !isLegacyDefaultCoupon(b));

          if (validRemoteBets.length > 0) {
            set((state) => {
              const deletedSet = new Set(
                (state.deletedCouponIds || []).flatMap((id) => [
                  String(id),
                  normalizeTicketIdPrefix(id),
                ])
              );
              const map = new Map<string, BetSlip>();

              // 1. D'abord les coupons distants légitimes de cet utilisateur
              for (const rawRemote of validRemoteBets) {
                const normId = normalizeTicketIdPrefix(rawRemote.id);
                if (deletedSet.has(normId) || deletedSet.has(String(rawRemote.id))) continue;
                const r: BetSlip = {
                  ...rawRemote,
                  id: normId,
                  userId: rawRemote.userId || userId,
                  isUserCreated: true,
                  ticketNumber: normalizeTicketIdPrefix(rawRemote.ticketNumber || normId),
                };
                map.set(normId, r);
              }

              const otherUsersCoupons: BetSlip[] = [];

              // 2. Fusionner avec les coupons locaux légitimes de cet utilisateur
              for (const rawLoc of state.coupons) {
                if (isLegacyDefaultCoupon(rawLoc)) continue;
                const normId = normalizeTicketIdPrefix(rawLoc.id);
                if (deletedSet.has(normId) || deletedSet.has(String(rawLoc.id))) continue;

                const loc: BetSlip = {
                  ...rawLoc,
                  id: normId,
                  ticketNumber: normalizeTicketIdPrefix(rawLoc.ticketNumber || normId),
                };

                if (loc.userId && loc.userId !== 'local-user' && loc.userId !== userId) {
                  otherUsersCoupons.push(loc);
                  continue;
                }

                const existing = map.get(normId);
                if (existing) {
                  map.set(normId, {
                    ...existing,
                    ...loc,
                    id: normId,
                    userId: userId,
                    isUserCreated: true,
                    ticketNumber: loc.ticketNumber || existing.ticketNumber || normId,
                    status: existing.status || loc.status,
                    gameCategory: loc.gameCategory || existing.gameCategory,
                    events: loc.events && loc.events.length > 0 ? loc.events : existing.events,
                    pokerResult: loc.pokerResult || existing.pokerResult,
                    drawNumber: loc.drawNumber || existing.drawNumber,
                    matchTime: loc.matchTime || existing.matchTime,
                    matchDate: loc.matchDate || existing.matchDate,
                  });
                } else if (
                  loc.userId === userId ||
                  (loc.isUserCreated && (!loc.userId || loc.userId === 'local-user'))
                ) {
                  map.set(normId, { ...loc, userId, isUserCreated: true });
                }
              }

              return {
                coupons: [...Array.from(map.values()), ...otherUsersCoupons],
              };
            });
          } else {
            const currentCoupons = get().coupons.filter(
              (c) => !isLegacyDefaultCoupon(c) && c.userId === userId
            );
            if (currentCoupons.length > 0) {
              await betApiService.syncAllBetsToBackend(userId, currentCoupons);
            }
          }
        } catch (e) {
          // Fallback offline via AsyncStorage
        }
      },

      getCouponsForUser: (userId?: string) => {
        const all = (get().coupons || []).filter((c) => !isLegacyDefaultCoupon(c));
        if (!userId || userId === 'all') return all;
        return all.filter(
          (c) =>
            c.userId === userId ||
            ((!c.userId || c.userId === 'local-user') && Boolean(c.isUserCreated))
        );
      },
    }),
    {
      name: 'xbet_user_bets_storage',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persistedState: any, currentState) => {
        const merged = { ...currentState, ...(persistedState || {}) };
        const deletedSet = new Set<string>();
        if (Array.isArray(persistedState?.deletedCouponIds)) {
          for (const rawId of persistedState.deletedCouponIds) {
            const rawStr = String(rawId);
            deletedSet.add(rawStr);
            const normStr = normalizeTicketIdPrefix(rawStr);
            if (normStr) deletedSet.add(normStr);
          }
        }
        merged.deletedCouponIds = Array.from(deletedSet);
        if (Array.isArray(persistedState?.coupons)) {
          merged.coupons = persistedState.coupons
            .filter((c: BetSlip) => !isLegacyDefaultCoupon(c))
            .map((c: BetSlip) => {
              const normId = normalizeTicketIdPrefix(c.id);
              const normTicket = normalizeTicketIdPrefix(c.ticketNumber || normId);
              return { ...c, id: normId, ticketNumber: normTicket };
            })
            .filter((c: BetSlip) => !deletedSet.has(String(c.id)));
        } else {
          merged.coupons = [];
        }
        // S'assurer que les championnats et équipes Football pré-inclus (avec logos au hasard) sont toujours présents
        if (Array.isArray(persistedState?.customLeagues)) {
          const existingLeagueIds = new Set(
            persistedState.customLeagues.map((l: CustomLeague) => String(l.id))
          );
          const missingLeagues = PRELOADED_FOOTBALL_LEAGUES.filter(
            (l) => !existingLeagueIds.has(String(l.id))
          );
          merged.customLeagues = [...missingLeagues, ...persistedState.customLeagues];
        }
        if (Array.isArray(persistedState?.customTeams)) {
          const existingTeamIds = new Set(
            persistedState.customTeams.map((t: CustomTeam) => String(t.id))
          );
          const missingTeams = PRELOADED_FOOTBALL_TEAMS.filter(
            (t) => !existingTeamIds.has(String(t.id))
          );
          merged.customTeams = [...missingTeams, ...persistedState.customTeams];
        }
        return merged;
      },
    }
  )
);
