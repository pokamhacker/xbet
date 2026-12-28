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
import { getTopSafeInset, useSyncTopSafeAreaColor, useSyncModalTopSafeArea } from '../utils/systemTopBar';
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
import { useTranslation } from '../store/languageStore';
import { BetSlip, MatchEvent, YahtzeeRoundResult, IndianPokerRoundResult } from '../types/bet';
import {
  isYahtzeeEvent,
  generateYahtzeeDrawForPrediction,
  normalizeYahtzeePredictionLabel,
} from '../utils/yahtzeeEngine';
import {
  isIndianPokerEvent,
  isIndianPokerCouponOnly,
  generateIndianPokerDrawForPrediction,
  normalizeIndianPokerPredictionLabel,
} from '../utils/indianPokerEngine';
import {
  YahtzeeDiceIcon,
  YahtzeePlayerAvatar,
} from '../components/yahtzee/YahtzeeIcons';
import { IndianPokerChipIcon } from '../components/indianpoker/IndianPokerIcons';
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
  isYahtzee?: boolean;
  isIndianPoker?: boolean;
  isFifa?: boolean;
  isBonus?: boolean;
  isLive?: boolean;
  durationSeconds?: number;
  elapsedSeconds?: number;
  badge?: string;
  roundCode?: string;
  drawNumber?: string;
  yahtzeeResult?: YahtzeeRoundResult;
  indianPokerResult?: IndianPokerRoundResult;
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
  const {
    contentContainerStyle,
    modalSheetStyle,
    bottomTabBarHeight,
  } = useResponsive();
  const { currentTheme } = useThemeStore();
  const { t, translateStatus, translateType } = useTranslation();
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
  const isOneXBetDark = is1xBetTheme && isDark && !isBlack;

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
    : '#F7413A';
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

  // Détection par type global (pour l'avatar d'un ticket Simple uniquement — un Combiné mixte affiche toujours l'icône Combiné)
  const isIndianPokerCoupon = isIndianPokerCouponOnly(currentCoupon);
  const isYahtzeeCoupon =
    !isIndianPokerCoupon &&
    (Array.isArray(currentCoupon?.events) && currentCoupon.events.length > 0
      ? currentCoupon.events.every((ev) => isYahtzeeEvent(ev))
      : isYahtzeeEvent(currentCoupon));

  // Détection Poker pour le coupon global
  const isPokerCoupon =
    !isIndianPokerCoupon &&
    !isYahtzeeCoupon &&
    (currentCoupon?.gameCategory === 'poker' ||
      (Array.isArray(currentCoupon?.events) &&
        currentCoupon.events.length > 0 &&
        currentCoupon.events.every(
          (e) =>
            !isYahtzeeEvent(e) &&
            !isIndianPokerEvent(e) &&
            (e.gameCategory === 'poker' ||
              String(e.sport || '').toUpperCase().includes('POKER') ||
              String(e.league || '').toUpperCase().includes('POKER'))
        )));

  // Détection FIFA pour le coupon global
  const isFifaCoupon =
    !isIndianPokerCoupon &&
    !isYahtzeeCoupon &&
    !isPokerCoupon &&
    (String(currentCoupon?.sport || '').toUpperCase().includes('FIFA') ||
      String(currentCoupon?.league || '').toUpperCase().includes('FIFA') ||
      String(currentCoupon?.league || '').toUpperCase().includes('FC 2') ||
      String(currentCoupon?.league || '').toUpperCase().includes('5X5 RUSH') ||
      Boolean(
        currentCoupon?.events?.some((e: any) => {
          if (isYahtzeeEvent(e) || isIndianPokerEvent(e)) return false;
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

  const isLive = Boolean(
    currentCoupon?.isLive ||
      (isAccepted &&
        (isIndianPokerCoupon ||
          isYahtzeeCoupon ||
          isPokerCoupon ||
          isFifaCoupon ||
          Boolean(
            currentCoupon?.events?.some(
              (ev) => isIndianPokerEvent(ev) || isYahtzeeEvent(ev)
            )
          )))
  );
  const statusLabel = translateStatus(isPaid ? 'Payé' : isLost ? 'Perdu' : 'Accepté', 'ticket');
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
  const typeLabel = translateType(isCombine ? 'Combiné' : 'Simple');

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

      // Détection STRICTEMENT individuelle par événement (permet les combinés mixtes Football + FIFA + Yahtzee + IndianPoker + Poker)
      const isSingleEventCoupon = rawEvents.length === 1;
      const isIndianPoker = !isBonus && (isIndianPokerEvent(ev) || (isSingleEventCoupon && isIndianPokerCoupon));
      const isYahtzee = !isBonus && !isIndianPoker && (isYahtzeeEvent(ev) || (isSingleEventCoupon && isYahtzeeCoupon));

      const isPoker =
        !isBonus &&
        !isIndianPoker &&
        !isYahtzee &&
        (ev.gameCategory === 'poker' ||
          (isSingleEventCoupon && currentCoupon?.gameCategory === 'poker') ||
          String(ev.sport || '').toUpperCase().includes('POKER') ||
          String(ev.league || '').toUpperCase().includes('POKER') ||
          ev.badge === 'POKE');

      const isFifa =
        !isBonus &&
        !isIndianPoker &&
        !isYahtzee &&
        !isPoker &&
        (Boolean((ev as any).isFifa) ||
          String(ev.sport || '').toUpperCase().includes('FIFA') ||
          String(ev.league || '').toUpperCase().includes('FIFA') ||
          String(ev.league || '').toUpperCase().includes('FC 24') ||
          String(ev.league || '').toUpperCase().includes('FC 25') ||
          String(ev.league || '').toUpperCase().includes('FC 26') ||
          String(ev.league || '').toUpperCase().includes('5X5 RUSH') ||
          String(ev.league || '').toUpperCase().includes('3X3') ||
          String(ev.league || '').toUpperCase().includes('4X4') ||
          homeName.toUpperCase().includes('FIFA') ||
          awayName.toUpperCase().includes('FIFA'));

      // Détecter un pari de type vainqueur / outright (ex: Espagne Vainqueur)
      const leagueStr = String(ev.league || '');
      const isOutright =
        !isBonus &&
        !isIndianPoker &&
        !isYahtzee &&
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

      // Génération ou récupération des données du tirage Poker / Yahtzee / IndianPoker
      let pokerDrawData: BetDetailEvent['pokerDraw'] = undefined;
      const roundCode =
        (ev as any).roundCode ||
        (isSingleEventCoupon ? currentCoupon?.drawNumber || (currentCoupon as any)?.roundCode : undefined) ||
        (isIndianPoker ? String(532 + idx) : isYahtzee ? String(483 + idx) : 'PB232803');

      let yahtzeeResultData: YahtzeeRoundResult | undefined = undefined;
      if (isYahtzee) {
        yahtzeeResultData =
          (ev as any).yahtzeeResult ||
          (evPaid || evLost
            ? generateYahtzeeDrawForPrediction(
                ev.prediction || '1X2. V1',
                evPaid,
                `${ev.id || roundCode}`
              )
            : undefined);
      }

      let indianPokerResultData: IndianPokerRoundResult | undefined = undefined;
      if (isIndianPoker) {
        indianPokerResultData =
          (ev as any).indianPokerResult ||
          (evPaid || evLost
            ? generateIndianPokerDrawForPrediction(
                ev.prediction || '1X2. V1',
                evPaid,
                `${ev.id || roundCode}`
              )
            : undefined);
      }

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
        !isPoker && !isYahtzee && !isIndianPoker && !isBonus && !isOutright && (evPaid || evLost)
          ? ensureTwoHalvesScoreFormat({
            event: ev,
            rawScoreFinal,
            rawScoreDetail,
            isWin: evPaid,
          })
          : undefined;

      const resolvedScoreFinal = settledScores
        ? settledScores.scoreFinal
        : isIndianPoker && indianPokerResultData
          ? `${indianPokerResultData.score1}:${indianPokerResultData.score2}`
          : isYahtzee && yahtzeeResultData
            ? `${yahtzeeResultData.score1}:${yahtzeeResultData.score2}`
            : rawScoreFinal;
      const resolvedScoreDetail = settledScores ? settledScores.scoreDetail : rawScoreDetail;

      return {
        id: ev.id || `ev-${idx}`,
        matchId: (ev as any).matchId || ev.id || `match-${idx}`,
        sport:
          ev.sport ||
          (isIndianPoker
            ? 'Cyber Poker'
            : isYahtzee
              ? 'Yahtzee'
              : isPoker
                ? 'TvBet. POKER'
                : isFifa
                  ? 'FIFA'
                  : 'Football'),
        league: isIndianPoker
          ? (ev.league || 'Cyber Poker. IndianPoker')
          : isYahtzee
            ? (ev.league || "Yahtzee. Poker d'as")
            : isPoker
              ? (ev.league || 'TvBet. POKER')
              : isFifa
                ? (ev.league ? (ev.league.startsWith('FIFA') ? ev.league : `FIFA. ${ev.league}`) : 'FIFA. 5x5 Rush. Superligue')
                : formatFootballHeader(ev.sport, ev.league),
        date: formattedDate,
        rawDate: ev.date || (ev as any).rawDate,
        startDate: ev.startDate || (ev as any).startDate,
        matchDate: ev.matchDate,
        matchTime: ev.matchTime,
        homeTeam: isIndianPoker
          ? (homeName || 'Joueur 1')
          : isYahtzee
            ? (homeName || 'Player 1')
            : homeName,
        awayTeam: isIndianPoker
          ? (awayName || 'Joueur 2')
          : isYahtzee
            ? (awayName || 'Player 2')
            : awayName,
        homeLogo,
        awayLogo,
        scoreFinal: resolvedScoreFinal,
        scoreDetail: resolvedScoreDetail,
        market: isIndianPoker
          ? normalizeIndianPokerPredictionLabel(ev.prediction)
          : isYahtzee
            ? normalizeYahtzeePredictionLabel(ev.prediction)
            : isBonus || isPoker
              ? (ev.prediction || (isPoker ? 'Combinaison gagnante. Une Paire' : 'Bonus, Bonus pari combiné'))
              : normalizeBetSelectionLabel(ev.prediction, homeName, awayName),
        odd: formatCleanOdds(ev.odd || (isIndianPoker ? 1.92 : isYahtzee ? 1.93 : 1.41)),
        status: evStatus,
        isOutright,
        outrightTitle,
        isPoker,
        isYahtzee,
        isIndianPoker,
        isFifa,
        isBonus,
        isLive: Boolean((ev as any).isLive || isIndianPoker || isYahtzee || isFifa || currentCoupon?.isLive),
        durationSeconds: (ev as any).durationSeconds ?? (ev as any).duration ?? (ev as any).matchDuration,
        elapsedSeconds: (ev as any).elapsedSeconds,
        hasCustomElapsed: Boolean((ev as any).hasCustomElapsed),
        liveStartedAt: (ev as any).liveStartedAt,
        badge: ev.badge || (ev as any).badge,
        roundCode,
        yahtzeeResult: yahtzeeResultData,
        indianPokerResult: indianPokerResultData,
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

  // Insets et positionnement dynamique unifié au-dessus de la PersistentBottomBar (tous modèles d'iPhone)
  const bottomBarHeight = bottomTabBarHeight;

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
      t('ticket.cashoutConfirmTitle'),
      t('ticket.cashoutConfirmMessage', { amount: `${sellPriceFormatted} ₣` }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('ticket.sellAction'),
          style: 'default',
          onPress: () => {
            executeCashout(currentCoupon.id);
            Alert.alert(
              t('ticket.soldTitle'),
              t('ticket.soldMessage', { amount: `${sellPriceFormatted} ₣` })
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
    if (ev.isIndianPoker) {
      const isEvSettled =
        ev.status === 'Gain' ||
        ev.status === 'Perte' ||
        ev.status === 'Payé' ||
        ev.status === 'Perdu';
      navigation?.navigate?.('IndianPokerLiveMatch', {
        event: {
          id: ev.id,
          sport: 'Cyber Poker',
          league: ev.league || 'Cyber Poker. IndianPoker',
          homeTeam: { name: ev.homeTeam || 'Joueur 1' },
          awayTeam: { name: ev.awayTeam || 'Joueur 2' },
          prediction: ev.market,
          odd: Number(ev.odd) || 1.92,
          roundCode: ev.roundCode || '532',
          date: ev.date,
          startDate: ev.startDate,
          status:
            ev.status === 'Gain' || ev.status === 'Payé'
              ? 'Payé'
              : ev.status === 'Perte' || ev.status === 'Perdu'
                ? 'Perdu'
                : 'Accepté',
          gameCategory: 'indianpoker',
          isIndianPoker: true,
          indianPokerResult: ev.indianPokerResult,
        },
        isFinished: isEvSettled,
        isPreMatch: !isEvSettled,
      });
      return;
    }

    if (ev.isYahtzee) {
      const isEvSettled =
        ev.status === 'Gain' ||
        ev.status === 'Perte' ||
        ev.status === 'Payé' ||
        ev.status === 'Perdu';
      navigation?.navigate?.('YahtzeeLiveMatch', {
        event: {
          id: ev.id,
          sport: 'Yahtzee',
          league: ev.league || "Yahtzee. Poker d'as",
          homeTeam: { name: ev.homeTeam || 'Player 1' },
          awayTeam: { name: ev.awayTeam || 'Player 2' },
          prediction: ev.market,
          odd: Number(ev.odd) || 1.93,
          roundCode: ev.roundCode || '483',
          date: ev.date,
          startDate: ev.startDate,
          status:
            ev.status === 'Gain' || ev.status === 'Payé'
              ? 'Payé'
              : ev.status === 'Perte' || ev.status === 'Perdu'
                ? 'Perdu'
                : 'Accepté',
          gameCategory: 'yahtzee',
          isYahtzee: true,
          yahtzeeResult: ev.yahtzeeResult,
        },
        isFinished: isEvSettled,
        isPreMatch: !isEvSettled,
      });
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
  const headerBg = isDark && isMelbet && !isBlack ? '#373F42' : is1xBetTheme && !isDark ? '#FFFFFF' : rawHeaderBg;
  const screenBg = isDark && isMelbet && !isBlack ? '#283033' : rawScreenBg;
  const cardSurfaceBg = isDark
    ? isMelbet && !isBlack
      ? '#373F42'
      : currentTheme.cardBackground
    : currentTheme.cardBackground;
  const summarySurfaceBg = isOneXBetDark ? headerBg : cardSurfaceBg;
  const footerSurfaceBg = isOneXBetDark
    ? (currentTheme.bottomBar?.barBg || '#1D2A3A')
    : (cardSurfaceBg || (isDark ? '#373F42' : '#FFFFFF'));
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
  useSyncModalTopSafeArea(
    Boolean(isMoreModalVisible),
    headerBg,
    isDark ? 0.56 : 0.44
  );
  const headerBarHeight = 44;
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
      {/* 1. HEADER SUPÉRIEUR STRICTEMENT FIXE (Couverture Edge-to-Edge)     */}
      {/* ================================================================== */}
      <View
        style={[
          styles.header,
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 60,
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
            <Svg width={23} height={23} viewBox="0 0 24 24" fill="none">
              <Path
                d="M15 19L8 12L15 5"
                stroke={headerNavColor}
                strokeWidth={2.15}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
        </TouchableOpacity>

        <View
          style={[
            styles.headerTitleWrap,
            {
              top: topInset,
              height: headerBarHeight,
              paddingHorizontal: 46,
            },
          ]}
          pointerEvents="none"
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.84}
            maxFontSizeMultiplier={1.12}
            style={[
              styles.headerTitle,
              {
                color: isOneXBetDark
                  ? '#8CA4BD'
                  : isDark
                    ? labelGrayColor
                    : is1xBetTheme
                      ? labelGrayColor
                      : valueWhiteColor,
              },
            ]}
          >
            {t('ticket.title')}
          </Text>
        </View>

      <View style={styles.headerActions}>
        {isAccepted && (
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() =>
              Alert.alert(t('history.notificationsTitle'), t('history.notificationsEnabled'))
            }
          >
            <OfficialBellIcon
              size={21}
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
            size={21}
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
      <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.odds')}:`}</Text>
      <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
        {formatCleanOdds(currentCoupon?.totalOdds || 1.921)}
      </Text>
    </View>

    <View style={styles.financialRow}>
      <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.stake')}:`}</Text>
      <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>{stakeFormatted}</Text>
    </View>

    {isAccepted && (
      <View style={styles.financialRow}>
        <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.potentialWinnings')}:`}</Text>
        <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>{potentialPayoutFormatted}</Text>
      </View>
    )}

    {isPaid && (
      <View style={styles.financialRow}>
        <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.winnings')}:`}</Text>
        <Text style={[styles.financialValueBold, { color: payeColor }]}>
          {actualPayoutFormatted}
        </Text>
      </View>
    )}

    {isLost && (
      <View style={styles.financialRow}>
        <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.status')}:`}</Text>
        <Text style={[styles.financialValueBold, { color: perduColor }]}>
          {t('status.lost')}
        </Text>
      </View>
    )}
  </Animated.View>

  {/* ================================================================== */ }
  {/* 2. CONTENU DÉFILANT (COLLÉ AU HEADER FIXE, ZÉRO BANDE GRISE)       */ }
  {/* ================================================================== */ }
  <Animated.ScrollView
    style={[
      styles.scrollView,
      {
        marginTop: headerBarHeight + topInset,
        backgroundColor: screenBg,
        ...(Platform.OS === 'web'
          ? ({ overscrollBehavior: 'none', overscrollBehaviorY: 'none' } as any)
          : {}),
      },
    ]}
    contentContainerStyle={[
      styles.scrollContent,
      contentContainerStyle,
      {
        flexGrow: 1,
        paddingTop: 0,
        paddingBottom: 0,
      },
    ]}
    contentInsetAdjustmentBehavior="never"
    automaticallyAdjustContentInsets={false}
    automaticallyAdjustsScrollIndicatorInsets={false}
    bounces={false}
    alwaysBounceVertical={false}
    overScrollMode="never"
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
    {/* Bouclier anti-rebond supérieur (empêche toute bande grise en cas d'overscroll WebKit iOS) */}
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -280,
        left: 0,
        right: 0,
        height: 280,
        backgroundColor: summarySurfaceBg,
      }}
    />

    {/* ================================================================ */}
    {/* BLOC RÉSUMÉ SUPÉRIEUR                                            */}
    {/* ================================================================ */}
    <View
      style={[
        styles.summaryCard,
        { backgroundColor: summarySurfaceBg, overflow: 'hidden' },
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
            {isCombine ? (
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
            ) : isIndianPokerCoupon ? (
              <IndianPokerChipIcon
                size={24}
                color={summaryIconColor}
                cutoutColor={summaryAvatarBg}
              />
            ) : isYahtzeeCoupon ? (
              <YahtzeeDiceIcon
                size={24}
                color={summaryIconColor}
                cutoutColor={summaryAvatarBg}
              />
            ) : isPokerCoupon ? (
              <OneXBetPokerCardsIcon
                size={22}
                color={summaryIconColor}
                cutoutColor={summaryAvatarBg}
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
                size={22}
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
                borderColor: summarySurfaceBg,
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
              {
                color: isOneXBetDark
                  ? '#9BB0C6'
                  : isDark
                    ? valueWhiteColor
                    : '#2C435B',
              },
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
          const evQuickGame = Boolean(e.isYahtzee || e.isIndianPoker);
          const evPoker = Boolean(
            e.isPoker ||
            (!evQuickGame &&
              (String(e.sport || '').toUpperCase().includes('POKER') ||
                String(e.sport || '').toUpperCase().includes('TVBET')))
          );
          return !evSettled && !prog.isFinished && (evFifa || evQuickGame || evPoker || prog.isLive);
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
              <View style={{ marginRight: 7 }}>
                <OfficialLayersIcon
                  size={15.5}
                  color={isDark ? labelGrayColor : '#5E7A93'}
                />
              </View>
              <Text style={[styles.eventsCountText, { color: valueWhiteColor }]}>
                {t('ticket.eventsLabel', { count: totalEventsCount })}
              </Text>
            </View>
            <Text style={[styles.eventsFinishedText, { color: valueWhiteColor }]}>
              {t('ticket.finishedOf', { done: completedEventsCount, total: matchEventsTotal })}
            </Text>
          </View>
        )}

        {/* Lignes Financières */}
        <View style={styles.financialRow}>
          <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.odds')}:`}</Text>
          <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
            {formatCleanOdds(currentCoupon?.totalOdds || 1.921)}
          </Text>
        </View>

        <View style={styles.financialRow}>
          <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.stake')}:`}</Text>
          <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
            {stakeFormatted}
          </Text>
        </View>

        {/* Ligne Gains potentiels (si Accepté) ou Gains (si Payé) */}
        {isAccepted && (
          <View style={styles.financialRow}>
            <Text style={[styles.financialLabel, { color: labelGrayColor }]}>
              {`${t('common.potentialWinnings')}:`}
            </Text>
            <Text style={[styles.financialValueBold, { color: valueWhiteColor }]}>
              {potentialPayoutFormatted}
            </Text>
          </View>
        )}

        {isPaid && (
          <View style={styles.financialRow}>
            <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.winnings')}:`}</Text>
              <Text style={[styles.financialValueBold, { color: payeColor }]}>
                {actualPayoutFormatted}
              </Text>
          </View>
        )}

        {/* Ligne Statut */}
        <View style={styles.financialRow}>
          <Text style={[styles.financialLabel, { color: labelGrayColor }]}>{`${t('common.status')}:`}</Text>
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
    {/* CARTES DES ÉVÉNEMENTS / SÉLECTIONS (BORDURE SUPÉRIEURE ARRONDIE) */}
    {/* ================================================================ */}
    <View style={[styles.eventsTrayOuter, { backgroundColor: summarySurfaceBg }]}>
      <View
        style={[
          styles.eventsTrayInner,
          {
            backgroundColor: screenBg,
            paddingBottom:
              bottomBarHeight + (showDuplicateFooter ? (showSellButton ? 160 : 108) : 28),
          },
        ]}
      >
        {displayEvents.map((ev, index) => {
      // Chaque événement possède son statut propre (Accepté / Perdu / Gain) indépendamment des autres
      const isEventGain = ev.status === 'Gain' || ev.status === 'gagne';
      const isEventPerte = ev.status === 'Perte' || ev.status === 'perdu';
      const isEventSettled = isEventGain || isEventPerte;
      const eventStatusLabel = translateStatus(
        isEventGain ? 'Gain' : isEventPerte ? 'Perte' : 'Accepté',
        'event'
      );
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

      const isStandardMatch = !ev.isPoker && !ev.isYahtzee && !ev.isIndianPoker && !ev.isBonus && !ev.isOutright;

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

      // Ne JAMAIS afficher le badge rouge "• En direct" lorsque le match ou le coupon est déjà terminé / réglé (Gain / Perte / Payé)
      const showEventLiveBadge =
        !isEventFinished &&
        !isPaid &&
        !isLost &&
        (isFifaEvent || ev.isIndianPoker || ev.isYahtzee || ev.isPoker || isEventLive);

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
                {ev.isIndianPoker ? (
                  <IndianPokerChipIcon
                    size={22}
                    color={isDark ? labelGrayColor : '#6A839C'}
                    cutoutColor={cardSurfaceBg}
                  />
                ) : ev.isYahtzee ? (
                  <YahtzeeDiceIcon
                    size={22}
                    color={isDark ? labelGrayColor : '#6A839C'}
                    cutoutColor={cardSurfaceBg}
                  />
                ) : ev.isPoker ? (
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
                  {ev.isIndianPoker
                    ? (ev.league || 'Cyber Poker. IndianPoker')
                    : ev.isYahtzee
                      ? (ev.league || "Yahtzee. Poker d'as")
                      : ev.isPoker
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
            ) : ev.isIndianPoker ? (
              <View style={styles.eventMatchBlock}>
                <View
                  style={[
                    styles.eventFaceoffContainer,
                    !(isEventSettled && ev.indianPokerResult) && {
                      marginBottom: 15,
                    },
                  ]}
                >
                  <View style={styles.teamLeftContainer}>
                    <View style={styles.teamLeftTextWrap}>
                      <Text
                        style={[styles.teamNameLeft, { color: valueWhiteColor }]}
                        numberOfLines={1}
                      >
                        {ev.homeTeam || 'Joueur 1'}
                      </Text>
                    </View>
                    <YahtzeePlayerAvatar size={36} variant="detail" isDark={isDark} />
                  </View>

                  {isEventSettled || isPaid ? (
                    <Text style={[styles.mainScoreText, { color: valueWhiteColor }]}>
                      {ev.indianPokerResult
                        ? `${ev.indianPokerResult.score1}:${ev.indianPokerResult.score2}`
                        : ev.scoreFinal || '1:0'}
                    </Text>
                  ) : (
                    <Text style={[styles.vsText, { color: valueWhiteColor }]}>
                      VS
                    </Text>
                  )}

                  <View style={styles.teamRightContainer}>
                    <YahtzeePlayerAvatar size={36} variant="detail" isDark={isDark} />
                    <View style={styles.teamRightTextWrap}>
                      <Text
                        style={[styles.teamNameRight, { color: valueWhiteColor }]}
                        numberOfLines={1}
                      >
                        {ev.awayTeam || 'Joueur 2'}
                      </Text>
                    </View>
                  </View>
                </View>

                {isEventSettled && Boolean(ev.indianPokerResult) && (
                  <View style={styles.yahtzeeResultSummaryBox}>
                    <Text style={[styles.yahtzeeResultLine, { color: labelGrayColor }]}>
                      {ev.indianPokerResult?.winnerLine}
                    </Text>
                    <Text style={[styles.yahtzeeResultLine, { color: labelGrayColor }]}>
                      {ev.indianPokerResult?.winningComboLine}
                    </Text>
                  </View>
                )}
              </View>
            ) : ev.isYahtzee ? (
              <View style={styles.eventMatchBlock}>
                <View
                  style={[
                    styles.eventFaceoffContainer,
                    !(isEventSettled && ev.yahtzeeResult) && {
                      marginBottom: 15,
                    },
                  ]}
                >
                  <View style={styles.teamLeftContainer}>
                    <View style={styles.teamLeftTextWrap}>
                      <Text
                        style={[styles.teamNameLeft, { color: valueWhiteColor }]}
                        numberOfLines={1}
                      >
                        {ev.homeTeam || 'Player 1'}
                      </Text>
                    </View>
                    <YahtzeePlayerAvatar size={36} variant="detail" isDark={isDark} />
                  </View>

                  {isEventSettled || isPaid ? (
                    <Text style={[styles.mainScoreText, { color: valueWhiteColor }]}>
                      {ev.yahtzeeResult
                        ? `${ev.yahtzeeResult.score1}:${ev.yahtzeeResult.score2}`
                        : ev.scoreFinal || '1:0'}
                    </Text>
                  ) : (
                    <Text style={[styles.vsText, { color: valueWhiteColor }]}>
                      VS
                    </Text>
                  )}

                  <View style={styles.teamRightContainer}>
                    <YahtzeePlayerAvatar size={36} variant="detail" isDark={isDark} />
                    <View style={styles.teamRightTextWrap}>
                      <Text
                        style={[styles.teamNameRight, { color: valueWhiteColor }]}
                        numberOfLines={1}
                      >
                        {ev.awayTeam || 'Player 2'}
                      </Text>
                    </View>
                  </View>
                </View>

                {isEventSettled && Boolean(ev.yahtzeeResult) && (
                  <View style={styles.yahtzeeResultSummaryBox}>
                    <Text style={[styles.yahtzeeResultLine, { color: labelGrayColor }]}>
                      {ev.yahtzeeResult?.winnerLine}
                    </Text>
                    <Text style={[styles.yahtzeeResultLine, { color: labelGrayColor }]}>
                      {ev.yahtzeeResult?.winningComboLine}
                    </Text>
                    <Text style={[styles.yahtzeeResultLine, { color: labelGrayColor }]}>
                      {ev.yahtzeeResult?.diceLine}
                    </Text>
                  </View>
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

          {/* Pied de la carte : Marché & Cote (cliquable pour modifier le pronostic même terminé) + EN DIRECT + Statut */}
          <View style={styles.eventFooterBox}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                setSelectedEventIdForEdit(ev.id || null);
                setIsScoreModalVisible(true);
              }}
              style={styles.eventMarketRow}
            >
              <Text
                style={[styles.eventMarketName, { color: valueWhiteColor }]}
                numberOfLines={2}
              >
                {ev.market}
              </Text>
              <Text style={[styles.eventOddText, { color: valueWhiteColor }]}>
                {ev.odd}
              </Text>
            </TouchableOpacity>

            {showElapsedRow && !ev.isPoker && !ev.isYahtzee && !ev.isIndianPoker && (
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

          {/* Informations supplémentaires pour Poker, Yahtzee & IndianPoker */}
          {(ev.isPoker || ev.isYahtzee || ev.isIndianPoker) && Boolean(ev.roundCode) && (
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
                    {
                      color:
                        ev.isYahtzee || ev.isIndianPoker
                          ? (isDark ? '#589BD8' : '#3E75C4')
                          : labelGrayColor,
                    },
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
      </View>
    </View>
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
            backgroundColor: footerSurfaceBg,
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
                {t('ticket.sellFor', { amount: `${sellPriceFormatted} ₣` })}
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
              {t('ticket.duplicateCoupon')}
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
              {t('ticket.betNumber', { id: ticketNumber })}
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
                  {t('ticket.editSingleTitle', {
                    done: completedEventsCount,
                    total: matchEventsTotal,
                  })}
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
                {t('ticket.editAllEvents')}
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
                  {t('ticket.resetAllAccepted', { total: matchEventsTotal })}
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
                {t('ticket.duplicateShort')}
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
                {t('ticket.copyNumber')}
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
                {t('common.close')}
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
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    position: 'relative',
  },
  headerBtn: {
    width: 30,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  headerTitleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  headerTitle: {
    fontSize: 16,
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
    gap: 18,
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
    paddingTop: 4,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    marginBottom: 0,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 14,
    paddingBottom: 11,
  },
  avatarWrap: {
    position: 'relative',
    width: 46,
    height: 46,
    marginRight: 10,
    marginTop: 1,
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarIcon: {
    width: 22,
    height: 22,
  },
  avatarIconPoker: {
    width: 22,
    height: 22,
  },
  avatarIconFifa: {
    width: 24,
    height: 16,
  },
  avatarIconCombine: {
    width: 21,
    height: 21,
  },
  statusMiniDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 17,
    height: 17,
    borderRadius: 8.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryMetaCol: {
    flex: 1,
    justifyContent: 'flex-start',
    paddingRight: 8,
  },
  summaryDateText: {
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '400',
    marginBottom: 1.5,
  },
  summaryTypeText: {
    fontSize: 18,
    lineHeight: 21,
    fontWeight: '600',
    marginBottom: 2.5,
  },
  summaryNumberText: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '500',
  },

  // Badge Ligue / Principaux événements (forme & couleur exactes alignées sur les captures 1xBet)
  leagueBadge: {
    backgroundColor: '#566BF6',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  cardCornerLeagueBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    backgroundColor: '#566BF6',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    zIndex: 5,
  },
  leagueBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },

  // 3. Bloc Financier (rythme vertical compact ~24px d'axe à axe)
  thinDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 0,
    marginTop: 0,
    marginBottom: 0,
  },
  financialBlockContainer: {
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 12,
    gap: 6,
  },
  financialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 0,
  },
  financialLabel: {
    fontSize: 14.5,
    lineHeight: 19,
    fontWeight: '400',
  },
  financialValueBold: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '500',
  },
  financialValueStatus: {
    fontSize: 15,
    lineHeight: 19,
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
    lineHeight: 19,
    fontWeight: '500',
  },
  eventsFinishedText: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '500',
  },

  // 4. Conteneur arrondi supérieur des cartes d'événements + Carte d'Événement
  eventsTrayOuter: {
    flexGrow: 1,
    width: '100%',
  },
  eventsTrayInner: {
    flexGrow: 1,
    width: '100%',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingTop: 8,
  },
  eventCard: {
    backgroundColor: '#FFFF?FF',
    borderRadius: 14,
    marginHorizontal: 8,
    marginTop: 0,
    marginBottom: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  eventCardTopPad: {
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  cardCornerLiveBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    backgroundColor: '#F7413A',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    marginRight: 9,
    marginTop: 1,
  },
  eventSportIcon: {
    width: 24,
    height: 16,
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
    fontSize: 12.5,
    fontWeight: '400',
    color: '#5C748B',
    lineHeight: 15.5,
  },
  eventDateText: {
    fontSize: 12.5,
    fontWeight: '400',
    color: '#5C748B',
    marginTop: 1.5,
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
    marginTop: 11,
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
    fontSize: 13.5,
    fontWeight: '500',
    color: '#082C4C',
    textAlign: 'right',
    lineHeight: 16.5,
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
    fontSize: 13.5,
    fontWeight: '500',
    color: '#082C4C',
    textAlign: 'left',
    lineHeight: 16.5,
  },
  vsText: {
    fontSize: 17.5,
    fontWeight: '500',
    color: '#082C4C',
    marginHorizontal: 10,
  },
  mainScoreText: {
    fontSize: 17.5,
    fontWeight: '500',
    color: '#082C4C',
    marginHorizontal: 10,
  },
  detailScoreBelowText: {
    fontSize: 12,
    color: '#5C748B',
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 9,
  },
  yahtzeeResultSummaryBox: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 10,
    gap: 2,
  },
  yahtzeeResultLine: {
    fontSize: 12.5,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 17.5,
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
    paddingTop: 8,
    paddingBottom: 9,
  },
  eventMarketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  eventMarketName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#082C4C',
    flex: 1,
    marginRight: 10,
  },
  eventOddText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#082C4C',
  },
  eventLiveTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  eventLiveLabel: {
    fontSize: 13,
    fontWeight: '400',
    color: '#5C748B',
  },
  eventLiveTimeValue: {
    fontSize: 13,
    fontWeight: '500',
    color: '#082C4C',
  },
  eventStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventStatusLabel: {
    fontSize: 13,
    fontWeight: '400',
    color: '#5C748B',
  },
  eventStatusValue: {
    fontSize: 13.5,
    fontWeight: '500',
    color: '#4A83C4',
  },

  // Badge • En direct (Résumé & Carte — exactement conforme à yahtzee1.jpg & IndianPoker)
  liveRedBadge: {
    backgroundColor: '#F7413A',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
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
    marginRight: 4.5,
  },
  liveRedBadgeText: {
    fontSize: 11,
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

  // 6. Barre d'Action Inférieure ("Dupliquer le coupon de pari" — dégagée au-dessus du badge circulaire Coupon)
  fixedFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 26,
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
