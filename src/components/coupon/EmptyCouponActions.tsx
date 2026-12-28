import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Pressable,
  Platform,
} from 'react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { useThemeStore } from '../../store/themeStore';
import { useBetStore } from '../../store/useBetStore';
import { useResponsive } from '../../utils/responsive';
import {
  CreateCouponActionIcon,
  LoadCouponActionIcon,
  OneXLoadActionIcon,
  TrophyCupIcon,
  DailyComboStackIcon,
  SlidersEqualizerIcon,
} from '../common/CouponIcons';
import {
  isOneXBetTheme,
  getOneXBetCouponPalette,
  formatOneXBetAmount,
  ONEXBET_FONT_FAMILY,
  ONEXBET_NUM_STYLES,
  triggerLightHaptic,
} from './oneXBetCouponTheme';
import { useTranslation } from '../../store/languageStore';

export interface EmptyCouponActionsProps {
  navigation?: any;
  userBalance?: string;
  numericBalance?: number;
  onDeposit?: () => void;
  onSearch?: () => void;
  onCombine?: () => void;
  onCreateCoupon?: () => void;
  onLoadCoupon?: () => void;
  onRechargeAccount?: () => void;
  onEventSearch?: () => void;
  onDailyAccumulator?: () => void;
  onGenerateCoupon?: () => void;
  onCreateManualCoupon?: () => void;
}

interface OneXBetActionCardItemProps {
  title: string;
  subtitle: string;
  iconBg: string;
  cardBg: string;
  cardShadow: string;
  titleColor: string;
  subtitleColor: string;
  cardMinHeight: number;
  cardPadV: number;
  cardPadH: number;
  cardMarginBottom: number;
  iconCircleSize: number;
  onPress?: () => void;
  renderIcon: () => React.ReactNode;
  accessibilityLabel: string;
}

const OneXBetActionCardItem: React.FC<OneXBetActionCardItemProps> = ({
  title,
  subtitle,
  iconBg,
  cardBg,
  cardShadow,
  titleColor,
  subtitleColor,
  cardMinHeight,
  cardPadV,
  cardPadH,
  cardMarginBottom,
  iconCircleSize,
  onPress,
  renderIcon,
  accessibilityLabel,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.982,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 4,
    }).start();
  };

  const handlePress = () => {
    triggerLightHaptic();
    onPress?.();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        style={[
          oneXStyles.actionCard,
          {
            backgroundColor: cardBg,
            shadowColor: cardShadow,
            minHeight: cardMinHeight,
            paddingVertical: cardPadV,
            paddingHorizontal: cardPadH,
            marginBottom: cardMarginBottom,
          },
        ]}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <View
          style={[
            oneXStyles.iconCircle,
            {
              backgroundColor: iconBg,
              width: iconCircleSize,
              height: iconCircleSize,
              borderRadius: iconCircleSize / 2,
            },
          ]}
        >
          {renderIcon()}
        </View>
        <View style={oneXStyles.textBlock}>
          <Text
            style={[oneXStyles.cardTitle, { color: titleColor }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {title}
          </Text>
          <Text
            style={[oneXStyles.cardSubtitle, { color: subtitleColor }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}
          >
            {subtitle}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
};

export const EmptyCouponActions: React.FC<EmptyCouponActionsProps> = ({
  userBalance: propUserBalance,
  numericBalance,
  onDeposit,
  onSearch,
  onCombine,
  onCreateCoupon,
  onLoadCoupon,
  onRechargeAccount,
  onEventSearch,
  onDailyAccumulator,
  onGenerateCoupon,
}) => {
  const { currentTheme, currentBrand } = useThemeStore();
  const { t } = useTranslation();
  const balance = useBetStore((state) => state.balance);
  const { isNarrowPhone, isShortPhone, isProMaxPhone } = useResponsive();
  const [favoriteExpanded, setFavoriteExpanded] = useState(false);

  const isOneXBet = isOneXBetTheme(currentTheme, currentBrand);

  // =========================================================================
  // DESIGN 1xBET EXCLUSIF (Fidèle aux captures & vidéo de référence)
  // =========================================================================
  if (isOneXBet) {
    const palette = getOneXBetCouponPalette(currentTheme);
    const resolvedNumeric =
      typeof numericBalance === 'number' && Number.isFinite(numericBalance)
        ? numericBalance
        : Number(balance || 0);
    const formattedOneXBalance = formatOneXBetAmount(resolvedNumeric, {
      includeCurrency: true,
      currencySymbol: '₣',
    });

    const headerTopGap = isShortPhone ? 8 : isProMaxPhone ? 14 : 12;
    const headerBottomGap = isShortPhone ? 10 : isProMaxPhone ? 15 : 13;
    const cardMinHeight = isShortPhone ? 54 : isNarrowPhone ? 56 : isProMaxPhone ? 62 : 59;
    const cardPadV = isShortPhone ? 8 : isProMaxPhone ? 11 : 10;
    const cardPadH = isNarrowPhone ? 11 : isProMaxPhone ? 14 : 13;
    const cardMarginBottom = isShortPhone ? 7 : isProMaxPhone ? 9 : 8;
    const iconCircleSize = isNarrowPhone ? 35 : isShortPhone ? 36 : isProMaxPhone ? 40 : 38;

    return (
      <View style={oneXStyles.wrapper}>
        <View
          style={[
            oneXStyles.headerBlock,
            { marginTop: headerTopGap, marginBottom: headerBottomGap },
          ]}
        >
          <Text
            style={[
              oneXStyles.emptyTitle,
              {
                color: palette.textPrimary,
                fontSize: isNarrowPhone ? 14.5 : isProMaxPhone ? 16 : 15.5,
              },
            ]}
            maxFontSizeMultiplier={1.15}
          >
            {t('coupon.emptyTitle')}
          </Text>
          <Text
            style={[
              oneXStyles.emptySubtitle,
              {
                color: palette.textSecondary,
                fontSize: isNarrowPhone ? 12.5 : isProMaxPhone ? 13.5 : 13,
              },
            ]}
            maxFontSizeMultiplier={1.15}
          >
            {t('coupon.emptySubtitle')}
          </Text>
        </View>

        <View style={oneXStyles.cardsList}>
          {/* 1. Recharger le compte (Cercle vert 1xBet +) */}
          <OneXBetActionCardItem
            title={t('coupon.rechargeTitle')}
            subtitle={t('coupon.yourBalance', { balance: formattedOneXBalance })}
            iconBg={palette.accentGreen}
            cardBg={palette.cardBg}
            cardShadow={palette.cardShadow}
            titleColor={palette.textPrimary}
            subtitleColor={palette.textSecondary}
            cardMinHeight={cardMinHeight}
            cardPadV={cardPadV}
            cardPadH={cardPadH}
            cardMarginBottom={cardMarginBottom}
            iconCircleSize={iconCircleSize}
            onPress={onDeposit || onRechargeAccount}
            accessibilityLabel={t('coupon.rechargeTitle')}
            renderIcon={() => (
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M12 5V19M5 12H19"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              </Svg>
            )}
          />

          {/* 2. Recherche d'événement */}
          <OneXBetActionCardItem
            title={t('coupon.eventSearchTitle')}
            subtitle={t('coupon.eventSearchSubtitle')}
            iconBg={palette.iconCircleBg}
            cardBg={palette.cardBg}
            cardShadow={palette.cardShadow}
            titleColor={palette.textPrimary}
            subtitleColor={palette.textSecondary}
            cardMinHeight={cardMinHeight}
            cardPadV={cardPadV}
            cardPadH={cardPadH}
            cardMarginBottom={cardMarginBottom}
            iconCircleSize={iconCircleSize}
            onPress={onSearch || onEventSearch}
            accessibilityLabel={t('coupon.eventSearchTitle')}
            renderIcon={() => (
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                <Circle
                  cx="10.6"
                  cy="10.6"
                  r="6.5"
                  stroke={palette.iconBlue}
                  strokeWidth={2.45}
                />
                <Path
                  d="M15.6 15.6L20.6 20.6"
                  stroke={palette.iconBlue}
                  strokeWidth={2.6}
                  strokeLinecap="round"
                />
              </Svg>
            )}
          />

          {/* 3. Combiné du jour */}
          <OneXBetActionCardItem
            title={t('coupon.dailyComboTitle')}
            subtitle={t('coupon.dailyComboSubtitle')}
            iconBg={palette.iconCircleBg}
            cardBg={palette.cardBg}
            cardShadow={palette.cardShadow}
            titleColor={palette.textPrimary}
            subtitleColor={palette.textSecondary}
            cardMinHeight={cardMinHeight}
            cardPadV={cardPadV}
            cardPadH={cardPadH}
            cardMarginBottom={cardMarginBottom}
            iconCircleSize={iconCircleSize}
            onPress={onCombine || onDailyAccumulator}
            accessibilityLabel={t('coupon.dailyComboTitle')}
            renderIcon={() => (
              <DailyComboStackIcon
                size={23}
                color={palette.iconBlue}
                cutoutColor={palette.iconCircleBg}
              />
            )}
          />

          {/* 4. Créer un coupon de pari */}
          <OneXBetActionCardItem
            title={t('coupon.createTitle')}
            subtitle={t('coupon.createSubtitle')}
            iconBg={palette.iconCircleBg}
            cardBg={palette.cardBg}
            cardShadow={palette.cardShadow}
            titleColor={palette.textPrimary}
            subtitleColor={palette.textSecondary}
            cardMinHeight={cardMinHeight}
            cardPadV={cardPadV}
            cardPadH={cardPadH}
            cardMarginBottom={cardMarginBottom}
            iconCircleSize={iconCircleSize}
            onPress={onCreateCoupon || onGenerateCoupon}
            accessibilityLabel={t('coupon.createTitle')}
            renderIcon={() => (
              <SlidersEqualizerIcon size={23} color={palette.iconBlue} />
            )}
          />

          {/* 5. Charger le coupon de pari */}
          <OneXBetActionCardItem
            title={t('coupon.loadTitle')}
            subtitle={t('coupon.loadSubtitle')}
            iconBg={palette.iconCircleBg}
            cardBg={palette.cardBg}
            cardShadow={palette.cardShadow}
            titleColor={palette.textPrimary}
            subtitleColor={palette.textSecondary}
            cardMinHeight={cardMinHeight}
            cardPadV={cardPadV}
            cardPadH={cardPadH}
            cardMarginBottom={cardMarginBottom}
            iconCircleSize={iconCircleSize}
            onPress={onLoadCoupon}
            accessibilityLabel={t('coupon.loadTitle')}
            renderIcon={() => (
              <OneXLoadActionIcon size={23} color={palette.iconBlue} />
            )}
          />
        </View>
      </View>
    );
  }

  // =========================================================================
  // AUTRES THÈMES (Melbet, WinWin, BetWinner, PariPesa, MegaPari — INCHANGÉS)
  // =========================================================================
  const isDark = currentTheme.isDark;
  const isMelbet = currentTheme.name.toLowerCase().includes('melbet');

  const accentColor = isMelbet
    ? '#E58E26'
    : currentTheme.colors.primary || '#228BE6';

  const cardBg = isMelbet
    ? isDark
      ? '#262B31'
      : currentTheme.colors.cardBackground || '#FFFFFF'
    : isDark
      ? currentTheme.colors.cardBackground || '#1E2733'
      : '#FFFFFF';

  const iconCircleBg = isMelbet
    ? isDark
      ? '#323840'
      : '#ECEFF3'
    : isDark
      ? '#2B3647'
      : '#EEF2F7';

  const titleColor = isDark ? '#FFFFFF' : '#111827';
  const subtitleColor = isDark ? '#8A949E' : '#64748B';

  const formattedBalance =
    propUserBalance ||
    `${Number(balance || 0).toLocaleString('fr-FR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} F`;

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.emptyHeaderContainer}>
        <Text style={[styles.emptyTitle, { color: titleColor }]}>
          {t('coupon.emptyTitle')}
        </Text>
        <Text style={[styles.emptySubtitle, { color: subtitleColor }]}>
          {t('coupon.emptySubtitle')}
        </Text>
      </View>

      <View style={styles.cardsList}>
        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: cardBg }]}
          activeOpacity={0.75}
          onPress={onDeposit || onRechargeAccount}
        >
          <View style={[styles.iconCircle, { backgroundColor: accentColor }]}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 5V19M5 12H19"
                stroke={isMelbet && isDark ? '#1A1E23' : '#FFFFFF'}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            </Svg>
          </View>
          <View style={styles.textBlock}>
            <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
              {t('coupon.rechargeTitle')}
            </Text>
            <Text style={[styles.cardSubtitle, { color: subtitleColor }]} numberOfLines={1}>
              {t('coupon.yourBalance', { balance: formattedBalance })}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: cardBg }]}
          activeOpacity={0.75}
          onPress={onSearch || onEventSearch}
        >
          <View style={[styles.iconCircle, { backgroundColor: iconCircleBg }]}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Circle
                cx="10.6"
                cy="10.6"
                r="6.5"
                stroke={accentColor}
                strokeWidth={2.4}
              />
              <Path
                d="M15.6 15.6L20.6 20.6"
                stroke={accentColor}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            </Svg>
          </View>
          <View style={styles.textBlock}>
            <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
              {t('coupon.eventSearchTitle')}
            </Text>
            <Text style={[styles.cardSubtitle, { color: subtitleColor }]} numberOfLines={1}>
              {t('coupon.eventSearchSubtitle')}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: cardBg }]}
          activeOpacity={0.75}
          onPress={onCombine || onDailyAccumulator}
        >
          <View style={[styles.iconCircle, { backgroundColor: iconCircleBg }]}>
            <DailyComboStackIcon
              size={22}
              color={accentColor}
              cutoutColor={iconCircleBg}
            />
          </View>
          <View style={styles.textBlock}>
            <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
              {t('coupon.dailyComboTitle')}
            </Text>
            <Text style={[styles.cardSubtitle, { color: subtitleColor }]} numberOfLines={1}>
              {t('coupon.dailyComboSubtitle')}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: cardBg }]}
          activeOpacity={0.75}
          onPress={onCreateCoupon || onGenerateCoupon}
        >
          <View style={[styles.iconCircle, { backgroundColor: iconCircleBg }]}>
            <SlidersEqualizerIcon size={22} color={accentColor} />
          </View>
          <View style={styles.textBlock}>
            <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
              {t('coupon.createTitle')}
            </Text>
            <Text style={[styles.cardSubtitle, { color: subtitleColor }]} numberOfLines={1}>
              {t('coupon.createSubtitle')}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionCard, { backgroundColor: cardBg }]}
          activeOpacity={0.75}
          onPress={onLoadCoupon}
        >
          <View style={[styles.iconCircle, { backgroundColor: iconCircleBg }]}>
            <OneXLoadActionIcon size={22} color={accentColor} />
          </View>
          <View style={styles.textBlock}>
            <Text style={[styles.cardTitle, { color: titleColor }]} numberOfLines={1}>
              {t('coupon.loadTitle')}
            </Text>
            <Text style={[styles.cardSubtitle, { color: subtitleColor }]} numberOfLines={1}>
              {t('coupon.loadSubtitle')}
            </Text>
          </View>
        </TouchableOpacity>

        {isMelbet && (
          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: cardBg }]}
            activeOpacity={0.75}
            onPress={() => setFavoriteExpanded((prev) => !prev)}
          >
            <View style={[styles.iconCircle, { backgroundColor: iconCircleBg }]}>
              <TrophyCupIcon size={18} color="#E58E26" />
            </View>
            <Text
              style={[styles.favoriteTitle, { color: titleColor }]}
              numberOfLines={1}
            >
              Bet on the favorite
            </Text>
            <View style={[styles.favoriteCountBadge, { backgroundColor: iconCircleBg }]}>
              <Text style={styles.favoriteCountText}>3</Text>
            </View>
            <View style={[styles.favoriteChevronBtn, { backgroundColor: iconCircleBg }]}>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                <Path
                  d={favoriteExpanded ? 'M6 15L12 9L18 15' : 'M6 9L12 15L18 9'}
                  stroke="#8A949E"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
};

const oneXStyles = StyleSheet.create({
  wrapper: {
    width: '100%',
    paddingBottom: 24,
  },
  headerBlock: {
    marginTop: 12,
    marginBottom: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 15.5,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 5,
    letterSpacing: -0.2,
  },
  emptySubtitle: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 18,
  },
  cardsList: {
    width: '100%',
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 59,
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 14,
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1.5,
      },
      default: {
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
    }),
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '600',
    marginBottom: 2,
    letterSpacing: -0.15,
  },
  cardSubtitle: {
    ...ONEXBET_NUM_STYLES.emptyBalance,
  },
});

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 2,
    paddingBottom: 120,
  },
  emptyHeaderContainer: {
    marginTop: 12,
    marginBottom: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 5,
    letterSpacing: -0.2,
  },
  emptySubtitle: {
    fontSize: 13,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 18,
  },
  cardsList: {
    width: '100%',
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 59,
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 14,
    marginBottom: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    marginBottom: 2,
    letterSpacing: -0.15,
  },
  cardSubtitle: {
    fontSize: 12.5,
    fontWeight: '400',
  },
  favoriteTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
  },
  favoriteCountBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteCountText: {
    color: '#E58E26',
    fontSize: 12.5,
    fontWeight: '700',
  },
  favoriteChevronBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default EmptyCouponActions;
