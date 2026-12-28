import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { MatchEvent } from '../../types/bet';
import { formatBetDate } from '../../utils/dateFormatter';
import { formatCleanOdds } from '../../utils/oddsFormatter';
import { useThemeStore } from '../../store/themeStore';
import { useResponsive } from '../../utils/responsive';
import { useTranslation } from '../../store/languageStore';
import { TeamLogo } from '../common/TeamLogo';
import { SoccerBallCouponIcon } from '../common/CouponIcons';
import { YahtzeeDiceIcon, YahtzeePlayerAvatar } from '../yahtzee/YahtzeeIcons';
import { IndianPokerChipIcon } from '../indianpoker/IndianPokerIcons';
import {
  isYahtzeeEvent,
  formatYahtzeeCouponMarketLabel,
} from '../../utils/yahtzeeEngine';
import {
  isIndianPokerEvent,
  formatIndianPokerCouponMarketLabel,
} from '../../utils/indianPokerEngine';
import {
  isOneXBetTheme,
  getOneXBetCouponPalette,
  ONEXBET_FONT_FAMILY,
  ONEXBET_NUM_STYLES,
  triggerLightHaptic,
} from './oneXBetCouponTheme';

export type OddTrendDirection = 'up' | 'down' | 'stable';

interface EventCardProps {
  event: MatchEvent;
  onRemove: (eventId: string) => void;
  theme?: any;
  liveOdd?: number;
  oddTrend?: OddTrendDirection;
}

const isFifaMatchEvent = (sport?: string, league?: string): boolean => {
  const s = String(sport || '').toLowerCase();
  const l = String(league || '').toLowerCase();
  return (
    s.includes('fifa') ||
    s.includes('fc 2') ||
    l.includes('fifa') ||
    l.includes('fc 2') ||
    l.includes('rush') ||
    l.includes('volta')
  );
};

const computeInitialFifaRemainingSeconds = (event: MatchEvent, isYahtzee = false): number => {
  const now = Date.now();
  const candidates = [event.startDate, event.date];
  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const directTs = Date.parse(raw);
    if (!Number.isNaN(directTs)) {
      const diffSec = Math.floor((directTs - now) / 1000);
      if (diffSec >= 10 && diffSec <= 3599) return diffSec;
    }
    const dmMatch = raw.match(/(\d{2})\.(\d{2})\.(\d{4})\s*\((\d{2}):(\d{2})\)/);
    if (dmMatch) {
      const [, dd, mm, yyyy, hh, min] = dmMatch;
      const parsedTs = new Date(
        Number(yyyy),
        Number(mm) - 1,
        Number(dd),
        Number(hh),
        Number(min),
        0
      ).getTime();
      const diffSec = Math.floor((parsedTs - now) / 1000);
      if (diffSec >= 10 && diffSec <= 3599) return diffSec;
    }
  }
  const seedKey = `${event.id || ''}-${event.roundCode || ''}-${typeof event.homeTeam === 'string' ? event.homeTeam : event.homeTeam?.name || ''}`;
  let hash = 0;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) | 0;
  }
  if (isYahtzee) {
    // Compte à rebours pré-match Yahtzee (entre 00:35 et 02:45, ex: 00:41 / 01:41)
    return 35 + (Math.abs(hash) % 130);
  }
  // Compte à rebours pré-match FIFA réaliste (entre 04:15 et 23:50)
  return 255 + (Math.abs(hash) % 1175);
};

const formatCountdownMMSS = (totalSec: number): string => {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const formatFifaPreMatchHeader = (mmss: string, locale: string): string => {
  switch (locale) {
    case 'en':
      return `Live, Bets before the start of the game, ${mmss} left`;
    case 'es':
      return `En vivo, Apuestas antes del inicio, ${mmss} restantes`;
    case 'pt':
      return `Ao vivo, Apostas antes do início, ${mmss} restantes`;
    case 'de':
      return `Live, Wetten vor Spielbeginn, ${mmss} verbleibend`;
    case 'ru':
      return `Live, Ставки до начала игры, осталось ${mmss}`;
    default:
      return `En direct, Paris avant le début du jeu, ${mmss} restantes`;
  }
};

const renderOneXSportIcon = (
  event: MatchEvent,
  color = '#527799',
  cutoutColor = '#FFFFFF'
) => {
  if (isIndianPokerEvent(event)) {
    return <IndianPokerChipIcon size={17} color={color} cutoutColor={cutoutColor} />;
  }
  if (isYahtzeeEvent(event)) {
    return <YahtzeeDiceIcon size={17} color={color} cutoutColor={cutoutColor} />;
  }
  if (isFifaMatchEvent(event.sport, event.league)) {
    return (
      <Text
        style={[oneXStyles.fifaWordmark, { color }]}
        allowFontScaling={false}
      >
        FIFA
      </Text>
    );
  }
  const s = String(event.sport || 'football').toLowerCase();
  if (s.includes('basket') || s.includes('nba')) {
    return <Ionicons name="basketball-outline" size={16} color={color} />;
  }
  if (s.includes('tennis')) {
    return <Ionicons name="tennisball-outline" size={16} color={color} />;
  }
  if (s.includes('poker') || s.includes('cyber') || s.includes('esport')) {
    return <Ionicons name="game-controller-outline" size={16} color={color} />;
  }
  return <SoccerBallCouponIcon size={16} color={color} />;
};

const EventCardInner: React.FC<EventCardProps> = ({
  event,
  onRemove,
  theme,
  liveOdd,
  oddTrend = 'stable',
}) => {
  const { currentTheme: storeTheme, currentBrand } = useThemeStore();
  const { t, locale } = useTranslation();
  const { isNarrowPhone, isCompactPhone, isProMaxPhone, horizontalPadding } = useResponsive();
  const activeTheme = theme || storeTheme;
  const isOneXBet = isOneXBetTheme(activeTheme, currentBrand);

  const isIndianPoker = useMemo(() => isIndianPokerEvent(event), [event]);
  const isYahtzee = useMemo(() => !isIndianPoker && isYahtzeeEvent(event), [isIndianPoker, event]);
  const isQuickRoundGame = isYahtzee || isIndianPoker;

  const isFifaEvent = useMemo(
    () => !isQuickRoundGame && isFifaMatchEvent(event.sport, event.league),
    [isQuickRoundGame, event.sport, event.league]
  );

  const hasLivePreMatchCountdown = isFifaEvent || isQuickRoundGame;

  const [fifaRemainingSec, setFifaRemainingSec] = useState<number>(() =>
    hasLivePreMatchCountdown ? computeInitialFifaRemainingSeconds(event, isQuickRoundGame) : 0
  );

  useEffect(() => {
    if (!hasLivePreMatchCountdown) return;
    setFifaRemainingSec(computeInitialFifaRemainingSeconds(event, isQuickRoundGame));
    const timer = setInterval(() => {
      setFifaRemainingSec((prev) => (prev > 1 ? prev - 1 : isQuickRoundGame ? 60 : 1185));
    }, 1000);
    return () => clearInterval(timer);
  }, [hasLivePreMatchCountdown, isQuickRoundGame, event.id, event.startDate, event.date]);

  const fifaCountdownLabel = useMemo(() => {
    if (!hasLivePreMatchCountdown) return '';
    return formatFifaPreMatchHeader(formatCountdownMMSS(fifaRemainingSec), locale);
  }, [hasLivePreMatchCountdown, fifaRemainingSec, locale]);

  const [isRemoving, setIsRemoving] = useState(false);
  const exitAnim = useRef(new Animated.Value(0)).current;

  // 1. Horodatage au format numérique exact JJ.MM.AAAA (HH:mm)
  const formattedDotDate = useMemo(() => {
    const rawSource =
      event.date ||
      (event.matchDate && event.matchTime
        ? `${event.matchDate} (${event.matchTime})`
        : event.matchDate) ||
      event.startDate ||
      '16.12.2026 (20:30)';
    return formatBetDate(rawSource);
  }, [event.matchDate, event.matchTime, event.date, event.startDate]);

  // 2. Formatage marché court (pour thèmes non-1xBet) & complet (pour 1xBet)
  const shortMarketDisplay = useMemo(() => {
    const raw = (event.prediction || 'Temps réglementaire, 1X2: V1').trim();
    const cleanedShort = raw
      .replace(/^temps\s+r[ée]glementaire\s*[.,:-]?\s*/i, '')
      .replace(/^([^:.]+)\.\s*/, '$1: ')
      .trim();
    return cleanedShort.includes(':')
      ? cleanedShort
      : `1X2: ${cleanedShort || 'V1'}`;
  }, [event.prediction]);

  const fullOneXBetMarketDisplay = useMemo(() => {
    if (isIndianPoker) {
      return formatIndianPokerCouponMarketLabel(event.prediction, t('coupon.regularTime'));
    }
    if (isYahtzee) {
      return formatYahtzeeCouponMarketLabel(event.prediction, t('coupon.regularTime'));
    }
    const raw = (event.prediction || `${t('coupon.regularTime')}, 1X2: V1`).trim();
    if (/^temps\s+r[ée]glementaire/i.test(raw)) {
      return raw.replace(
        /^temps\s+r[ée]glementaire\s*[.,:-]?\s*/i,
        `${t('coupon.regularTime')}, `
      );
    }
    const sportLower = String(event.sport || '').toLowerCase();
    if (sportLower.includes('poker') || sportLower.includes('mortal')) {
      return raw;
    }
    return `${t('coupon.regularTime')}, ${shortMarketDisplay}`;
  }, [isIndianPoker, isYahtzee, event.prediction, event.sport, shortMarketDisplay, t]);

  // 3. Cote affichée
  const effectiveOdd = liveOdd !== undefined ? liveOdd : (event.odd || 1.95);
  const oddDisplay = useMemo(() => formatCleanOdds(effectiveOdd), [effectiveOdd]);

  // 4. Noms et logos des équipes
  const homeName =
    typeof event.homeTeam === 'string'
      ? event.homeTeam
      : event.homeTeam?.name || 'Équipe 1';
  const awayName =
    typeof event.awayTeam === 'string'
      ? event.awayTeam
      : event.awayTeam?.name || 'Équipe 2';
  const homeLogo =
    typeof event.homeTeam === 'object' ? event.homeTeam?.logo : undefined;
  const awayLogo =
    typeof event.awayTeam === 'object' ? event.awayTeam?.logo : undefined;

  // =========================================================================
  // DESIGN 1xBET EXCLUSIF (Match Card fidèle à Capture 2 & Vidéo)
  // =========================================================================
  if (isOneXBet) {
    const palette = getOneXBetCouponPalette(activeTheme);
    const oddColor =
      oddTrend === 'up'
        ? palette.accentGreen
        : oddTrend === 'down'
          ? palette.accentRed
          : palette.textPrimary;

    const handleAnimatedRemove = () => {
      if (isRemoving) return;
      setIsRemoving(true);
      triggerLightHaptic();
      Animated.timing(exitAnim, {
        toValue: 1,
        duration: 170,
        useNativeDriver: true,
      }).start(() => {
        onRemove(event.id);
      });
    };

    const translateX = exitAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 32],
    });
    const opacity = exitAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0],
    });
    const scale = exitAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0.96],
    });

    const logoSize = isNarrowPhone ? 28 : isCompactPhone ? 30 : isProMaxPhone ? 34 : 32;
    const vsFontSize = isNarrowPhone ? 15 : isCompactPhone ? 16.5 : isProMaxPhone ? 18 : 17.5;
    const vsMarginH = isNarrowPhone ? 8 : isCompactPhone ? 10 : isProMaxPhone ? 14 : 12;
    const teamFontSize = isNarrowPhone ? 12.5 : isCompactPhone ? 13 : isProMaxPhone ? 14 : 13.5;
    const logoGap = isNarrowPhone ? 7 : isCompactPhone ? 8 : 9;
    const cardPadH = isNarrowPhone ? 11 : isProMaxPhone ? 14 : 13;

    return (
      <Animated.View
        style={[
          oneXStyles.cardContainer,
          {
            backgroundColor: palette.cardBg,
            shadowColor: palette.cardShadow,
            marginHorizontal: horizontalPadding,
            paddingHorizontal: cardPadH,
            opacity,
            transform: [{ translateX }, { scale }],
          },
        ]}
      >
        {/* Ligne 1 : Icône sport / logo FIFA + Date ou compte à rebours FIFA à gauche | Croix × bleue à droite */}
        <View style={oneXStyles.topMetaRow}>
          <View style={oneXStyles.dateGroup}>
            {renderOneXSportIcon(event, palette.headerIcon, palette.cardBg)}
            <Text
              style={[oneXStyles.dateText, { color: palette.textSecondary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {hasLivePreMatchCountdown ? fifaCountdownLabel : formattedDotDate}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleAnimatedRemove}
            disabled={isRemoving}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={oneXStyles.closeBtn}
            activeOpacity={0.65}
            accessibilityRole="button"
            accessibilityLabel={`Supprimer ${homeName} contre ${awayName} du coupon`}
          >
            <Svg width={16.5} height={16.5} viewBox="0 0 24 24" fill="none">
              <Path
                d="M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5"
                stroke={palette.primaryBlue}
                strokeWidth={2.35}
                strokeLinecap="round"
              />
            </Svg>
          </TouchableOpacity>
        </View>

        {/* Ligne 2 : [Équipe 1] [Logo 1]  VS  [Logo 2] [Équipe 2] */}
        <View style={oneXStyles.matchTeamsRow}>
          <View style={oneXStyles.homeTeamSide}>
            <Text
              style={[
                oneXStyles.teamName,
                oneXStyles.teamNameRight,
                { color: palette.textPrimary, fontSize: teamFontSize },
              ]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.15}
            >
              {homeName}
            </Text>
            <View style={[oneXStyles.logoWrapLeft, { marginLeft: logoGap }]}>
              {isQuickRoundGame ? (
                <YahtzeePlayerAvatar
                  size={logoSize}
                  variant="coupon"
                  isDark={Boolean(activeTheme?.isDark)}
                />
              ) : (
                <TeamLogo
                  teamName={homeName}
                  logoUrl={homeLogo}
                  leagueName={event.league}
                  size={logoSize}
                />
              )}
            </View>
          </View>

          <Text
            style={[
              oneXStyles.vsText,
              {
                color: palette.textPrimary,
                fontSize: vsFontSize,
                marginHorizontal: vsMarginH,
              },
            ]}
            maxFontSizeMultiplier={1.1}
          >
            VS
          </Text>

          <View style={oneXStyles.awayTeamSide}>
            <View style={[oneXStyles.logoWrapRight, { marginRight: logoGap }]}>
              {isQuickRoundGame ? (
                <YahtzeePlayerAvatar
                  size={logoSize}
                  variant="coupon"
                  isDark={Boolean(activeTheme?.isDark)}
                />
              ) : (
                <TeamLogo
                  teamName={awayName}
                  logoUrl={awayLogo}
                  leagueName={event.league}
                  size={logoSize}
                />
              )}
            </View>
            <Text
              style={[
                oneXStyles.teamName,
                oneXStyles.teamNameLeft,
                { color: palette.textPrimary, fontSize: teamFontSize },
              ]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.15}
            >
              {awayName}
            </Text>
          </View>
        </View>

        {/* Ligne 3 : Pilule encastrée Marché & Cote */}
        <View style={[oneXStyles.marketBanner, { backgroundColor: palette.recessedBg }]}>
          <Text
            style={[
              oneXStyles.marketText,
              { color: palette.textSecondary, fontSize: isNarrowPhone ? 12 : 12.8 },
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {fullOneXBetMarketDisplay}
          </Text>
          <View style={oneXStyles.oddValueWrap}>
            {oddTrend !== 'stable' && (
              <Text style={[oneXStyles.oddTrendArrow, { color: oddColor }]}>
                {oddTrend === 'up' ? '▲' : '▼'}
              </Text>
            )}
            <Text
              style={[oneXStyles.oddValue, { color: oddColor }]}
              maxFontSizeMultiplier={1.15}
            >
              {oddDisplay}
            </Text>
          </View>
        </View>
      </Animated.View>
    );
  }

  // =========================================================================
  // AUTRES THÈMES (Melbet, WinWin, BetWinner, PariPesa, MegaPari — INCHANGÉS)
  // =========================================================================
  const isDark = Boolean(activeTheme?.isDark);
  const themeName = String(
    activeTheme?.name || activeTheme?.key || currentBrand || '1xbet'
  ).toLowerCase();

  const isParipesa = themeName.includes('paripesa');
  const isMegaPari = themeName.includes('megapari');
  const isMelbet = themeName.includes('melbet');
  const isWinWin = themeName.includes('winwin');
  const isBetWinner = themeName.includes('betwinner');
  const isBlack = themeName.includes('black');

  const cardBg = isDark
    ? isMelbet
      ? '#2B3138'
      : isBlack
        ? '#0B0F14'
        : activeTheme?.couponCardBg || '#2B3138'
    : '#FFFFFF';

  const titleColor = isDark ? '#FFFFFF' : '#1E242C';
  const dateSubtitleColor = isDark ? '#7E8791' : '#64748B';
  const marketTextColor = isDark ? '#8A949E' : '#5E7396';

  const closeIconColor = isMelbet
    ? '#D89228'
    : isParipesa
      ? '#4460F2'
      : isMegaPari
        ? '#CB3222'
        : isWinWin
          ? '#7CBD17'
          : isBetWinner
            ? '#008E5A'
            : activeTheme?.accent || activeTheme?.primary || '#589BD8';

  const subBoxBg = isDark
    ? isMelbet
      ? '#20252B'
      : isBlack
        ? '#121720'
        : '#20252B'
    : '#EBEEF3';

  return (
    <View style={[styles.cardContainer, { backgroundColor: cardBg }]}>
      <View style={styles.topRow}>
        <Text
          style={[styles.teamsTitle, { color: titleColor }]}
          numberOfLines={1}
        >
          {homeName} - {awayName}
        </Text>

        <TouchableOpacity
          onPress={() => onRemove(event.id)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.closeBtn}
          accessibilityLabel="Supprimer du coupon"
        >
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Path
              d="M5 5L19 19M19 5L5 19"
              stroke={closeIconColor}
              strokeWidth={2.35}
              strokeLinecap="round"
            />
          </Svg>
        </TouchableOpacity>
      </View>

      {hasLivePreMatchCountdown ? (
        <View style={styles.fifaSubtitleRow}>
          {isIndianPoker ? (
            <View style={{ marginRight: 5 }}>
              <IndianPokerChipIcon size={15} color={dateSubtitleColor} cutoutColor={cardBg} />
            </View>
          ) : isYahtzee ? (
            <View style={{ marginRight: 5 }}>
              <YahtzeeDiceIcon size={15} color={dateSubtitleColor} cutoutColor={cardBg} />
            </View>
          ) : (
            <Text
              style={[oneXStyles.fifaWordmark, { color: dateSubtitleColor, marginRight: 5 }]}
              allowFontScaling={false}
            >
              FIFA
            </Text>
          )}
          <Text
            style={[styles.dateSubtitle, { color: dateSubtitleColor, marginBottom: 0, flex: 1 }]}
            numberOfLines={1}
          >
            {fifaCountdownLabel}
          </Text>
        </View>
      ) : (
        <Text
          style={[styles.dateSubtitle, { color: dateSubtitleColor }]}
          numberOfLines={1}
        >
          {`${formattedDotDate}, ${t('coupon.regularTime')}`}
        </Text>
      )}

      <View style={[styles.marketBanner, { backgroundColor: subBoxBg }]}>
        <Text
          style={[styles.marketText, { color: marketTextColor }]}
          numberOfLines={1}
        >
          {shortMarketDisplay}
        </Text>
        <Text style={[styles.oddValue, { color: titleColor }]}>
          {oddDisplay}
        </Text>
      </View>
    </View>
  );
};

export const EventCard = React.memo(EventCardInner);

const oneXStyles = StyleSheet.create({
  cardContainer: {
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 10,
    marginHorizontal: 12,
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.045,
        shadowRadius: 6,
      },
      android: {
        elevation: 1.5,
      },
      default: {
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.045,
        shadowRadius: 6,
      },
    }),
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  fifaWordmark: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: -0.35,
  },
  dateText: {
    ...ONEXBET_NUM_STYLES.matchDate,
    marginLeft: 6,
    flexShrink: 1,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(229, 57, 53, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 8,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#E53935',
    marginRight: 4,
  },
  livePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#E53935',
    letterSpacing: 0.4,
  },
  closeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  matchTeamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 11,
    marginBottom: 11,
    paddingHorizontal: 2,
  },
  homeTeamSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  awayTeamSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  logoWrapLeft: {
    marginLeft: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrapRight: {
    marginRight: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamName: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 16.5,
    flexShrink: 1,
    letterSpacing: -0.15,
  },
  teamNameRight: {
    textAlign: 'right',
  },
  teamNameLeft: {
    textAlign: 'left',
  },
  vsText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 17.5,
    fontWeight: '700',
    marginHorizontal: 12,
    letterSpacing: 0.2,
  },
  marketBanner: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8.5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  marketText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12.8,
    fontWeight: '400',
    flex: 1,
    marginRight: 10,
    letterSpacing: -0.1,
  },
  oddValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  oddTrendArrow: {
    fontSize: 9.5,
    fontWeight: '700',
    marginRight: 4,
  },
  oddValue: {
    ...ONEXBET_NUM_STYLES.matchOdd,
  },
});

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#2B3138',
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamsTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    marginRight: 8,
  },
  fifaSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
    marginBottom: 8,
  },
  closeBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateSubtitle: {
    color: '#7E8791',
    fontSize: 12.5,
    fontWeight: '400',
    marginTop: 4,
    marginBottom: 10,
  },
  marketBanner: {
    backgroundColor: '#20252B',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  marketText: {
    color: '#8A949E',
    fontSize: 13.5,
    fontWeight: '400',
    flex: 1,
    marginRight: 8,
  },
  oddValue: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});

export default EventCard;
export { EventCard as ActiveCouponCard };
