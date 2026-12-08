import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
  Alert,
  Image,
  Animated,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getHeaderBgColor,
  getScreenBgColor,
  getStatusBarStyleForTheme,
} from '../theme/themes';
import { getTopSafeInset, useSyncTopSafeAreaColor } from '../utils/systemTopBar';
import { useResponsive } from '../utils/responsive';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { BackArrowIcon } from '../components/common/BackArrowIcon';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';

// Stores & types
import { useBetStore, isLegacyDefaultCoupon } from '../store/useBetStore';
import { useCouponStore } from '../store/couponStore';
import { useThemeStore } from '../stores/themeStore';
import { BetSlip, MatchEvent } from '../types/bet';
import { resolveMatchNavigationTarget } from '../data/mockData';
import { resolveTeamLogo } from '../data/sportsCatalog';
import { footballLogoRegistry } from '../services/footballLogoRegistry';
import {
  adaptEventResultToPrediction,
  normalizeBetSelectionLabel,
  computeAdaptiveLiveScore,
  ensureTwoHalvesScoreFormat,
} from '../utils/scoreAdapter';
import { TeamLogo } from '../components/common/TeamLogo';
import {
  ASSET_ICONS,
  OfficialBellIcon,
  OfficialLayersIcon,
  OfficialThreeDotsIcon,
} from './history/HistoryListScreen';
import {
  formatBetDate,
  formatFrenchEventDate,
  formatFootballHeader,
  getEventLiveProgress,
  formatSecondsToMMSS,
} from '../utils/dateFormatter';
import { formatCleanOdds } from '../utils/oddsFormatter';
import { renderCardsWithSuits, generateWinningPokerDraw } from '../utils/pokerGenerator';
import { PokerFormattedLine } from '../components/poker/PokerSuit3DIcon';
import { ScoreEditorModal } from '../components/ScoreEditorModal';
import {
  OneXBetBonusGiftIcon,
  OneXBetFootballIcon,
  OneXBetPokerCardsIcon,
} from '../components/history/OneXBetIcons';
import {
  computeCombineBonusOdd,
  getCouponPrincipalBadge,
  getPrincipalLeagueBadge,
  isBonusEventLike,
  isFifaCouponLike,
  isFifaEventLike,
  isPokerCouponLike,
  shouldShowCombineBonus,
} from '../utils/principalLeagues';

// ============================================================================
// Types
// ============================================================================
// Helper de formatage de devise (symbole ₣ en conservant la décimale utile si présente, ex: 777.6 ₣, 90 ₣)
const formatCurrency = (val: number | string | undefined): string => {
  if (val === undefined || val === null) return '0 ₣';
  const num =
    typeof val === 'number'
      ? val
      : parseFloat(String(val).replace(/\s+/g, '').replace(',', '.').replace(/[^0-9.-]+/g, ''));
  if (isNaN(num)) return `${val} ₣`;
  const rounded = Math.round(num * 100) / 100;
  const [intPart, decPart] = rounded.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (!decPart || decPart === '00') {
    return `${formattedInt} ₣`;
  }
  const trimmedDec = decPart.replace(/0+$/, '');
  return `${formattedInt}.${trimmedDec} ₣`;
};

// Helper de formatage de date spécifique Poker (ex: 30 oct. 2026 (22:30))
const formatPokerEventDate = (dateStr?: string): string => {
  if (!dateStr) return '30 oct. 2026 (22:30)';
  if (
    dateStr.includes('oct.') ||
    dateStr.includes('nov.') ||
    dateStr.includes('déc.') ||
    dateStr.includes('janv.') ||
    dateStr.includes('févr.') ||
    dateStr.includes('mars.') ||
    dateStr.includes('avr.') ||
    dateStr.includes('mai') ||
    dateStr.includes('juin') ||
    dateStr.includes('juil.') ||
    dateStr.includes('août') ||
    dateStr.includes('sept.')
  ) {
    return dateStr;
  }
  const m = dateStr.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s*\(?(\d{2}:\d{2})\)?)?/);
  if (m) {
    const months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const monthIdx = parseInt(m[2], 10) - 1;
    const monthName = months[monthIdx] || 'oct.';
    const time = m[4] ? ` (${m[4]})` : '';
    return `${m[1]} ${monthName} ${m[3]}${time}`;
  }
  return dateStr;
};

export interface BetDetailEvent {
  id?: string;
  matchId?: string;
  sport?: string;
  league: string;
  date: string;
  rawDate?: any;
  startDate?: any;
  matchDate?: string;
  matchTime?: string;
  homeTeam: string;
  awayTeam: string;
  homeLogo?: string;
  awayLogo?: string;
  scoreFinal?: string;
  scoreDetail?: string;
  market: string;
  odd: string;
  status: 'Accepté' | 'Gain' | 'Perte' | 'Payé' | 'Perdu' | 'en_cours' | 'gagne' | 'perdu';
  isOutright?: boolean;
  outrightTitle?: string;
  isPoker?: boolean;
  isFifa?: boolean;
  isBonus?: boolean;
  isLive?: boolean;
  durationSeconds?: number;
  elapsedSeconds?: number;
  badge?: string;
  roundCode?: string;
  drawNumber?: string;
  pokerDraw?: {
    board?: string;
    hands?: Array<{ id: number; cards: string }>;
    winnerLabel?: string;
  };
}

// Icône vectorielle Bonus (Cadeau avec 3 étoiles au-dessus, identique à video_gagnant.mp4)
const BonusGiftIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 24,
  color = '#6E849B',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Étoile centrale */}
    <Path
      d="M12 2L12.9 3.9L15 4.2L13.5 5.6L13.9 7.6L12 6.6L10.1 7.6L10.5 5.6L9 4.2L11.1 3.9L12 2Z"
      fill={color}
    />
    {/* Étoile gauche */}
    <Path
      d="M6 4.5L6.6 5.8L8 6L7 7L7.2 8.4L6 7.7L4.8 8.4L5 7L4 6L5.4 5.8L6 4.5Z"
      fill={color}
    />
    {/* Étoile droite */}
    <Path
      d="M18 4.5L18.6 5.8L20 6L19 7L19.2 8.4L18 7.7L16.8 8.4L17 7L16 6L17.4 5.8L18 4.5Z"
      fill={color}
    />
    {/* Couvercle de la boîte */}
    <Rect x="3" y="9.5" width="18" height="3.2" rx="1" fill={color} />
    {/* Corps de la boîte (coupé au centre par le ruban) */}
    <Path
      d="M4.5 14H10.8V20.5H6C5.17 20.5 4.5 19.83 4.5 19V14ZM13.2 14H19.5V19C19.5 19.83 18.83 20.5 18 20.5H13.2V14Z"
      fill={color}
    />
  </Svg>
);

export interface Props {
  route?: any;
  navigation?: any;
  ticket?: any;
  onBack?: () => void;
  onMore?: () => void;
}

// ============================================================================
// Composant Principal : TicketDetailsScreen
// ============================================================================
export default function TicketDetailsScreen({
  route,
  navigation: propNavigation,
  ticket: propTicket,
  onBack,
  onMore,
}: Props) {
  const nav = useNavigation<any>();
  const navigation = propNavigation || nav;
  const insets = useSafeAreaInsets();
  const { contentContainerStyle, modalSheetStyle } = useResponsive();
  const { currentTheme } = useThemeStore();
  const isDark = Boolean(currentTheme?.isDark);

  const {
    coupons,
    executeCashout,
    toggleCashout,
    duplicateCoupon,
    updateCouponStatus,
    validateCouponWithResult,
  } = useBetStore();
  const { duplicateFromCoupon } = useCouponStore();

  // Scroll tracking pour le repli fluide de l'en-tête
  const scrollY = useRef(new Animated.Value(0)).current;

  // 1. Résolution dynamique du coupon (priorité au store réactif pour refléter immédiatement la validation/saisie de scores)
  const couponId = route?.params?.couponId || route?.params?.ticketId || route?.params?.id;
  const passedCoupon = route?.params?.coupon || route?.params?.ticket || propTicket;
  const [isScoreModalVisible, setIsScoreModalVisible] = useState(false);
  const [selectedEventIdForEdit, setSelectedEventIdForEdit] = useState<string | null>(null);
  const [isMoreModalVisible, setIsMoreModalVisible] = useState(false);

  // Horloge temps réel pour la progression dynamique des événements EN DIRECT (suspendue quand une modale est ouverte pour ne pas perturber la saisie)
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    if (isScoreModalVisible || isMoreModalVisible) return;
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isScoreModalVisible, isMoreModalVisible]);

  const currentCoupon: BetSlip = useMemo(() => {
    const validCoupons = (coupons || []).filter((c) => !isLegacyDefaultCoupon(c));
    const targetId = couponId || passedCoupon?.id || (passedCoupon as any)?.ticketNumber;
    if (targetId) {
      const found = validCoupons.find(
        (c) =>
          String(c.id) === String(targetId) ||
          String((c as any).ticketNumber) === String(targetId)
      );
      if (found) return found;
    }
    if (
      passedCoupon &&
      !isLegacyDefaultCoupon(passedCoupon) &&
      (passedCoupon.id || (passedCoupon as any).ticketNumber)
    ) {
      return passedCoupon;
    }
    return validCoupons[0] || ({} as BetSlip);
  }, [coupons, couponId, passedCoupon]);

  // Statuts normalisés
  const rawStatus = String(currentCoupon?.status || 'Accepté');
  const normalizedCouponStatus = rawStatus.trim().toLowerCase();
  const isPaid =
    normalizedCouponStatus === 'payé' ||
    normalizedCouponStatus === 'paye' ||
    normalizedCouponStatus === 'gagné' ||
    normalizedCouponStatus === 'gagne' ||
    normalizedCouponStatus === 'gain' ||
    normalizedCouponStatus === 'paid';
  const isLost =
    normalizedCouponStatus === 'perdu' ||
    normalizedCouponStatus === 'perte' ||
    normalizedCouponStatus === 'lost';
  const isAccepted = !isPaid && !isLost;

  const themeNameLower = String(currentTheme?.name || currentTheme?.key || '').toLowerCase();
  const isMelbet = themeNameLower.includes('melbet');
  const isBlack = themeNameLower.includes('black');
  const is1xBetTheme =
    themeNameLower === '1xbet' || themeNameLower.startsWith('1xbet');

  // Couleurs dynamiques des statuts et badges adaptées à chaque thème
  const primaryActionColor = isDark
    ? (currentTheme?.textSecondary || '#98A0A3')
    : (currentTheme?.activeIcon || currentTheme?.primary || '#557089');
  const payeColor =
    currentTheme?.status?.paye ||
    currentTheme?.colors?.accentGreen ||
    '#4EBA6F';
  const accepteColor = isMelbet
    ? (isDark ? '#CC8A1E' : '#E7B12C')
    : (currentTheme?.status?.accepte ||
      currentTheme?.colors?.accentStatusAccepted ||
      currentTheme?.primary ||
      '#4A83C4');
  const perduColor =
    currentTheme?.status?.perdu ||
    currentTheme?.colors?.accentRed ||
    '#E74C3C';

  // Couleurs des badges adaptées à chaque thème (Pastille statut, En direct, Ligue, Avatar)
  const statusBadgeBg = isPaid
    ? payeColor
    : isLost
      ? perduColor
      : isMelbet && isDark
        ? '#D58412'
        : accepteColor;
  const liveBadgeBg = isMelbet
    ? (isDark ? '#F83B37' : '#EF4444')
    : (currentTheme?.colors?.accentRed || currentTheme?.status?.perdu || '#E53935');
  const leagueBadgeBg = isMelbet
    ? '#527BFF'
    : (currentTheme?.primary || '#4A84C4');
  const avatarCircleBg = isDark
    ? isMelbet
      ? isBlack
        ? '#181A20'
        : '#2C3437'
      : (currentTheme?.primarySoft || currentTheme?.background || '#1E2838')
    : (currentTheme?.primarySoft || '#E9EFF6');
  const avatarContentColor = isDark
    ? isMelbet
      ? '#8C9497'
      : (currentTheme?.textSecondary || '#818B9B')
    : (currentTheme?.primary || currentTheme?.textSecondary || '#4A84C4');
  const avatarFifaTextColor = isDark
    ? isMelbet
      ? '#788083'
      : (currentTheme?.textSecondary || '#818B9B')
    : (currentTheme?.primary || currentTheme?.textSecondary || '#4A84C4');

  // Détection Poker pour le coupon global
  const isPokerCoupon =
    currentCoupon?.gameCategory === 'poker' ||
    String(currentCoupon?.sport || '').toUpperCase().includes('POKER') ||
    String(currentCoupon?.league || '').toUpperCase().includes('POKER') ||
    currentCoupon?.badge === 'POKE' ||
    currentCoupon?.events?.some(
      (e) =>
        e.gameCategory === 'poker' ||
        String(e.sport || '').toUpperCase().includes('POKER') ||
        String(e.league || '').toUpperCase().includes('POKER')
    );

  // Détection FIFA pour le coupon global
  const isFifaCoupon =
    !isPokerCoupon &&
    (String(currentCoupon?.sport || '').toUpperCase().includes('FIFA') ||
      String(currentCoupon?.league || '').toUpperCase().includes('FIFA') ||
      String(currentCoupon?.league || '').toUpperCase().includes('FC 2') ||
      String(currentCoupon?.league || '').toUpperCase().includes('5X5 RUSH') ||
      Boolean(
        currentCoupon?.events?.some((e: any) => {
          const sUp = String(e?.sport || '').toUpperCase();
          const lUp = String(e?.league || '').toUpperCase();
          return (
            Boolean(e?.isFifa) ||
            sUp.includes('FIFA') ||
            lUp.includes('FIFA') ||
            lUp.includes('FC 24') ||
            lUp.includes('FC 25') ||
            lUp.includes('FC 26') ||
            lUp.includes('5X5 RUSH') ||
            lUp.includes('3X3') ||
            lUp.includes('4X4')
          );
        })
      ));

  const isLive = Boolean(currentCoupon?.isLive || (isPokerCoupon && isAccepted) || (isFifaCoupon && isAccepted));
  const statusLabel = isPaid ? 'Payé' : isLost ? 'Perdu' : 'Accepté';
  const statusColor = isPaid
    ? payeColor
    : isLost
      ? perduColor
      : accepteColor;

  // Formatage du type
  const isCombine =
    (currentCoupon?.events && currentCoupon.events.length > 1) ||
    (currentCoupon?.eventsCount && currentCoupon.eventsCount > 1) ||
    currentCoupon?.type === 'Combiné' ||
    String(currentCoupon?.type || '').toLowerCase().includes('combin');
  const typeLabel = isCombine ? 'Combiné' : 'Simple';

  // Ligues / Badges
  const leagueBadge =
    currentCoupon?.league ||
    currentCoupon?.badge ||
    (isPokerCoupon ? 'POKER' : currentCoupon?.events?.[0]?.league?.split('.')?.pop()?.trim()) ||
    'LaLiga';

  // Événements normalisés
  const events: BetDetailEvent[] = useMemo(() => {
    const rawEvents: MatchEvent[] = currentCoupon?.events || [];
    if (rawEvents.length === 0) {
      return [
        {
          id: 'ev-1',
          matchId: 'match-vil-esp',
          sport: 'Football',
          league: formatFootballHeader('Football', currentCoupon?.league || 'Angleterre. Premier League'),
          date: currentCoupon?.matchTime
            ? formatFrenchEventDate(currentCoupon.matchDate || '31.10.2026', currentCoupon.matchTime)
            : '31 oct. 2026 (21:00)',
          homeTeam: 'Villarreal',
          awayTeam: 'Espanyol',
          market: '1X2. V1',
          odd: formatCleanOdds(currentCoupon?.totalOdds || 1.41),
          status: isPaid ? 'Gain' : isLost ? 'Perte' : 'Accepté',
        },
      ];
    }

    return rawEvents.map((ev, idx) => {
      const homeName =
        typeof ev.homeTeam === 'string'
          ? ev.homeTeam
          : (ev.homeTeam as any)?.name || 'Équipe 1';
      const awayName =
        typeof ev.awayTeam === 'string'
          ? ev.awayTeam
          : (ev.awayTeam as any)?.name || 'Équipe 2';
      const rawHomeLogo =
        typeof ev.homeTeam === 'object' ? (ev.homeTeam as any)?.logo : undefined;
      const rawAwayLogo =
        typeof ev.awayTeam === 'object' ? (ev.awayTeam as any)?.logo : undefined;
      const homeLogo =
        (rawHomeLogo &&
          (rawHomeLogo.startsWith('http://') || rawHomeLogo.startsWith('https://')) &&
          !rawHomeLogo.includes('ui-avatars.com')
          ? rawHomeLogo
          : undefined) ||
        footballLogoRegistry.resolveOfficialTeamLogo(homeName) ||
        resolveTeamLogo(homeName) ||
        rawHomeLogo;
      const awayLogo =
        (rawAwayLogo &&
          (rawAwayLogo.startsWith('http://') || rawAwayLogo.startsWith('https://')) &&
          !rawAwayLogo.includes('ui-avatars.com')
          ? rawAwayLogo
          : undefined) ||
        footballLogoRegistry.resolveOfficialTeamLogo(awayName) ||
        resolveTeamLogo(awayName) ||
        rawAwayLogo;

      // Chaque événement conserve son propre statut individuel (Accepté / Perdu / Gain)
      // sans être écrasé par le statut global du coupon
      const evStatusRaw = String(ev.status || 'Accepté');
      const evPaid =
        evStatusRaw === 'Payé' ||
        evStatusRaw === 'Gagné' ||
        evStatusRaw === 'Gain' ||
        evStatusRaw.toLowerCase() === 'paid' ||
        evStatusRaw.toLowerCase() === 'gagne';
      const evLost =
        evStatusRaw === 'Perdu' ||
        evStatusRaw === 'Perte' ||
        evStatusRaw.toLowerCase() === 'lost' ||
        evStatusRaw.toLowerCase() === 'perdu';
      const evStatus: BetDetailEvent['status'] = evPaid
        ? 'Gain'
        : evLost
          ? 'Perte'
          : 'Accepté';

      const sportUpper = String(ev.sport || currentCoupon?.sport || '').toUpperCase();
      const leagueUpper = String(ev.league || currentCoupon?.league || '').toUpperCase();
      const predStr = String(ev.prediction || '');

      const isBonus =
        sportUpper === 'BONUS' ||
        leagueUpper === 'BONUS' ||
        homeName.toUpperCase() === 'BONUS' ||
        predStr.toLowerCase().includes('bonus pari combin');

      const isPoker =
        !isBonus &&
        (ev.gameCategory === 'poker' ||
          currentCoupon?.gameCategory === 'poker' ||
          sportUpper.includes('POKER') ||
          leagueUpper.includes('POKER') ||
          ev.badge === 'POKE');

      const isFifa =
        !isBonus &&
        !isPoker &&
        (Boolean((ev as any).isFifa) ||
          sportUpper.includes('FIFA') ||
          leagueUpper.includes('FIFA') ||
          leagueUpper.includes('FC 24') ||
          leagueUpper.includes('FC 25') ||
          leagueUpper.includes('FC 26') ||
          leagueUpper.includes('5X5 RUSH') ||
          leagueUpper.includes('3X3') ||
          leagueUpper.includes('4X4') ||
          homeName.toUpperCase().includes('FIFA') ||
          awayName.toUpperCase().includes('FIFA'));

      // Détecter un pari de type vainqueur / outright (ex: Espagne Vainqueur)
      const leagueStr = String(ev.league || '');
      const isOutright =
        !isBonus &&
        !isPoker &&
        (leagueStr.toLowerCase().includes('vainqueur') ||
          leagueStr.toLowerCase().includes('winner') ||
          homeName.toLowerCase().includes('winner') ||
          (homeName === awayName && homeName.length > 0) ||
          !awayName ||
          awayName === 'Équipe 2');

      const outrightTitle = isOutright
        ? leagueStr.includes('La Liga')
          ? 'Spain. La Liga. 2026/27. Winner'
          : `${leagueStr}. Winner`
        : undefined;

      const formattedDate = formatFrenchEventDate(
        ev.matchDate || ev.date || ev.startDate || '31.10.2026',
        ev.matchTime
      );

      // Génération ou récupération des données du tirage Poker
      let pokerDrawData: BetDetailEvent['pokerDraw'] = undefined;
      const roundCode = (ev as any).roundCode || currentCoupon?.drawNumber || (currentCoupon as any)?.roundCode || 'PB232803';

      if (isPoker) {
        const pResult = (ev as any).pokerResult || currentCoupon?.pokerResult;
        if (pResult && pResult.hands && pResult.hands.length > 0) {
          pokerDrawData = {
            board: pResult.board,
            hands: pResult.hands.map((h: any, i: number) => ({
              id: h.id || i + 1,
              cards: h.cards,
            })),
            winnerLabel: pResult.winnerLabel || 'Main 1 (Une Paire)',
          };
        } else if (evPaid) {
          const gen = generateWinningPokerDraw(ev.prediction || 'Une Paire', ev.id || roundCode);
          pokerDrawData = {
            board: gen.table,
            hands: [
              { id: 1, cards: gen.hand1 },
              { id: 2, cards: gen.hand2 },
              { id: 3, cards: gen.hand3 },
              { id: 4, cards: gen.hand4 },
              { id: 5, cards: gen.hand5 },
              { id: 6, cards: gen.hand6 },
            ],
            winnerLabel: `Main ${gen.winnerHand} (${gen.combinationName})`,
          };
        }
      }

      const rawScoreFinal =
        (ev as any).scoreFinal || (ev as any).score || ev.finalScore || ev.actualScore;
      const rawScoreDetail = (ev as any).scoreDetail || ev.halftimeScore;

      const settledScores =
        !isPoker && !isBonus && !isOutright && (evPaid || evLost)
          ? ensureTwoHalvesScoreFormat({
            event: ev,
            rawScoreFinal,
            rawScoreDetail,
            isWin: evPaid,
          })
          : undefined;

      const resolvedScoreFinal = settledScores ? settledScores.scoreFinal : rawScoreFinal;
      const resolvedScoreDetail = settledScores ? settledScores.scoreDetail : rawScoreDetail;

      return {
        id: ev.id || `ev-${idx}`,
        matchId: (ev as any).matchId || ev.id || `match-${idx}`,
        sport: ev.sport || (isPoker ? 'TvBet. POKER' : isFifa ? 'FIFA' : 'Football'),
        league: isPoker
          ? (ev.league || 'TvBet. POKER')
          : isFifa
            ? (ev.league ? (ev.league.startsWith('FIFA') ? ev.league : `FIFA. ${ev.league}`) : 'FIFA. 5x5 Rush. Superligue')
            : formatFootballHeader(ev.sport, ev.league),
        date: formattedDate,
        rawDate: ev.date || (ev as any).rawDate,
        startDate: ev.startDate || (ev as any).startDate,
        matchDate: ev.matchDate,
        matchTime: ev.matchTime,
        homeTeam: homeName,
        awayTeam: awayName,
        homeLogo,
        awayLogo,
        scoreFinal: resolvedScoreFinal,
        scoreDetail: resolvedScoreDetail,
        market: isBonus || isPoker
          ? (ev.prediction || (isPoker ? 'Combinaison gagnante. Une Paire' : 'Bonus, Bonus pari combiné'))
          : normalizeBetSelectionLabel(ev.prediction, homeName, awayName),
        odd: formatCleanOdds(ev.odd || 1.41),
        status: evStatus,
        isOutright,
        outrightTitle,
        isPoker,
        isFifa,
        isBonus,
        isLive: Boolean((ev as any).isLive || isFifa || currentCoupon?.isLive),
        durationSeconds: (ev as any).durationSeconds ?? (ev as any).duration ?? (ev as any).matchDuration,
        elapsedSeconds: (ev as any).elapsedSeconds,
        hasCustomElapsed: Boolean((ev as any).hasCustomElapsed),
        liveStartedAt: (ev as any).liveStartedAt,
        badge: ev.badge || (ev as any).badge,
        roundCode,
        pokerDraw: pokerDrawData,
      };
    });
  }, [currentCoupon, isPaid, isLost]);

  // Appliquer strictement la règle du Bonus pari combiné :
  // Présent sur les combinés à partir de 3 événements, à l'exception des FIFA (et Poker).
  const displayEvents: BetDetailEvent[] = useMemo(() => {
    const couponIsFifa = isFifaCouponLike(currentCoupon, events);
    if (couponIsFifa) {
      return events.filter((e) => !e.isBonus && !isBonusEventLike(e));
    }

    const alreadyHasBonus = events.some((e) => e.isBonus || isBonusEventLike(e));
    const realMatches = events.filter((e) => !e.isBonus && !isBonusEventLike(e));

    if (!alreadyHasBonus && shouldShowCombineBonus(currentCoupon, realMatches)) {
      const autoBonusOdd = computeCombineBonusOdd(realMatches.length);
      return [
        ...events,
        {
          id: `ev-auto-bonus-${currentCoupon?.id || 'combine'}`,
          sport: 'Bonus',
          league: 'Bonus',
          date: currentCoupon?.createdAt || '',
          homeTeam: 'Bonus',
          awayTeam: '',
          market: 'Bonus, Bonus pari combiné',
          odd: formatCleanOdds(autoBonusOdd),
          status: isPaid ? 'Gain' : isLost ? 'Perte' : 'Accepté',
          isBonus: true,
        },
      ];
    }

    return events;
  }, [events, currentCoupon, isPaid, isLost]);

  // Badge principal de l'en-tête (UCL, EPL, LaLiga, Serie A, Europa League, UECL ou "Principaux événements : N")
  const summaryPrincipalBadge = useMemo(
    () => getCouponPrincipalBadge(currentCoupon, displayEvents),
    [currentCoupon, displayEvents]
  );

  // Nombre d'événements et terminés (ex: Événements : 14 | 0 sur 13 terminés lorsque la carte Bonus est présente)
  const hasBonusEvent = displayEvents.some((e) => e.isBonus);
  const nonBonusEvents = displayEvents.filter((e) => !e.isBonus);
  const matchEventsTotal = Math.max(1, nonBonusEvents.length);
  const totalEventsCount = hasBonusEvent
    ? matchEventsTotal + 1
    : Math.max(matchEventsTotal, currentCoupon?.eventsCount || matchEventsTotal);
  const completedEventsCount = Math.min(
    matchEventsTotal,
    nonBonusEvents.filter((e) => e.status === 'Gain' || e.status === 'Perte').length
  );

  // Insets et positionnement dynamique au-dessus de la PersistentBottomBar
  const bottomBarHeight =
    56 + (insets.bottom > 0 ? insets.bottom : Platform.OS === 'ios' ? 20 : 0);

  // Évaluation de la probabilité de réussite de chaque événement et du coupon global
  const couponWinProbability = useMemo(() => {
    if (isPaid) return 1;
    if (isLost) return 0;
    if (nonBonusEvents.some((e) => e.status === 'Perte')) return 0;
    if (nonBonusEvents.length === 0) return 0.5;

    let combinedProb = 1;
    for (const ev of nonBonusEvents) {
      if (ev.status === 'Gain') {
        combinedProb *= 1;
        continue;
      }
      if (ev.status === 'Perte') {
        return 0;
      }

      const oddNum = Math.max(1.01, Number(ev.odd) || 1.5);
      const baseProb = Math.min(0.95, 1 / oddNum);
      const liveProg = getEventLiveProgress(ev, currentTime);
      const isEvLive = Boolean(liveProg.isLive);

      if (!isEvLive) {
        combinedProb *= oddNum <= 5 ? Math.max(0.32, baseProb) : baseProb;
        continue;
      }

      const liveScoreObj = computeAdaptiveLiveScore({
        marketLabel: ev.market || '1X2. V1',
        elapsedSeconds: liveProg.elapsedSeconds,
        durationSeconds: liveProg.durationSeconds,
        isFifa: Boolean(ev.isFifa),
      });
      const activeScoreStr = ev.scoreFinal || liveScoreObj.scoreFinal || '0:0';
      const scoreMatch = String(activeScoreStr).match(/(\d+)\s*[:\-]\s*(\d+)/);
      const h = scoreMatch ? parseInt(scoreMatch[1], 10) : 0;
      const a = scoreMatch ? parseInt(scoreMatch[2], 10) : 0;
      const mkt = String(ev.market || '').toLowerCase();

      let evProb = baseProb;

      // 1. Score exact (ex: "Score exact. 2-0" avec score 2:0 -> très forte probabilité)
      const exactMatch = mkt.match(/score\s*exact[^\d]*(\d+)\s*[:\-]\s*(\d+)/i);
      if (exactMatch) {
        const th = parseInt(exactMatch[1], 10);
        const ta = parseInt(exactMatch[2], 10);
        if (h > th || a > ta) {
          evProb = 0; // Score dépassé -> impossible à atteindre
        } else if (h === th && a === ta) {
          evProb = 0.88; // Score exact actuellement atteint (ex: Capture D1 2:0 sur 2-0)
        } else {
          const remainingGoals = (th - h) + (ta - a);
          evProb = remainingGoals === 1 ? 0.44 : remainingGoals === 2 ? 0.24 : Math.max(baseProb, 0.14);
        }
      } else if (mkt.includes('1x2') || mkt.startsWith('v1') || mkt.startsWith('v2') || mkt === 'x') {
        // 2. Marché 1X2 (ex: "1X2. X" à cote 18 avec score 3:0 sur Capture D2 -> très faible probabilité)
        const isDrawPick =
          mkt.endsWith('. x') ||
          mkt.endsWith(' x') ||
          mkt.includes('match nul') ||
          mkt === 'x';
        const isAwayPick =
          mkt.includes('v2') ||
          (ev.awayTeam && mkt.includes(ev.awayTeam.toLowerCase()));

        if (isDrawPick) {
          const diff = Math.abs(h - a);
          evProb = diff === 0 ? Math.max(baseProb, 0.56) : diff === 1 ? Math.min(baseProb, 0.24) : 0.03;
        } else if (isAwayPick) {
          const diff = a - h;
          evProb = diff > 0 ? Math.max(baseProb, 0.76) : diff === 0 ? Math.max(0.26, baseProb) : diff === -1 ? 0.16 : 0.04;
        } else {
          const diff = h - a;
          evProb = diff > 0 ? Math.max(baseProb, 0.76) : diff === 0 ? Math.max(0.26, baseProb) : diff === -1 ? 0.16 : 0.04;
        }
      } else if (mkt.includes('double chance')) {
        if (mkt.includes('1x')) {
          evProb = h >= a ? 0.86 : a - h === 1 ? 0.34 : 0.08;
        } else if (mkt.includes('2x') || mkt.includes('x2')) {
          evProb = a >= h ? 0.86 : h - a === 1 ? 0.34 : 0.08;
        } else {
          evProb = h !== a ? 0.86 : 0.48;
        }
      } else if (mkt.includes('plus de') || mkt.includes('over')) {
        const lineMatch = mkt.match(/(\d+(?:[.,]\d+)?)/);
        const line = lineMatch ? parseFloat(lineMatch[1].replace(',', '.')) : 2.5;
        const total = h + a;
        evProb = total > line ? 0.96 : line - total <= 1 ? 0.54 : Math.max(0.22, baseProb);
      } else if (mkt.includes('moins de') || mkt.includes('under')) {
        const lineMatch = mkt.match(/(\d+(?:[.,]\d+)?)/);
        const line = lineMatch ? parseFloat(lineMatch[1].replace(',', '.')) : 2.5;
        const total = h + a;
        evProb = total > line ? 0 : line - total < 1 ? 0.42 : 0.78;
      } else {
        evProb = oddNum <= 4 ? Math.max(0.35, baseProb) : baseProb;
      }

      combinedProb *= evProb;
    }

    return Math.max(0, Math.min(0.98, combinedProb));
  }, [nonBonusEvents, isPaid, isLost, currentTime]);

  // La barre "Dupliquer le coupon de pari" reste disponible sauf lorsque le statut du coupon est Payé
  const showDuplicateFooter = !isPaid;

  // Le bouton "Vendre pour XXX ₣" s'affiche en fonction de la probabilité de réussite du coupon
  // (et reste pilotable manuellement via isForSale si défini explicitement)
  const hasAnyLostEvent = nonBonusEvents.some((e) => e.status === 'Perte');
  const allEventsCompleted = completedEventsCount >= matchEventsTotal && matchEventsTotal > 0;
  const showSellButton = Boolean(
    isAccepted &&
    !isPokerCoupon &&
    !hasAnyLostEvent &&
    !allEventsCompleted &&
    (currentCoupon?.isForSale === true
      ? true
      : currentCoupon?.isForSale === false
        ? false
        : couponWinProbability >= 0.2)
  );

  const stakeNum = Number(currentCoupon?.stake || 500);
  const potentialNum = Number(currentCoupon?.potentialPayout || stakeNum * (currentCoupon?.totalOdds || 2));
  const computedCashoutAmount = useMemo(() => {
    const explicitPrice = (currentCoupon as any)?.sellPrice || currentCoupon?.cashoutAmount;
    if (explicitPrice && Number(explicitPrice) > 0) {
      return Math.round(Number(explicitPrice));
    }
    if (completedEventsCount > 0 && matchEventsTotal > 1) {
      const progressRatio = completedEventsCount / matchEventsTotal;
      return Math.max(
        Math.round(stakeNum * 0.94),
        Math.round(stakeNum + (potentialNum - stakeNum) * progressRatio * couponWinProbability * 0.85)
      );
    }
    return Math.round(stakeNum * 0.94);
  }, [currentCoupon, stakeNum, potentialNum, completedEventsCount, matchEventsTotal, couponWinProbability]);

  const sellPriceNumber = computedCashoutAmount;
  const sellPriceFormatted = sellPriceNumber.toLocaleString('fr-FR');

  // Mise et Gains formatés avec le symbole F (ex: 90 F, 522 F, 156.6 F comme sur les captures)
  const stakeFormatted = formatCurrency(currentCoupon?.stake ?? 90);
  const potentialPayoutFormatted = formatCurrency(currentCoupon?.potentialPayout ?? 522);
  const actualPayoutFormatted = formatCurrency(
    currentCoupon?.actualPayout ?? currentCoupon?.potentialPayout ?? 156.6
  );

  // Ticket date & numéro (affiche l'heure de mise du coupon en priorité)
  const ticketDate = currentCoupon?.createdAt
    ? formatBetDate(currentCoupon.createdAt)
    : currentCoupon?.matchTime && currentCoupon?.matchDate
      ? `${currentCoupon.matchDate} (${currentCoupon.matchTime})`
      : '29.10.2026 (22:23)';
  const ticketNumber = currentCoupon?.id || (currentCoupon as any)?.ticketNumber || '99755801725';

  // 2. Handlers d'action
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (navigation?.canGoBack && navigation.canGoBack()) {
      navigation.goBack();
    } else {
      try {
        navigation?.navigate?.('MainTabs', { screen: 'Historique' });
      } catch (e) {
        try {
          navigation?.navigate?.('Historique');
        } catch (err) {
          // Fallback no-op
        }
      }
    }
  };

  const handleDuplicate = () => {
    if (currentCoupon) {
      const rawEventsToCopy =
        currentCoupon.events && currentCoupon.events.length > 0
          ? currentCoupon.events.filter(
            (e) => String(e.sport || '').toUpperCase() !== 'BONUS'
          )
          : events
            .filter((ev) => !ev.isBonus)
            .map((ev, i) => ({
              id: `ev-dup-${Date.now()}-${i}`,
              sport: ev.sport || 'Football',
              league: ev.league || 'LaLiga',
              date: ev.date || '30.10.2026 (21:00)',
              homeTeam: { name: ev.homeTeam || 'Barcelone', logo: ev.homeLogo },
              awayTeam: { name: ev.awayTeam || 'Alavés', logo: ev.awayLogo },
              prediction: ev.market || '1X2. V1',
              odd: Number(ev.odd) || 1.4,
              status: 'Accepté' as const,
            }));

      duplicateCoupon(currentCoupon.id);
      duplicateFromCoupon({
        ...currentCoupon,
        events: rawEventsToCopy,
      });

      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
      } catch {
        // noop
      }
    }

    try {
      navigation.navigate('MainTabs', { screen: 'CouponTab' });
    } catch {
      try {
        navigation.navigate('CouponTab');
      } catch {
        navigation.navigate('Coupon');
      }
    }
  };

  const handleMore = () => {
    if (onMore) {
      onMore();
      return;
    }
    setIsMoreModalVisible(true);
  };

  const handleCashout = () => {
    Alert.alert(
      'Confirmer la vente (Cashout)',
      `Vendre ce coupon immédiatement pour ${sellPriceFormatted} ₣ ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Vendre',
          style: 'default',
          onPress: () => {
            executeCashout(currentCoupon.id);
            Alert.alert(
              'Vente effectuée',
              `Votre compte a été crédité de ${sellPriceFormatted} ₣.`
            );
          },
        },
      ]
    );
  };

  const handlePressEvent = (ev: BetDetailEvent) => {
    if (ev.isBonus) {
      return;
    }
    if (ev.isPoker) {
      navigation?.navigate?.('PokerLiveMatch', {
        matchId: ev.matchId || ev.id,
        event: {
          id: ev.id,
          sport: 'TvBet. POKER',
          league: ev.league || 'TvBet. POKER',
          homeTeam: { name: 'TvBet. POKER' },
          awayTeam: { name: ev.roundCode || 'PB232803' },
          prediction: ev.market,
          odd: Number(ev.odd) || 5.8,
          roundCode: ev.roundCode || 'PB232803',
          date: ev.date,
          status: ev.status === 'Gain' ? 'Payé' : ev.status === 'Perte' ? 'Perdu' : 'Accepté',
          pokerResult: ev.pokerDraw ? {
            board: ev.pokerDraw.board,
            hands: ev.pokerDraw.hands,
            winnerLabel: ev.pokerDraw.winnerLabel,
          } : undefined,
        },
      });
      return;
    }

    const liveState = getEventLiveProgress(ev, currentTime);
    const isFinishedOrResolved =
      liveState.isFinished ||
      ev.status === 'Gain' ||
      ev.status === 'Perte' ||
      ev.status === 'Payé' ||
      ev.status === 'Perdu';
    const isEventLost = ev.status === 'Perte' || ev.status === 'Perdu';
    const isEventPreMatch = !isFinishedOrResolved && !liveState.hasStarted;

    if (ev.isFifa) {
      const completeFifa = isFinishedOrResolved
        ? ensureTwoHalvesScoreFormat({
          event: ev,
          rawScoreFinal: ev.scoreFinal,
          rawScoreDetail: ev.scoreDetail,
          isWin: !isEventLost,
        })
        : null;

      const resolvedFifaScore = completeFifa
        ? completeFifa.scoreFinal
        : ev.scoreFinal || (ev.scoreDetail ? ev.scoreDetail.split('(')[0].trim() : undefined);
      const resolvedFifaDetail = completeFifa ? completeFifa.scoreDetail : ev.scoreDetail;

      navigation?.navigate?.('FifaLiveMatch', {
        event: {
          id: ev.id,
          sport: 'FIFA',
          league: ev.league,
          homeTeam: { name: ev.homeTeam, logo: ev.homeLogo },
          awayTeam: { name: ev.awayTeam, logo: ev.awayLogo },
          score: resolvedFifaScore,
          actualScore: resolvedFifaScore,
          finalScore: resolvedFifaScore,
          halftimeScore: resolvedFifaDetail,
          scoreDetail: resolvedFifaDetail,
          date: ev.date,
          rawDate: ev.rawDate,
          startDate: ev.startDate,
          matchDate: ev.matchDate,
          matchTime: ev.matchTime,
          durationSeconds: ev.durationSeconds,
          elapsedSeconds: ev.elapsedSeconds,
          hasCustomElapsed: (ev as any).hasCustomElapsed,
          liveStartedAt: (ev as any).liveStartedAt,
          prediction: ev.market,
          odd: Number(ev.odd) || 1.92,
          status: isFinishedOrResolved
            ? isEventLost
              ? 'Perdu'
              : 'Payé'
            : 'Accepté',
          isFinished: isFinishedOrResolved,
          isPreMatch: isEventPreMatch,
          isLive: !isFinishedOrResolved && liveState.isLive,
        },
      });
      return;
    }

    const targetScreen = isFinishedOrResolved
      ? 'MatchStatistics'
      : resolveMatchNavigationTarget(ev.status, ev.status === 'Gain');
    const resolvedScore =
      ev.scoreFinal ||
      (ev.scoreDetail ? ev.scoreDetail.split('(')[0].trim() : undefined);
    const eventPayload = {
      id: ev.id || ev.matchId,
      matchId: ev.matchId,
      sport: ev.sport || 'Football',
      league: ev.league,
      date: ev.date,
      rawDate: ev.rawDate,
      startDate: ev.startDate,
      matchDate: ev.matchDate,
      matchTime: ev.matchTime,
      roundCode: ev.roundCode,
      homeTeam: { name: ev.homeTeam, logo: ev.homeLogo },
      awayTeam: { name: ev.awayTeam, logo: ev.awayLogo },
      prediction: ev.market,
      odd: Number(ev.odd) || 1.5,
      status: ev.status === 'Gain' ? 'Payé' : ev.status === 'Perte' ? 'Perdu' : 'Accepté',
      isWon: ev.status === 'Gain',
      actualScore: resolvedScore,
      finalScore: resolvedScore,
      halftimeScore: ev.scoreDetail || resolvedScore,
      score: resolvedScore,
    };

    navigation?.navigate?.(targetScreen, {
      matchId: ev.matchId,
      event: eventPayload,
      match: eventPayload,
    });
  };

  // Suivi du scroll pour afficher la barre collante Cotes / Mise / Gains (identique aux vidéos)
  const [isStickyVisible, setIsStickyVisible] = useState(false);

  const stickyBarOpacity = scrollY.interpolate({
    inputRange: [70, 105],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const rawHeaderBg = getHeaderBgColor(currentTheme);
  const rawScreenBg = getScreenBgColor(currentTheme);
  const headerBg = isDark && isMelbet && !isBlack ? '#373F42' : rawHeaderBg;
  const screenBg = isDark && isMelbet && !isBlack ? '#283033' : rawScreenBg;
  const cardSurfaceBg = isDark
    ? isMelbet && !isBlack
      ? '#373F42'
      : currentTheme.cardBackground
    : currentTheme.cardBackground;
  const dividerColor = isDark
    ? isMelbet && !isBlack
      ? '#454E53'
      : (currentTheme.divider || currentTheme.border || '#323840')
    : (currentTheme.divider || currentTheme.border || '#F0F4F8');
  const labelGrayColor = isDark
    ? isMelbet && !isBlack
      ? '#98A0A3'
      : (currentTheme.textSecondary || '#8A949E')
    : currentTheme.textSecondary;
  const valueWhiteColor = isDark ? (currentTheme.textPrimary || '#F4FBFF') : currentTheme.textPrimary;
  const headerRightIconColor = isDark
    ? isMelbet && !isBlack
      ? '#98A0A3'
      : (currentTheme.textSecondary || '#8A949E')
    : primaryActionColor;

  const statusBarStyle = getStatusBarStyleForTheme(currentTheme, headerBg);
  const topInset = getTopSafeInset(insets.top);
  useSyncTopSafeAreaColor(headerBg, statusBarStyle === 'light-content');
  const headerBarHeight = 40;
  const headerNavColor = isDark
    ? labelGrayColor
    : currentTheme.colors?.textSecondary || primaryActionColor;
  const summaryAvatarBg =
    currentTheme.colors?.filterChipBg || currentTheme.colors?.background;
  const summaryIconColor =
    currentTheme.colors?.textSecondary || labelGrayColor;
  const badgeIconStroke = currentTheme.colors?.primaryText || currentTheme.textWhite;

  return (
    <View
      style={[
        styles.safeContainer,
        { backgroundColor: screenBg },
      ]}
    >
      <StatusBar
        animated
        barStyle={statusBarStyle}
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />

      {/* ================================================================== */}
      {/* 1. HEADER SUPÉRIEUR FIXE (Couverture Edge-to-Edge avec insets.top) */}
      {/* ================================================================== */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: headerBg,
            paddingTop: topInset,
            height: headerBarHeight + topInset,
          },
        ]}
      >
        <TouchableOpacity
          onPress={handleBack}
          style={[styles.headerBtn, { height: headerBarHeight }]}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityLabel="Retour"
        >
            <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
              <Path
                d="M15 19L8 12L15 5"
                stroke={headerNavColor}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
        </TouchableOpacity>

        <View
          style={[
            styles.headerTitleWrap,
            { top: topInset, height: headerBarHeight },
          ]}
          pointerEvents="none"
        >
          <Text
            style={[
              styles.headerTitle,
              {
                color: isDark
                    ? labelGrayColor
                    : is1xBetTheme
                  ? labelGrayColor
                : valueWhiteColor,
              },
            ]}
          >
          Informations sur le pari
        </Text>
      </View>

      <View style={styles.headerActions}>
        {isAccepted && (
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => Alert.alert('Notifications', 'Notifications activées pour ce pari.')}
          >
            <OfficialBellIcon
              size={23}
              color={headerNavColor}
            />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.headerActionBtn}
          onPress={handleMore}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <OfficialThreeDotsIcon
            size={22}
            color={headerNavColor}
          />
        </TouchableOpacity>
      </View>
    </View>

      {/* ================================================================== */ }
  {/* 1B. BARRE COLLANTE COTES / MISE / GAINS AU SCROLL (COMME LA VIDÉO) */ }
  {/* ================================================================== */ }
  <Animated.View
    pointerEvents={isStickyVisible ? 'auto' : 'none'}
    style={[
      styles.stickyFinancialBar,
      {
        top: headerBarHeight + topInset,
        opacity: stickyBarOpacity,
        backgroundColor: cardSurfaceBg,
      },
    ]}
  >
    <View style={styles.financialRow}>
      <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Cotes:</Text>
      <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
        {formatCleanOdds(currentCoupon?.totalOdds || 1.921)}
      </Text>
    </View>

    <View style={styles.financialRow}>
      <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Mise:</Text>
      <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>{stakeFormatted}</Text>
    </View>

    {isAccepted && (
      <View style={styles.financialRow}>
        <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Gains potentiels:</Text>
        <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>{potentialPayoutFormatted}</Text>
      </View>
    )}

    {isPaid && (
      <View style={styles.financialRow}>
        <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Gains:</Text>
        <Text style={[styles.financialValueBold, { color: payeColor }]}>
          {actualPayoutFormatted}
        </Text>
      </View>
    )}

    {isLost && (
      <View style={styles.financialRow}>
        <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Statut:</Text>
        <Text style={[styles.financialValueBold, { color: perduColor }]}>
          Perdu
        </Text>
      </View>
    )}
  </Animated.View>

  {/* ================================================================== */ }
  {/* 2. CONTENU DÉFILANT                                               */ }
  {/* ================================================================== */ }
  <Animated.ScrollView
    style={[styles.scrollView, { backgroundColor: screenBg }]}
    contentContainerStyle={[
      styles.scrollContent,
      contentContainerStyle,
      {
        paddingBottom:
          bottomBarHeight + (showDuplicateFooter ? (showSellButton ? 132 : 82) : 28),
      },
    ]}
    keyboardShouldPersistTaps="always"
    keyboardDismissMode="none"
    showsVerticalScrollIndicator={false}
    onScroll={Animated.event(
      [{ nativeEvent: { contentOffset: { y: scrollY } } }],
      {
        useNativeDriver: false,
        listener: (event: any) => {
          const offsetY = event.nativeEvent.contentOffset.y;
          if (offsetY > 75 && !isStickyVisible) {
            setIsStickyVisible(true);
          } else if (offsetY <= 75 && isStickyVisible) {
            setIsStickyVisible(false);
          }
        },
      }
    )}
    scrollEventThrottle={16}
  >
    {/* ================================================================ */}
    {/* BLOC RÉSUMÉ SUPÉRIEUR                                            */}
    {/* ================================================================ */}
    <View
      style={[
        styles.summaryCard,
        { backgroundColor: cardSurfaceBg, overflow: 'hidden' },
      ]}
    >
      {/* En-tête du ticket : Avatar + Type + Date + Badge Principaux événements / En direct */}
      <View style={styles.summaryHeaderRow}>
        <View style={styles.avatarWrap}>
          <View
            style={[
              styles.avatarCircle,
              {
                backgroundColor: summaryAvatarBg,
              },
            ]}
          >
            {isPokerCoupon ? (
              <OneXBetPokerCardsIcon
                size={26}
                color={summaryIconColor}
                cutoutColor={summaryAvatarBg}
              />
            ) : isCombine ? (
              <Image
                source={ASSET_ICONS.combine}
                style={[
                  styles.avatarIconCombine,
                  {
                    tintColor: summaryIconColor,
                  },
                ]}
                resizeMode="contain"
              />
            ) : isFifaCoupon ? (
              <Image
                source={ASSET_ICONS.fifa}
                style={[
                  styles.avatarIconFifa,
                  { tintColor: summaryIconColor },
                ]}
                resizeMode="contain"
              />
            ) : (
              <OneXBetFootballIcon
                size={26}
                color={summaryIconColor}
              />
            )}
          </View>

          {/* Badge de vérification superposé en bas à droite */}
          <View
            style={[
              styles.statusMiniDot,
              {
                backgroundColor: statusBadgeBg,
                borderColor: cardSurfaceBg,
                borderWidth: 1.8,
              },
            ]}
          >
            {(isAccepted || isPaid) && (
              <Svg width={9.5} height={9.5} viewBox="0 0 12 12" fill="none" style={{ width: 9.5, height: 9.5 }}>
                <Path
                  d="M2.5 6.2L5 8.6L9.6 3.6"
                  stroke={badgeIconStroke}
                  strokeWidth={2.1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            )}
            {isLost && (
              <Svg width={9} height={9} viewBox="0 0 12 12" fill="none" style={{ width: 9, height: 9 }}>
                <Rect x="2.5" y="5" width="7" height="2" rx="1" fill={badgeIconStroke} />
              </Svg>
            )}
          </View>
        </View>

        <View style={styles.summaryMetaCol}>
          <Text style={[styles.summaryDateText, { color: labelGrayColor }]}>
            {ticketDate}
          </Text>
          <Text style={[styles.summaryTypeText, { color: valueWhiteColor }]}>
            {typeLabel}
          </Text>
          <Text
            style={[
              styles.summaryNumberText,
              { color: isDark ? valueWhiteColor : labelGrayColor },
            ]}
          >
            № {ticketNumber}
          </Text>
        </View>

        {/* Badge Principaux événements (UCL, EPL, LaLiga, Serie A, Europa League, UECL) ou En direct */}
        {displayEvents.some((e) => {
          if (e.isBonus) return false;
          const prog = getEventLiveProgress(e, currentTime);
          const evSettled =
            e.status === 'Gain' ||
            e.status === 'gagne' ||
            e.status === 'Perte' ||
            e.status === 'perdu' ||
            isPaid ||
            isLost;
          const evFifa = isFifaEventLike(e);
          const evPoker = Boolean(
            e.isPoker ||
            String(e.sport || '').toUpperCase().includes('POKER') ||
            String(e.sport || '').toUpperCase().includes('TVBET')
          );
          return (!evSettled && (evFifa || evPoker || prog.isLive)) || prog.isLive;
        }) ? (
          <View style={[styles.liveRedBadge, { backgroundColor: liveBadgeBg }]}>
            <View style={styles.liveRedBadgeDot} />
            <Text style={styles.liveRedBadgeText}>En direct</Text>
          </View>
        ) : summaryPrincipalBadge ? (
          <View style={styles.leagueBadge}>
            <Text style={styles.leagueBadgeText}>{summaryPrincipalBadge}</Text>
          </View>
        ) : null}
      </View>

      {/* Séparateur horizontal supérieur */}
      <View
        style={[
          styles.thinDivider,
          { backgroundColor: dividerColor },
        ]}
      />

      {/* Conteneur des lignes financières */}
      <View style={styles.financialBlockContainer}>
        {/* Ligne Événements si Combiné */}
        {(isCombine || totalEventsCount > 1) && (
          <View style={styles.eventsRowContainer}>
            <View style={styles.eventsLeftGroup}>
              <View style={{ marginRight: 8 }}>
                <OfficialLayersIcon
                  size={16}
                  color={labelGrayColor}
                />
              </View>
              <Text style={[styles.eventsCountText, { color: valueWhiteColor }]}>
                Événements : {totalEventsCount}
              </Text>
            </View>
            <Text style={[styles.eventsFinishedText, { color: valueWhiteColor }]}>
              {completedEventsCount} sur {matchEventsTotal} terminés
            </Text>
          </View>
        )}

        {/* Lignes Financières */}
        <View style={styles.financialRow}>
          <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Cotes:</Text>
          <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
            {formatCleanOdds(currentCoupon?.totalOdds || 1.921)}
          </Text>
        </View>

        <View style={styles.financialRow}>
          <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Mise:</Text>
          <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
            {stakeFormatted}
          </Text>
        </View>

        {/* Ligne Gains potentiels (si Accepté) ou Gains (si Payé) */}
        {isAccepted && (
          <View style={styles.financialRow}>
            <Text style={[styles.financialLabel, { color: labelGrayColor }]}>
              Gains potentiels:
            </Text>
            <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
              {potentialPayoutFormatted}
            </Text>
          </View>
        )}

        {isPaid && (
          <View style={styles.financialRow}>
            <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Gains:</Text>
              <Text style={[styles.financialValueBold, { color: payeColor }]}>
                {actualPayoutFormatted}
              </Text>
          </View>
        )}

        {/* Ligne Statut */}
        <View style={styles.financialRow}>
          <Text style={[styles.financialLabel, { color: labelGrayColor }]}>Statut:</Text>
          <Text
            style={[
              styles.financialValueStatus,
              { color: statusColor },
            ]}
          >
            {statusLabel}
          </Text>
        </View>
      </View>
    </View>

    {/* ================================================================ */}
    {/* CARTES DES ÉVÉNEMENTS / SÉLECTIONS                                */}
    {/* ================================================================ */}
    {displayEvents.map((ev, index) => {
      // Chaque événement possède son statut propre (Accepté / Perdu / Gain) indépendamment des autres
      const isEventGain = ev.status === 'Gain' || ev.status === 'gagne';
      const isEventPerte = ev.status === 'Perte' || ev.status === 'perdu';
      const isEventSettled = isEventGain || isEventPerte;
      const eventStatusLabel = isEventGain ? 'Gain' : isEventPerte ? 'Perte' : 'Accepté';
      const eventStatusColor = isEventGain ? payeColor : isEventPerte ? perduColor : accepteColor;

      // Machine à États Temporelle en temps réel (PRE_MATCH -> LIVE -> FINISHED) via currentTime (1000ms)
      const liveProgress = getEventLiveProgress(ev, currentTime);
      const isFifaEvent = isFifaEventLike(ev);

      // État C : Terminé ou événement résolu (Gain / Payé / Perte)
      const isEventFinished = isEventSettled || liveProgress.isFinished;
      // État B : En direct uniquement lorsque l'heure de début est atteinte (now >= startTime et now < startTime + durationSeconds, non terminé)
      const isEventLive = !isEventFinished && liveProgress.isLive;
      // État A : Avant le début de l'événement (now < startTime et non terminé)
      const isPreMatch = !isEventFinished && !isEventLive;

      const hasEventStarted = !isPreMatch;
      const showElapsedRow = isEventLive;
      const elapsedSec = liveProgress.elapsedSeconds;

      // Format exact DD.MM.YYYY (HH:mm) conforme à detail.mp4 (ex: 28.11.2026 (20:45))
      const displayDate = ev.matchDate && ev.matchTime
        ? `${ev.matchDate} (${ev.matchTime})`
        : formatBetDate(ev.rawDate || ev.date) || formatFrenchEventDate(ev.rawDate || ev.date);

      const isStandardMatch = !ev.isPoker && !ev.isBonus && !ev.isOutright;

      const liveAdaptiveScore =
        isStandardMatch && isEventLive
          ? computeAdaptiveLiveScore({
            marketLabel: ev.market,
            elapsedSeconds: elapsedSec,
            durationSeconds: liveProgress.durationSeconds,
            isFifa: isFifaEvent,
          })
          : null;

      const finishedFormattedScore =
        isStandardMatch && isEventFinished
          ? ensureTwoHalvesScoreFormat({
            event: ev,
            rawScoreFinal: ev.scoreFinal,
            rawScoreDetail: ev.scoreDetail,
            isWin: !isEventPerte,
          })
          : null;

      const effectiveScoreFinal = isPreMatch
        ? undefined
        : isEventLive
          ? ev.scoreFinal || liveAdaptiveScore?.mainScore || '0:0'
          : finishedFormattedScore?.scoreFinal || ev.scoreFinal;

      const effectiveScoreDetail = isPreMatch
        ? undefined
        : isEventLive
          ? ev.scoreDetail || liveAdaptiveScore?.detailedScore || '0:0 (0:0)'
          : finishedFormattedScore?.scoreDetail || ev.scoreDetail;

      const showEventLiveBadge =
        (!isEventFinished && (isFifaEvent || ev.isPoker)) ||
        (isFifaEvent && hasEventStarted) ||
        isEventLive;

      const evPrincipalBadge = getPrincipalLeagueBadge(ev);

      // Rendu dédié pour la carte Bonus (identique à detail.mp4)
      if (ev.isBonus) {
        return (
          <View
            key={ev.id || index}
            style={[styles.eventCard, { backgroundColor: cardSurfaceBg }]}
          >
            <View style={styles.bonusCardHeader}>
              <View style={styles.eventSportIconWrap}>
                <OneXBetBonusGiftIcon size={24} color={isDark ? labelGrayColor : '#7990A6'} />
              </View>
              <Text style={[styles.bonusHeaderTitle, { color: labelGrayColor }]}>
                Bonus
              </Text>
            </View>

            <View style={styles.bonusCenterBox}>
              <Text style={[styles.bonusCenterTitle, { color: valueWhiteColor }]}>
                {ev.market || 'Bonus, Bonus pari combiné'}
              </Text>
            </View>

            <View
              style={[
                styles.eventInternalDivider,
                { backgroundColor: dividerColor },
              ]}
            />

            <View style={styles.bonusFooterBox}>
              <Text style={[styles.eventMarketName, { color: valueWhiteColor }]}>
                Bonus
              </Text>
              <Text style={[styles.eventOddText, { color: valueWhiteColor }]}>
                {ev.odd}
              </Text>
            </View>
          </View>
        );
      }

      return (
        <TouchableOpacity
          key={ev.id || index}
          activeOpacity={0.88}
          onPress={() => handlePressEvent(ev)}
          onLongPress={() => {
            setSelectedEventIdForEdit(ev.id || null);
            setIsScoreModalVisible(true);
          }}
          delayLongPress={260}
          style={[styles.eventCard, { backgroundColor: cardSurfaceBg }]}
        >
          {/* Badge • En direct ou Badge Ligue Principale (UCL, EPL, LaLiga, Serie A, Europa League, UECL) */}
          {showEventLiveBadge ? (
            <View style={[styles.cardCornerLiveBadge, { backgroundColor: liveBadgeBg }]}>
              <View style={styles.liveRedBadgeDot} />
              <Text style={styles.liveRedBadgeText}>En direct</Text>
            </View>
          ) : evPrincipalBadge ? (
            <View style={styles.cardCornerLeagueBadge}>
              <Text style={styles.leagueBadgeText}>{evPrincipalBadge}</Text>
            </View>
          ) : null}

          {/* En-tête de la compétition avec icône vectorielle nette */}
          <View style={styles.eventCardTopPad}>
            <View style={styles.eventCardHeader}>
              <View style={styles.eventSportIconWrap}>
                {ev.isPoker ? (
                  <OneXBetPokerCardsIcon
                    size={23}
                    color={isDark ? labelGrayColor : '#6A839C'}
                    cutoutColor={cardSurfaceBg}
                  />
                ) : ev.sport === 'FIFA' || ev.isFifa || isFifaEvent ? (
                  <Image
                    source={ASSET_ICONS.fifa}
                    style={[
                      styles.eventSportIcon,
                      { tintColor: currentTheme.textSecondary || '#6E849B' },
                    ]}
                    resizeMode="contain"
                  />
                ) : (
                  <OneXBetFootballIcon
                    size={23}
                    color={isDark ? labelGrayColor : '#7990A6'}
                  />
                )}
              </View>

              <View style={styles.eventLeagueInfoCol}>
                <Text
                  style={[styles.eventLeagueText, { color: labelGrayColor }]}
                >
                  {ev.isPoker
                    ? (ev.league || 'TvBet. POKER')
                    : isFifaEvent
                      ? (ev.league?.startsWith('FIFA') ? ev.league : `FIFA. ${ev.league || '5x5 Rush. Superligue'}`)
                      : formatFootballHeader(ev.sport, ev.league)}
                </Text>
                <Text style={[styles.eventDateText, { color: labelGrayColor }]}>
                  {displayDate}
                </Text>
              </View>
            </View>

            {/* Zone d'affrontement centrale */}
            {ev.isPoker ? (
              <View style={styles.eventPokerContainer}>
                {!isEventSettled ? (
                  <Text style={[styles.eventPokerTitleLive, { color: valueWhiteColor }]}>
                    POKER
                  </Text>
                ) : (
                  <>
                    <Text style={[styles.eventPokerTitle, { color: valueWhiteColor }]}>
                      POKER
                    </Text>
                    {Boolean(ev.pokerDraw) && (
                      <View style={styles.eventPokerHandsBox}>
                        {ev.pokerDraw?.hands?.map((h: any, hIdx: number) => (
                          <PokerFormattedLine
                            key={h.id || hIdx}
                            label={`Main ${h.id || hIdx + 1}: `}
                            text={h.cards}
                            color={isDark ? '#93A7BC' : currentTheme.textSecondary}
                          />
                        ))}
                        <PokerFormattedLine
                          label="Table : "
                          text={ev.pokerDraw?.board || ''}
                          color={isDark ? '#93A7BC' : currentTheme.textSecondary}
                        />
                        {Boolean(ev.pokerDraw?.winnerLabel) && (
                          <PokerFormattedLine
                            label="Gagnant : "
                            text={
                              ev.pokerDraw?.winnerLabel
                                ? ev.pokerDraw.winnerLabel.replace(/^Main\s+/i, '')
                                : ''
                            }
                            color={isDark ? '#93A7BC' : currentTheme.textSecondary}
                          />
                        )}
                      </View>
                    )}
                  </>
                )}
              </View>
            ) : ev.isOutright ? (
              <View style={styles.eventOutrightContainer}>
                <Text style={[styles.eventOutrightText, { color: valueWhiteColor }]}>
                  {ev.outrightTitle || ev.homeTeam}
                </Text>
              </View>
            ) : (
              <View style={styles.eventMatchBlock}>
                <View
                  style={[
                    styles.eventFaceoffContainer,
                    !(Boolean(effectiveScoreDetail) && hasEventStarted) && {
                      marginBottom: 15,
                    },
                  ]}
                >
                  {/* Équipe 1 (Gauche) : Texte aligné à droite + Logo 34x34 */}
                  <View style={styles.teamLeftContainer}>
                    <View style={styles.teamLeftTextWrap}>
                      <Text
                        style={[styles.teamNameLeft, { color: valueWhiteColor }]}
                        numberOfLines={2}
                      >
                        {ev.homeTeam}
                      </Text>
                    </View>
                    <TeamLogo
                      teamName={ev.homeTeam}
                      logoUrl={ev.homeLogo}
                      leagueName={ev.league}
                      size={34}
                    />
                  </View>

                  {/* Centre : VS ou Score */}
                  {effectiveScoreFinal && hasEventStarted ? (
                    <Text style={[styles.mainScoreText, { color: valueWhiteColor }]}>
                      {effectiveScoreFinal}
                    </Text>
                  ) : (
                    <Text style={[styles.vsText, { color: valueWhiteColor }]}>
                      VS
                    </Text>
                  )}

                  {/* Équipe 2 (Droite) : Logo 34x34 + Texte aligné à gauche */}
                  <View style={styles.teamRightContainer}>
                    <TeamLogo
                      teamName={ev.awayTeam}
                      logoUrl={ev.awayLogo}
                      leagueName={ev.league}
                      size={34}
                    />
                    <View style={styles.teamRightTextWrap}>
                      <Text
                        style={[styles.teamNameRight, { color: valueWhiteColor }]}
                        numberOfLines={2}
                      >
                        {ev.awayTeam}
                      </Text>
                    </View>
                  </View>
                </View>

                {Boolean(effectiveScoreDetail) && hasEventStarted && (
                  <Text
                    style={[
                      styles.detailScoreBelowText,
                      { color: labelGrayColor },
                    ]}
                  >
                    {effectiveScoreDetail}
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* Séparateur interne pleine largeur bord à bord */}
          <View
            style={[
              styles.eventInternalDivider,
              { backgroundColor: dividerColor },
            ]}
          />

          {/* Pied de la carte : Marché & Cote + EN DIRECT / temps écoulé + Statut */}
          <View style={styles.eventFooterBox}>
            <View style={styles.eventMarketRow}>
              <Text
                style={[styles.eventMarketName, { color: valueWhiteColor }]}
                numberOfLines={2}
              >
                {ev.market}
              </Text>
              <Text style={[styles.eventOddText, { color: valueWhiteColor }]}>
                {ev.odd}
              </Text>
            </View>

            {showElapsedRow && !ev.isPoker && (
              <View style={styles.eventLiveTimeRow}>
                <Text style={[styles.eventLiveLabel, { color: labelGrayColor }]}>
                  EN DIRECT
                </Text>
                <Text style={[styles.eventLiveTimeValue, { color: valueWhiteColor }]}>
                  temps écoulé : {formatSecondsToMMSS(elapsedSec)}
                </Text>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                setSelectedEventIdForEdit(ev.id || null);
                setIsScoreModalVisible(true);
              }}
              style={styles.eventStatusRow}
            >
              <Text style={[styles.eventStatusLabel, { color: labelGrayColor }]}>
                Statut:
              </Text>
              <Text
                style={[
                  styles.eventStatusValue,
                  {
                    color: eventStatusColor,
                  },
                ]}
              >
                {eventStatusLabel}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Informations supplémentaires pour Poker */}
          {ev.isPoker && Boolean(ev.roundCode) && (
            <>
              <View
                style={[
                  styles.eventInternalDivider,
                  { backgroundColor: dividerColor },
                ]}
              />
              <View style={styles.extraInfoBox}>
                <Text
                  style={[
                    styles.extraInfoTitle,
                    { color: labelGrayColor },
                  ]}
                >
                  Informations supplémentaires
                </Text>
                <Text style={[styles.extraInfoValue, { color: valueWhiteColor }]}>
                  {ev.roundCode}
                </Text>
              </View>
            </>
          )}
        </TouchableOpacity>
      );
    })}
  </Animated.ScrollView>

  {/* ================================================================== */ }
  {/* 6. BARRE D'ACTION INFÉRIEURE (VENDRE SELON PROBABILITÉ + DUPLIQUER SI NON PAYÉ) */ }
  {/* ================================================================== */ }
  {
    showDuplicateFooter && (
      <View
        style={[
          styles.fixedFooter,
          {
            bottom: bottomBarHeight,
            backgroundColor: cardSurfaceBg || (isDark ? '#373F42' : '#FFFFFF'),
          },
        ]}
      >
        <View style={[{ width: '100%', gap: 9 }, contentContainerStyle]}>
          {showSellButton && (
            <TouchableOpacity
              style={[
                styles.sellFooterBtn,
                {
                  backgroundColor:
                    currentTheme?.cashoutButton?.bg ||
                    (isMelbet ? '#CC841E' : currentTheme?.primary || '#4A8AE8'),
                },
              ]}
              activeOpacity={0.85}
              onPress={handleCashout}
            >
              <Text
                style={[
                  styles.sellFooterBtnText,
                  { color: currentTheme?.cashoutButton?.text || '#FFFFFF' },
                ]}
              >
                Vendre pour {sellPriceFormatted} ₣
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.duplicateFooterBtn,
              {
                backgroundColor:
                  isMelbet && isDark && !isBlack
                    ? '#283033'
                    : (currentTheme?.duplicateButton?.bg ||
                      (isDark ? '#1A222C' : '#EEF2F6')),
              },
            ]}
            activeOpacity={0.85}
            onPress={handleDuplicate}
          >
            <Text
              style={[
                styles.duplicateFooterBtnText,
                {
                  color:
                    isMelbet && isDark
                      ? '#CC8A1E'
                      : (currentTheme?.duplicateButton?.text ||
                        currentTheme?.primary ||
                        '#4A8AE8'),
                },
              ]}
            >
              Dupliquer le coupon de pari
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  }

  {/* Menu d'options du coupon (Modification individuelle par événement ou globale) */ }
  {
    isMoreModalVisible && (
      <Modal
        visible={isMoreModalVisible}
        transparent
        animationType="none"
        onRequestClose={() => setIsMoreModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.52)',
            justifyContent: 'flex-end',
          }}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsMoreModalVisible(false)}
          />
          <View
            style={[
              modalSheetStyle,
              {
                backgroundColor: cardSurfaceBg || (isDark ? '#373F42' : '#FFFFFF'),
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
                paddingHorizontal: 18,
                paddingTop: 14,
                paddingBottom: Math.max(24, insets.bottom + 14),
                zIndex: 2,
                maxHeight: '82%',
              },
            ]}
          >
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: dividerColor || '#CBD5E1',
                alignSelf: 'center',
                marginBottom: 12,
              }}
            />
            <Text
              style={{
                fontSize: 16,
                fontWeight: '700',
                color: valueWhiteColor,
                textAlign: 'center',
                marginBottom: 10,
              }}
            >
              Pari № {ticketNumber}
            </Text>

            {/* Liste des événements pour modifier chaque événement individuellement */}
            {nonBonusEvents.length > 0 && (
              <View style={{ marginBottom: 8 }}>
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: labelGrayColor,
                    marginBottom: 6,
                    textTransform: 'uppercase',
                  }}
                >
                  Modifier un événement individuellement ({completedEventsCount}/{matchEventsTotal} terminés)
                </Text>
                {nonBonusEvents.map((evItem, idx) => {
                  const isEvGain = evItem.status === 'Gain' || evItem.status === 'gagne';
                  const isEvPerte = evItem.status === 'Perte' || evItem.status === 'perdu';
                  const badgeColor = isEvGain ? payeColor : isEvPerte ? perduColor : accepteColor;
                  const badgeText = isEvGain ? 'Gain' : isEvPerte ? 'Perdu' : 'Accepté';
                  return (
                    <TouchableOpacity
                      key={evItem.id || idx}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 10,
                        backgroundColor: isDark ? '#283033' : '#F1F5F9',
                        marginBottom: 6,
                      }}
                      onPress={() => {
                        setIsMoreModalVisible(false);
                        setSelectedEventIdForEdit(evItem.id || null);
                        setIsScoreModalVisible(true);
                      }}
                    >
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: '600',
                            color: valueWhiteColor,
                          }}
                          numberOfLines={1}
                        >
                          {idx + 1}. {evItem.homeTeam} vs {evItem.awayTeam}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            color: labelGrayColor,
                            marginTop: 2,
                          }}
                          numberOfLines={1}
                        >
                          {evItem.market} • Cote {evItem.odd}
                        </Text>
                      </View>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 6,
                            backgroundColor: badgeColor + '24',
                            borderWidth: 1,
                            borderColor: badgeColor,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '700',
                              color: badgeColor,
                            }}
                          >
                            {badgeText}
                          </Text>
                        </View>
                        <Ionicons name="create-outline" size={18} color={labelGrayColor} />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 13,
                borderBottomWidth: 1,
                borderBottomColor: dividerColor,
              }}
              onPress={() => {
                setIsMoreModalVisible(false);
                setSelectedEventIdForEdit(null);
                setIsScoreModalVisible(true);
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '700',
                  color: payeColor,
                }}
              >
                Modifier tous les événements (Statuts & Scores)
              </Text>
              <Ionicons name="options-outline" size={21} color={payeColor} />
            </TouchableOpacity>

            {(isPaid || isLost || completedEventsCount > 0) && (
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 13,
                  borderBottomWidth: 1,
                  borderBottomColor: dividerColor,
                }}
                onPress={() => {
                  updateCouponStatus(currentCoupon.id, 'Accepté');
                  setIsMoreModalVisible(false);
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '600',
                    color: accepteColor,
                  }}
                >
                  Réinitialiser tout en Accepté (0 sur {matchEventsTotal} terminés)
                </Text>
                <Ionicons name="refresh-outline" size={20} color={accepteColor} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 13,
                borderBottomWidth: 1,
                borderBottomColor: dividerColor,
              }}
              onPress={() => {
                setIsMoreModalVisible(false);
                handleDuplicate();
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '500',
                  color: valueWhiteColor,
                }}
              >
                Dupliquer le coupon
              </Text>
              <Ionicons name="copy-outline" size={20} color={labelGrayColor} />
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 13,
                borderBottomWidth: 1,
                borderBottomColor: dividerColor,
              }}
              onPress={async () => {
                try {
                  await Clipboard.setStringAsync(ticketNumber);
                } catch {
                  // noop
                }
                setIsMoreModalVisible(false);
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '500',
                  color: valueWhiteColor,
                }}
              >
                Copier le numéro de coupon
              </Text>
              <Ionicons name="clipboard-outline" size={20} color={labelGrayColor} />
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                paddingVertical: 13,
                marginTop: 4,
                alignItems: 'center',
              }}
              onPress={() => setIsMoreModalVisible(false)}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '600',
                  color: labelGrayColor,
                }}
              >
                Fermer
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    )
  }

  {/* Modale de modification individuelle ou globale des événements (Accepté / Perdu / Gain + Scores) */ }
  <ScoreEditorModal
    visible={isScoreModalVisible}
    coupon={currentCoupon}
    targetEventId={selectedEventIdForEdit}
    onClose={() => {
      setIsScoreModalVisible(false);
      setSelectedEventIdForEdit(null);
    }}
  />
    </View >
  );
}

// Re-exports pour compatibilité
export const BetDetailTicketScreen = TicketDetailsScreen;
export const BetDetailsScreen = TicketDetailsScreen;
export const BetDetailScreen = TicketDetailsScreen;

// ============================================================================
// STYLES PIXEL-PERFECT (Melbet Thème)
// ============================================================================
const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },

  // 1. Barre d'En-tête Supérieure (Informations sur le pari)
  header: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    position: 'relative',
  },
  headerBtn: {
    width: 28,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  headerTitleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 24,
    zIndex: 2,
  },
  headerActionBtn: {
    padding: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // 1B. Barre collante Cotes / Mise / Gains au scroll
  stickyFinancialBar: {
    position: 'absolute',
    top: 40,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 5,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 6,
    zIndex: 50,
  },

  // 2. Bloc Résumé du Ticket
  summaryCard: {
    paddingTop: 6,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    marginBottom: 0,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  avatarWrap: {
    position: 'relative',
    width: 52,
    height: 52,
    marginRight: 9,
    marginTop: 2,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarIcon: {
    width: 26,
    height: 26,
  },
  avatarIconPoker: {
    width: 26,
    height: 26,
  },
  avatarIconFifa: {
    width: 28,
    height: 19,
  },
  avatarIconCombine: {
    width: 25,
    height: 25,
  },
  statusMiniDot: {
    position: 'absolute',
    bottom: -2,
    right: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryMetaCol: {
    flex: 1,
    justifyContent: 'flex-start',
    paddingRight: 8,
  },
  summaryDateText: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '400',
    marginBottom: 2,
  },
  summaryTypeText: {
    fontSize: 19.5,
    lineHeight: 23,
    fontWeight: '600',
    marginBottom: 4,
  },
  summaryNumberText: {
    fontSize: 12.5,
    lineHeight: 15,
    fontWeight: '400',
  },

  // Badge Ligue / Principaux événements
  leagueBadge: {
    backgroundColor: '#596EF6',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginTop: 1,
  },
  cardCornerLeagueBadge: {
    position: 'absolute',
    top: 8,
    right: 10,
    backgroundColor: '#596EF6',
    borderRadius: 6,
    paddingHorizontal: 7.5,
    paddingVertical: 2.5,
    zIndex: 5,
  },
  leagueBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },

  // 3. Bloc Financier (rythme vertical compact ~26px d'axe à axe)
  thinDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 0,
  },
  financialBlockContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 9,
    gap: 5,
  },
  financialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 0,
  },
  financialLabel: {
    fontSize: 14.5,
    lineHeight: 18,
    fontWeight: '400',
  },
  financialValueBold: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
  },
  financialValueStatus: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
  },

  eventsRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 0,
  },
  eventsLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  eventsCountText: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
  },
  eventsFinishedText: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
  },

  // 4. Carte d'Événement (bord à bord sur le séparateur interne)
  eventCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    marginHorizontal: 8,
    marginTop: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  eventCardTopPad: {
    paddingHorizontal: 12,
    paddingTop: 11,
  },
  cardCornerLiveBadge: {
    position: 'absolute',
    top: 8,
    right: 10,
    backgroundColor: '#E51B2E',
    borderRadius: 5,
    paddingHorizontal: 6.5,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 5,
  },
  eventCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  eventFifaLeftLabel: {
    width: 34,
    fontSize: 10.5,
    fontWeight: '900',
    color: '#8C9497',
    marginRight: 6,
    marginTop: 5,
  },
  eventSportIconWrap: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  eventSportIcon: {
    width: 22,
    height: 22,
    tintColor: '#98A0A3',
  },
  eventPokerIcon: {
    width: 20,
    height: 20,
    tintColor: '#98A0A3',
  },
  eventLeagueInfoCol: {
    flex: 1,
    paddingRight: 68,
    justifyContent: 'center',
  },
  eventLeagueText: {
    fontSize: 13,
    fontWeight: '400',
    color: '#5C748B',
    lineHeight: 16.5,
  },
  eventDateText: {
    fontSize: 13,
    fontWeight: '400',
    color: '#5C748B',
    marginTop: 2,
  },

  // Carte Bonus (detail.mp4 00:05)
  bonusCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 4,
  },
  bonusHeaderTitle: {
    fontSize: 13,
    color: '#5C748B',
    fontWeight: '400',
  },
  bonusCenterBox: {
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bonusCenterTitle: {
    fontSize: 14.5,
    fontWeight: '400',
    color: '#082C4C',
    textAlign: 'center',
  },
  bonusFooterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 11,
  },

  // Zone Poker
  eventPokerContainer: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventPokerTitleLive: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#082C4C',
    textAlign: 'center',
    paddingVertical: 14,
  },
  eventPokerTitle: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#082C4C',
    textAlign: 'center',
    marginBottom: 6,
  },
  eventPokerHandsBox: {
    alignItems: 'center',
    width: '100%',
    marginTop: 2,
  },

  // 5. Zone d'Affrontement et Pied de Carte
  eventMatchBlock: {
    width: '100%',
  },
  eventFaceoffContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  teamLeftContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  teamLeftTextWrap: {
    flex: 1,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  teamNameLeft: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#082C4C',
    textAlign: 'right',
    lineHeight: 18,
  },
  teamRightContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  teamRightTextWrap: {
    flex: 1,
    alignItems: 'flex-start',
    paddingLeft: 8,
  },
  teamNameRight: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#082C4C',
    textAlign: 'left',
    lineHeight: 18,
  },
  vsText: {
    fontSize: 18.5,
    fontWeight: '600',
    color: '#082C4C',
    marginHorizontal: 10,
  },
  mainScoreText: {
    fontSize: 18.5,
    fontWeight: '600',
    color: '#082C4C',
    marginHorizontal: 10,
  },
  detailScoreBelowText: {
    fontSize: 12.5,
    color: '#5C748B',
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 14,
    marginBottom: 11,
  },

  // Zone outright / vainqueur
  eventOutrightContainer: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventOutrightText: {
    fontSize: 14,
    fontWeight: '400',
    color: '#082C4C',
    textAlign: 'center',
  },

  // Séparateur interne pleine largeur bord à bord
  eventInternalDivider: {
    height: 1,
    backgroundColor: '#EDF0F5',
    width: '100%',
  },

  // Pied de la carte
  eventFooterBox: {
    width: '100%',
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 11,
  },
  eventMarketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  eventMarketName: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#082C4C',
    flex: 1,
    marginRight: 10,
  },
  eventOddText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#082C4C',
  },
  eventLiveTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  eventLiveLabel: {
    fontSize: 14,
    fontWeight: '400',
    color: '#5C748B',
  },
  eventLiveTimeValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#082C4C',
  },
  eventStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventStatusLabel: {
    fontSize: 14,
    fontWeight: '400',
    color: '#5C748B',
  },
  eventStatusValue: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#4A83C4',
  },

  // Badge • En direct (Résumé & Carte)
  liveRedBadge: {
    backgroundColor: '#E51B2E',
    borderRadius: 5,
    paddingHorizontal: 6.5,
    paddingVertical: 2,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  liveRedBadgeDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 1.75,
    backgroundColor: '#FFFFFF',
    marginRight: 4,
  },
  liveRedBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Section Informations supplémentaires (Poker)
  extraInfoBox: {
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  extraInfoTitle: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#5C748B',
    marginBottom: 2,
  },
  extraInfoValue: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#082C4C',
  },

  // 6. Barre d'Action Inférieure ("Dupliquer le coupon de pari" bleu doux #D3E9F9)
  fixedFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 9,
    zIndex: 100,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  sellFooterBtn: {
    backgroundColor: '#4381C5',
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sellFooterBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
  },
  duplicateFooterBtn: {
    backgroundColor: '#D3E9F9',
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  duplicateFooterBtnText: {
    color: '#4A83C4',
    fontSize: 16,
    fontWeight: '500',
  },
});
