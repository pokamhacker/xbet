import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Platform,
  Animated,
  Easing,
  PanResponder,
  ActivityIndicator,
  Pressable,
  ScrollView,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { useResponsive } from '../../utils/responsive';
import { useTranslation } from '../../store/languageStore';
import { BetLayersIcon } from '../icons/BetLayersIcon';
import {
  DiagonalCouponTicketIcon,
  SettingsGearFilledIcon,
} from '../common/CouponIcons';
import { formatCleanOdds } from '../../utils/oddsFormatter';
import {
  isOneXBetTheme,
  getOneXBetCouponPalette,
  formatOneXBetAmount,
  ONEXBET_MIN_STAKE,
  ONEXBET_MAX_STAKE,
  ONEXBET_QUICK_STAKES,
  ONEXBET_FONT_FAMILY,
  ONEXBET_NUM_STYLES,
  triggerLightHaptic,
  triggerMediumHaptic,
} from './oneXBetCouponTheme';

export interface BetBottomSheetProps {
  eventsCount: number;
  totalOdds: string;
  stake: number;
  onStakeChange: (stake: number) => void;
  userBalance: number;
  potentialPayout: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onPlaceBet: () => void;
  onInstantBet?: (amount: number) => void;
  onOpenDeposit: () => void;
  onOpenOddsSettings?: () => void;
  onOpenAdvancebet?: () => void;
  betTab: 'Mise' | 'Code promo' | 'Cote de référence';
  onBetTabChange: (tab: 'Mise' | 'Code promo' | 'Cote de référence') => void;
  promoCode: string;
  onPromoCodeChange: (code: string) => void;
  referenceOdd?: string;
  onReferenceOddChange?: (val: string) => void;
  oddsPolicy: 'ask' | 'up' | 'any';
  onOddsPolicyChange: (policy: 'ask' | 'up' | 'any') => void;
  oddsTrend?: 'up' | 'down' | 'stable';
  previousTotalOdds?: string | null;
  isPlacingBet?: boolean;
  betError?: string | null;
  theme?: any;
}

const formatWithSpacesAndDot = (val: number): string => {
  if (typeof val !== 'number' || Number.isNaN(val)) return '0';
  const rounded = Math.round(val * 100) / 100;
  const [intPart, decPart] = rounded.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (!decPart || decPart === '00') {
    return formattedInt;
  }
  const trimmedDec = decPart.replace(/0+$/, '');
  return `${formattedInt}.${trimmedDec}`;
};

const formatExactBalance = (val: number): string => formatWithSpacesAndDot(val);
const formatExactPayout = (val: number): string => formatWithSpacesAndDot(val);

export const BetBottomSheet: React.FC<BetBottomSheetProps> = ({
  eventsCount,
  totalOdds,
  stake,
  onStakeChange,
  userBalance,
  potentialPayout,
  isExpanded,
  onToggleExpand,
  onPlaceBet,
  onInstantBet,
  onOpenDeposit,
  onOpenOddsSettings,
  onOpenAdvancebet,
  betTab,
  onBetTabChange,
  promoCode,
  onPromoCodeChange,
  referenceOdd = '',
  onReferenceOddChange,
  oddsPolicy,
  onOddsPolicyChange,
  oddsTrend = 'stable',
  previousTotalOdds = null,
  isPlacingBet = false,
  betError = null,
  theme,
}) => {
  const { currentTheme: storeTheme, currentBrand } = useThemeStore();
  const { t } = useTranslation();
  const {
    height: viewportHeight,
    isNarrowPhone,
    isShortPhone,
    isProMaxPhone,
    topSafeInset,
    bottomTabBarHeight,
    horizontalPadding,
  } = useResponsive();
  const currentTheme = theme || storeTheme;
  const isOneXBet = isOneXBetTheme(currentTheme, currentBrand);

  const expandAnim = useRef(new Animated.Value(isExpanded ? 1 : 0)).current;
  const pariScaleAnim = useRef(new Animated.Value(1)).current;
  const [isStakeFocused, setIsStakeFocused] = useState(false);

  const isExpandedRef = useRef(isExpanded);
  const onToggleExpandRef = useRef(onToggleExpand);
  useEffect(() => {
    isExpandedRef.current = isExpanded;
    onToggleExpandRef.current = onToggleExpand;
  }, [isExpanded, onToggleExpand]);

  useEffect(() => {
    Animated.timing(expandAnim, {
      toValue: isExpanded ? 1 : 0,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [isExpanded, expandAnim]);

  // Geste glisser haut/bas sur la poignée du panneau 1xBet
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 10 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy < -24 && !isExpandedRef.current) {
          triggerLightHaptic();
          onToggleExpandRef.current();
        } else if (gesture.dy > 24 && isExpandedRef.current) {
          triggerLightHaptic();
          onToggleExpandRef.current();
        }
      },
    })
  ).current;

  const animatePariPressIn = () => {
    Animated.spring(pariScaleAnim, {
      toValue: 0.975,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  };

  const animatePariPressOut = () => {
    Animated.spring(pariScaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 4,
    }).start();
  };

  const handleCycleOddsPolicy = () => {
    triggerLightHaptic();
    if (onOpenOddsSettings) {
      onOpenOddsSettings();
      return;
    }
    const nextPolicy =
      oddsPolicy === 'ask' ? 'up' : oddsPolicy === 'up' ? 'any' : 'ask';
    onOddsPolicyChange(nextPolicy);
  };

  // =========================================================================
  // DESIGN 1xBET EXCLUSIF (Fidèle à Capture 2 + Vidéo 00:00 à 00:11)
  // =========================================================================
  if (isOneXBet) {
    const palette = getOneXBetCouponPalette(currentTheme);

    const oddsDisplayColor =
      oddsTrend === 'up'
        ? palette.accentGreen
        : oddsTrend === 'down'
          ? palette.accentRed
          : palette.textPrimary;

    const oddsPolicyTextLower =
      oddsPolicy === 'ask'
        ? t('coupon.policyAsk')
        : oddsPolicy === 'up'
          ? t('coupon.policyUp')
          : t('coupon.policyAny');

    const parsedTotalOdds = parseFloat(String(totalOdds).replace(',', '.')) || 1;
    const effectiveRefOddStr =
      referenceOdd && referenceOdd.trim().length > 0
        ? referenceOdd
        : formatCleanOdds(parsedTotalOdds);

    // Validation en temps réel sur la mise
    let inlineValidationError: string | null = betError || null;
    if (!inlineValidationError && betTab === 'Mise' && isExpanded) {
      if (stake > 0 && stake < ONEXBET_MIN_STAKE) {
        inlineValidationError = t('coupon.minStakeError', {
          amount: formatOneXBetAmount(ONEXBET_MIN_STAKE),
        });
      } else if (stake > ONEXBET_MAX_STAKE) {
        inlineValidationError = t('coupon.maxStakeError', {
          amount: formatOneXBetAmount(ONEXBET_MAX_STAKE),
        });
      } else if (stake > userBalance) {
        inlineValidationError = t('coupon.insufficientBalance');
      }
    }

    const handleDecrementStake = () => {
      triggerLightHaptic();
      const step = stake > 2000 ? 500 : stake > 500 ? 100 : 50;
      const next = Math.max(ONEXBET_MIN_STAKE, (stake || ONEXBET_MIN_STAKE) - step);
      onStakeChange(next);
    };

    const handleIncrementStake = () => {
      triggerLightHaptic();
      const step = stake >= 2000 ? 500 : 100;
      const base = stake < ONEXBET_MIN_STAKE ? ONEXBET_MIN_STAKE : stake;
      const next = Math.min(ONEXBET_MAX_STAKE, base + step);
      onStakeChange(next);
    };

    const handleStepRefOdd = (delta: number) => {
      triggerLightHaptic();
      const currentVal = parseFloat(effectiveRefOddStr.replace(',', '.')) || parsedTotalOdds;
      const nextVal = Math.max(1.01, Math.round((currentVal + delta) * 100) / 100);
      onReferenceOddChange?.(formatCleanOdds(nextVal));
    };

    const handleCollapsedPariPress = () => {
      triggerMediumHaptic();
      onToggleExpand();
    };

    const handleExpandedPariPress = () => {
      if (isPlacingBet) return;
      triggerMediumHaptic();
      onPlaceBet();
    };

    const handleQuickBetPress = (amount: number) => {
      if (isPlacingBet) return;
      triggerMediumHaptic();
      if (onInstantBet) {
        onInstantBet(amount);
      } else {
        onStakeChange(amount);
        onPlaceBet();
      }
    };

    return (
      <View
        style={[
          oneXStyles.outerSheet,
          {
            backgroundColor: palette.sheetHeaderBg,
            shadowColor: palette.cardShadow,
            borderTopColor: palette.isDark ? palette.cardBorder : 'rgba(11, 44, 77, 0.08)',
          },
        ]}
      >
        {/* Zone supérieure amovible (Poignée + Résumé + Engrenage) */}
        <View {...panResponder.panHandlers}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              triggerLightHaptic();
              onToggleExpand();
            }}
            style={oneXStyles.handleWrap}
            accessibilityRole="button"
            accessibilityLabel={isExpanded ? 'Réduire le panneau de mise' : 'Déplier le panneau de mise'}
          >
            <View style={[oneXStyles.handleBar, { backgroundColor: palette.sheetHandle }]} />
          </TouchableOpacity>

          <View style={oneXStyles.summaryHeaderRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                triggerLightHaptic();
                onToggleExpand();
              }}
              style={oneXStyles.summaryLeftCol}
            >
              {/* Ligne 1 : Ticket incliné + nombre de sélections */}
              <View style={oneXStyles.countLine}>
                <DiagonalCouponTicketIcon size={16} color={palette.headerIcon} />
                <Text style={[oneXStyles.countText, { color: palette.textPrimary }]}>
                  {eventsCount}
                </Text>
              </View>

              {/* Ligne 2 : Cotes: 223.385 */}
              <View style={oneXStyles.oddsLine}>
                <Text style={[oneXStyles.oddsLabel, { color: palette.textSecondary }]}>
                  {`${t('common.odds')}: `}
                </Text>
                {previousTotalOdds && oddsTrend !== 'stable' && (
                  <Text style={[oneXStyles.prevOddsStrike, { color: palette.textMuted }]}>
                    {formatCleanOdds(previousTotalOdds)}
                  </Text>
                )}
                {oddsTrend !== 'stable' && (
                  <Text style={[oneXStyles.oddsArrow, { color: oddsDisplayColor }]}>
                    {oddsTrend === 'up' ? '▲' : '▼'}
                  </Text>
                )}
                <Text style={[oneXStyles.oddsValue, { color: oddsDisplayColor }]}>
                  {formatCleanOdds(totalOdds)}
                </Text>
              </View>

              {/* Ligne 3 : Si la cote change: me demander de confirmer */}
              <Text
                style={[oneXStyles.policyLine, { color: palette.textSecondary }]}
                numberOfLines={1}
              >
                {`${t('coupon.oddsChangePrefix')} `}
                <Text style={[oneXStyles.policyValue, { color: palette.textSecondary }]}>
                  {oddsPolicyTextLower}
                </Text>
              </Text>
            </TouchableOpacity>

            {/* Bouton Paramètres (Engrenage bleu sur carré blanc arrondi) */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleCycleOddsPolicy}
              style={[
                oneXStyles.settingsSquareBtn,
                {
                  backgroundColor: palette.settingsBtnBg,
                  shadowColor: palette.cardShadow,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Paramètres de changement de cote"
            >
              <SettingsGearFilledIcon size={19.5} color={palette.primaryBlue} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Carte blanche inférieure (Repliée : Bouton Pari | Dépliée : Onglets + Solde + Mise + Paris rapides) */}
        <View
          style={[
            oneXStyles.whiteActionPanel,
            {
              backgroundColor: palette.sheetBodyBg,
              paddingHorizontal: isNarrowPhone ? 12 : isProMaxPhone ? 15 : 14,
              paddingTop: isShortPhone ? 10 : 12,
              paddingBottom: isExpanded ? (isShortPhone ? 11 : 14) : isShortPhone ? 14 : 18,
            },
          ]}
        >
          {!isExpanded ? (
            <Animated.View style={{ transform: [{ scale: pariScaleAnim }] }}>
              <Pressable
                onPressIn={animatePariPressIn}
                onPressOut={animatePariPressOut}
                onPress={handleCollapsedPariPress}
                style={[
                  oneXStyles.greenPariBtn,
                  {
                    backgroundColor: palette.accentGreen,
                    height: isShortPhone ? 41 : 44,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Ouvrir le panneau de pari"
              >
                <Text style={oneXStyles.greenPariBtnText} maxFontSizeMultiplier={1.15}>
                  {t('coupon.betButton')}
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
            <Animated.View style={{ opacity: expandAnim }}>
              <ScrollView
                style={{
                  maxHeight: Math.max(
                    230,
                    viewportHeight - topSafeInset - bottomTabBarHeight - (isShortPhone ? 155 : 190)
                  ),
                }}
                bounces={false}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
              {/* 1. Trois onglets pill séparés : Mise | Code promo | Cote de référence */}
              <View style={[oneXStyles.tabsRow, isShortPhone && { marginBottom: 9, gap: 6 }]}>
                {(['Mise', 'Code promo', 'Cote de référence'] as const).map((tab) => {
                  const active = betTab === tab;
                  const tabFlex =
                    tab === 'Cote de référence'
                      ? isNarrowPhone || isShortPhone
                        ? 1.28
                        : 1.2
                      : tab === 'Code promo'
                        ? 0.98
                        : 0.84;
                  return (
                    <TouchableOpacity
                      key={tab}
                      activeOpacity={0.82}
                      onPress={() => {
                        triggerLightHaptic();
                        onBetTabChange(tab);
                      }}
                      style={[
                        oneXStyles.tabPill,
                        {
                          flex: tabFlex,
                          height: isShortPhone ? 32 : 34,
                          backgroundColor: active ? palette.primaryBlue : palette.softBlueBg,
                        },
                      ]}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[
                          oneXStyles.tabPillText,
                          {
                            color: active ? '#FFFFFF' : palette.softBlueText,
                            fontWeight: active ? '600' : '500',
                            fontSize: isNarrowPhone ? 11.5 : 12.5,
                          },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}
                        maxFontSizeMultiplier={1.12}
                      >
                        {tab === 'Mise'
                          ? t('coupon.tabStake')
                          : tab === 'Code promo'
                            ? t('coupon.tabPromo')
                            : t('coupon.tabRefOdd')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* 2. Ligne Solde (+ vert + montant ⌄) | Advancebet (?) */}
              <View style={oneXStyles.balanceRow}>
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerLightHaptic();
                    onOpenDeposit();
                  }}
                  style={oneXStyles.balanceLeft}
                  accessibilityRole="button"
                  accessibilityLabel="Recharger le solde"
                >
                  <View
                    style={[
                      oneXStyles.smallGreenPlus,
                      { backgroundColor: palette.accentGreen },
                    ]}
                  >
                    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 5V19M5 12H19"
                        stroke="#FFFFFF"
                        strokeWidth={2.8}
                        strokeLinecap="round"
                      />
                    </Svg>
                  </View>
                  <Text
                    style={[oneXStyles.balanceAmountText, { color: palette.textPrimary }]}
                    numberOfLines={1}
                  >
                    {formatOneXBetAmount(userBalance)}
                  </Text>
                  <Ionicons
                    name="chevron-down"
                    size={14}
                    color={palette.textSecondary}
                    style={{ marginLeft: 4 }}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerLightHaptic();
                    onOpenAdvancebet?.();
                  }}
                  style={oneXStyles.advancebetRight}
                  accessibilityRole="button"
                  accessibilityLabel="Informations Advancebet"
                >
                  <Text style={[oneXStyles.advancebetText, { color: palette.textPrimary }]}>
                    {t('coupon.advancebet')}
                  </Text>
                  <View style={oneXStyles.questionBadge}>
                    <Text style={oneXStyles.questionBadgeText}>?</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* 3. Contenu selon l'onglet actif */}
              {betTab === 'Mise' && (
                <>
                  {/* Stepper de mise centré : − | 500 ₣ / 90 ₣ - 1 740 000 ₣ | + */}
                  <View
                    style={[
                      oneXStyles.stakeBox,
                      {
                        backgroundColor: palette.recessedBg,
                        borderColor: inlineValidationError
                          ? palette.accentRed
                          : isStakeFocused
                            ? palette.primaryBlue
                            : 'transparent',
                      },
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.65}
                      onPress={handleDecrementStake}
                      style={oneXStyles.stepperSideBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Diminuer la mise"
                    >
                      <Text style={[oneXStyles.stepperMinusText, { color: palette.textSecondary }]}>
                        −
                      </Text>
                    </TouchableOpacity>

                    <View style={oneXStyles.stakeCenterStack}>
                      <View style={oneXStyles.stakeInputLine}>
                        <TextInput
                          style={[
                            oneXStyles.stakeNumberInput,
                            {
                              color: palette.textPrimary,
                              width: Math.max(
                                30,
                                Math.min(
                                  148,
                                  ((isStakeFocused
                                    ? stake > 0
                                      ? String(stake)
                                      : ''
                                    : stake > 0
                                      ? formatOneXBetAmount(stake, { includeCurrency: false })
                                      : ''
                                  ).length || 1) *
                                    11.2 +
                                    10
                                )
                              ),
                            },
                            Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                          ]}
                          keyboardType="numeric"
                          returnKeyType="done"
                          value={
                            stake > 0
                              ? isStakeFocused
                                ? String(stake)
                                : formatOneXBetAmount(stake, { includeCurrency: false })
                              : ''
                          }
                          placeholder="0"
                          placeholderTextColor={palette.textMuted}
                          onFocus={() => setIsStakeFocused(true)}
                          onBlur={() => setIsStakeFocused(false)}
                          onChangeText={(txt) => {
                            const cleaned = txt.replace(/[^0-9]/g, '');
                            const num = cleaned ? parseInt(cleaned, 10) : 0;
                            onStakeChange(Number.isNaN(num) ? 0 : num);
                          }}
                          selectTextOnFocus
                          accessibilityLabel="Montant de la mise"
                        />
                        <Text style={[oneXStyles.stakeCurrencyUnit, { color: palette.textPrimary }]}>
                          ₣
                        </Text>
                      </View>
                      <Text style={[oneXStyles.stakeLimitsText, { color: palette.textMuted }]}>
                        {`${formatOneXBetAmount(ONEXBET_MIN_STAKE)} - ${formatOneXBetAmount(ONEXBET_MAX_STAKE)}`}
                      </Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.65}
                      onPress={handleIncrementStake}
                      style={oneXStyles.stepperSideBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Augmenter la mise"
                    >
                      <Text style={[oneXStyles.stepperPlusText, { color: palette.primaryBlue }]}>
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {inlineValidationError ? (
                    <Text style={[oneXStyles.inlineErrorText, { color: palette.accentRed }]}>
                      {inlineValidationError}
                    </Text>
                  ) : null}

                  {/* Gains potentiels centrés */}
                  <View style={oneXStyles.payoutCenteredRow}>
                    <Text style={[oneXStyles.payoutLabelText, { color: palette.textSecondary }]}>
                      {`${t('common.potentialWinnings')}: `}
                    </Text>
                    <Text style={[oneXStyles.payoutValueText, { color: palette.accentGreen }]}>
                      {formatOneXBetAmount(potentialPayout)}
                    </Text>
                  </View>

                  {/* Bouton vert Pari pleine largeur */}
                  <Animated.View style={{ transform: [{ scale: pariScaleAnim }] }}>
                    <Pressable
                      onPressIn={animatePariPressIn}
                      onPressOut={animatePariPressOut}
                      onPress={handleExpandedPariPress}
                      disabled={isPlacingBet}
                      style={[
                        oneXStyles.greenPariBtn,
                        {
                          backgroundColor: palette.accentGreen,
                          opacity: isPlacingBet ? 0.78 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={t('coupon.betButton')}
                    >
                      {isPlacingBet ? (
                        <View style={oneXStyles.loadingBtnRow}>
                          <ActivityIndicator size="small" color="#FFFFFF" />
                          <Text style={[oneXStyles.greenPariBtnText, { marginLeft: 8 }]}>
                            ...
                          </Text>
                        </View>
                      ) : (
                        <Text style={oneXStyles.greenPariBtnText}>{t('coupon.betButton')}</Text>
                      )}
                    </Pressable>
                  </Animated.View>

                  {/* 3 Boutons bleus de pari instantané : 90 ₣ | 1 000 ₣ | 2 500 ₣ */}
                  <View style={oneXStyles.quickStakesRow}>
                    {ONEXBET_QUICK_STAKES.map((amt) => (
                      <TouchableOpacity
                        key={amt}
                        activeOpacity={0.82}
                        disabled={isPlacingBet}
                        onPress={() => handleQuickBetPress(amt)}
                        style={[
                          oneXStyles.quickStakeBtn,
                          { backgroundColor: palette.primaryBlue },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('coupon.betButton')} ${amt}`}
                      >
                        <Text style={oneXStyles.quickStakeBtnText}>
                          {formatOneXBetAmount(amt)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={[oneXStyles.quickStakeCaption, { color: palette.textSecondary }]}>
                    {t('coupon.quickBetHint')}
                  </Text>
                </>
              )}

              {betTab === 'Code promo' && (
                <>
                  <View
                    style={[
                      oneXStyles.promoInputBox,
                      {
                        backgroundColor: palette.recessedBg,
                        borderColor: betError ? palette.accentRed : 'transparent',
                      },
                    ]}
                  >
                    <TextInput
                      style={[
                        oneXStyles.promoInputText,
                        { color: palette.textPrimary },
                        Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                      ]}
                      placeholder={t('coupon.promoPlaceholder')}
                      placeholderTextColor={palette.textMuted}
                      value={promoCode}
                      onChangeText={onPromoCodeChange}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      returnKeyType="done"
                    />
                    {promoCode.length > 0 && (
                      <TouchableOpacity
                        onPress={() => onPromoCodeChange('')}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="close-circle" size={18} color={palette.textMuted} />
                      </TouchableOpacity>
                    )}
                  </View>

                  {betError ? (
                    <Text style={[oneXStyles.inlineErrorText, { color: palette.accentRed }]}>
                      {betError}
                    </Text>
                  ) : (
                    <Text style={[oneXStyles.tabHelperHint, { color: palette.textSecondary }]}>
                      {t('coupon.promoHint')}
                    </Text>
                  )}

                  <Animated.View style={{ transform: [{ scale: pariScaleAnim }], marginTop: 10 }}>
                    <Pressable
                      onPressIn={animatePariPressIn}
                      onPressOut={animatePariPressOut}
                      onPress={handleExpandedPariPress}
                      disabled={isPlacingBet}
                      style={[
                        oneXStyles.greenPariBtn,
                        {
                          backgroundColor: palette.accentGreen,
                          opacity: isPlacingBet ? 0.78 : 1,
                        },
                      ]}
                    >
                      {isPlacingBet ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={oneXStyles.greenPariBtnText}>Pari avec code promo</Text>
                      )}
                    </Pressable>
                  </Animated.View>
                </>
              )}

              {betTab === 'Cote de référence' && (
                <>
                  <View style={[oneXStyles.stakeBox, { backgroundColor: palette.recessedBg }]}>
                    <TouchableOpacity
                      activeOpacity={0.65}
                      onPress={() => handleStepRefOdd(-0.05)}
                      style={oneXStyles.stepperSideBtn}
                    >
                      <Text style={[oneXStyles.stepperMinusText, { color: palette.textSecondary }]}>
                        −
                      </Text>
                    </TouchableOpacity>

                    <View style={oneXStyles.stakeCenterStack}>
                      <TextInput
                        style={[
                          oneXStyles.stakeNumberInput,
                          { color: palette.textPrimary, minWidth: 90 },
                          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                        ]}
                        keyboardType="decimal-pad"
                        value={effectiveRefOddStr}
                        onChangeText={(txt) =>
                          onReferenceOddChange?.(txt.replace(/[^0-9.,]/g, ''))
                        }
                      />
                      <Text style={[oneXStyles.stakeLimitsText, { color: palette.textMuted }]}>
                        {`Cote actuelle : ${formatCleanOdds(totalOdds)}`}
                      </Text>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.65}
                      onPress={() => handleStepRefOdd(0.05)}
                      style={oneXStyles.stepperSideBtn}
                    >
                      <Text style={[oneXStyles.stepperPlusText, { color: palette.primaryBlue }]}>
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={[oneXStyles.tabHelperHint, { color: palette.textSecondary }]}>
                    {t('coupon.refOddHint')}
                  </Text>

                  <View style={[oneXStyles.payoutCenteredRow, { marginTop: 8 }]}>
                    <Text style={[oneXStyles.payoutLabelText, { color: palette.textSecondary }]}>
                      {`${t('common.stake')} : ${formatOneXBetAmount(stake)} · ${t('common.winnings')} : `}
                    </Text>
                    <Text style={[oneXStyles.payoutValueText, { color: palette.accentGreen }]}>
                      {formatOneXBetAmount(
                        Math.round(
                          stake *
                            (parseFloat(effectiveRefOddStr.replace(',', '.')) || parsedTotalOdds) *
                            100
                        ) / 100
                      )}
                    </Text>
                  </View>

                  <Animated.View style={{ transform: [{ scale: pariScaleAnim }] }}>
                    <Pressable
                      onPressIn={animatePariPressIn}
                      onPressOut={animatePariPressOut}
                      onPress={handleExpandedPariPress}
                      disabled={isPlacingBet}
                      style={[
                        oneXStyles.greenPariBtn,
                        {
                          backgroundColor: palette.accentGreen,
                          opacity: isPlacingBet ? 0.78 : 1,
                        },
                      ]}
                    >
                      {isPlacingBet ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={oneXStyles.greenPariBtnText}>{t('coupon.betButton')}</Text>
                      )}
                    </Pressable>
                  </Animated.View>
                </>
              )}
              </ScrollView>
            </Animated.View>
          )}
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
    ? '#D89228'
    : currentTheme.colors.primary || '#228BE6';

  const pariButtonBg = isMelbet
    ? '#D88D23'
    : currentTheme.colors.accentGreen || currentTheme.colors.primary || '#54962B';

  const sheetBg = isMelbet
    ? isDark
      ? '#2B3138'
      : '#FFFFFF'
    : isDark
      ? currentTheme.colors.cardBackground || '#2B3138'
      : '#FFFFFF';

  const recessedCardBg = isMelbet
    ? isDark
      ? '#20252B'
      : '#F3F5F8'
    : isDark
      ? '#20252B'
      : '#F1F5F9';

  const handleColor = isDark ? '#525A63' : '#CBD5E1';
  const textPrimary = isDark ? '#FFFFFF' : '#111827';
  const textSecondary = isDark ? '#8A949E' : '#64748B';
  const mutedGray = isDark ? '#7E8791' : '#64748B';

  const oddsDisplayColor =
    oddsTrend === 'up'
      ? '#4EAA25'
      : oddsTrend === 'down'
        ? '#E53935'
        : textPrimary;

  const oddsPolicyLabel =
    oddsPolicy === 'ask'
      ? 'Me demander de confirmer'
      : oddsPolicy === 'up'
        ? 'Accepter toute hausse'
        : 'Accepter tout changement';

  return (
    <View
      style={[
        styles.sheetContainer,
        {
          backgroundColor: sheetBg,
          borderTopColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)',
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onToggleExpand}
        style={styles.handleHitSlop}
      >
        <View style={[styles.handleBar, { backgroundColor: handleColor }]} />
      </TouchableOpacity>

      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onToggleExpand}
        style={[styles.summaryBox, { backgroundColor: recessedCardBg }]}
      >
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: textSecondary }]}>
            Événements
          </Text>
          <View style={styles.summaryEventsRight}>
            <BetLayersIcon size={14} color={accentColor} />
            <Text style={[styles.summaryEventsValue, { color: textPrimary }]}>
              {eventsCount}
            </Text>
          </View>
        </View>

        <View style={[styles.summaryRow, { marginTop: 6 }]}>
          <Text style={[styles.summaryLabel, { color: textSecondary }]}>
            Cote
          </Text>
          <View style={styles.summaryOddsRight}>
            {previousTotalOdds && oddsTrend !== 'stable' && (
              <Text style={[styles.previousOddsStrike, { color: textSecondary }]}>
                {formatCleanOdds(previousTotalOdds)}
              </Text>
            )}
            {oddsTrend !== 'stable' && (
              <Text style={[styles.oddsArrow, { color: oddsDisplayColor }]}>
                {oddsTrend === 'up' ? '▲' : '▼'}
              </Text>
            )}
            <Text style={[styles.summaryOddsValue, { color: oddsDisplayColor }]}>
              {formatCleanOdds(totalOdds)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {!isExpanded && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onPlaceBet}
          style={[styles.collapsedPariButton, { backgroundColor: pariButtonBg }]}
        >
          <Text style={styles.collapsedPariButtonText}>Pari</Text>
        </TouchableOpacity>
      )}

      {isExpanded && (
        <Animated.View style={{ opacity: expandAnim }}>
          <View style={styles.oddsChangeRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.oddsChangeTitle, { color: textPrimary }]}>
                Quand les cotes changent
              </Text>
              <Text style={[styles.oddsChangeSubtitle, { color: textSecondary }]}>
                {oddsPolicyLabel}
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleCycleOddsPolicy}
              style={styles.parametresButton}
            >
              <Text style={[styles.parametresText, { color: accentColor }]}>
                Paramètres
              </Text>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M9 6L15 12L9 18"
                  stroke={accentColor}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
          </View>

          <View style={[styles.segmentedTrack, { backgroundColor: recessedCardBg }]}>
            {(['Mise', 'Code promo', 'Cote de référence'] as const).map((tab) => {
              const active = betTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  activeOpacity={0.85}
                  onPress={() => onBetTabChange(tab)}
                  style={[
                    styles.segmentedTab,
                    active && { backgroundColor: pariButtonBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentedTabText,
                      {
                        color: active ? '#FFFFFF' : textSecondary,
                        fontWeight: active ? '600' : '500',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.soldeCard, { backgroundColor: recessedCardBg }]}>
            <View style={styles.soldeLeftRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onOpenDeposit}
                style={[styles.soldePlusCircle, { backgroundColor: pariButtonBg }]}
              >
                <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 5V19M5 12H19"
                    stroke="#FFFFFF"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                </Svg>
              </TouchableOpacity>
              <View>
                <Text style={[styles.soldeLabel, { color: textSecondary }]}>
                  Solde
                </Text>
                <Text style={[styles.soldeAmount, { color: textPrimary }]}>
                  {formatExactBalance(userBalance)} F
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onOpenDeposit}
              style={styles.changeAccountBtn}
            >
              <Text style={[styles.changeAccountText, { color: accentColor }]}>
                Changer de compte
              </Text>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M9 6L15 12L9 18"
                  stroke={accentColor}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
          </View>

          {betTab === 'Mise' ? (
            <View>
              <View style={styles.stakeAndPariRow}>
                <View style={[styles.stakeInputContainer, { backgroundColor: recessedCardBg }]}>
                  <TextInput
                    style={[
                      styles.stakeInput,
                      { color: textPrimary },
                      Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                    ]}
                    keyboardType="numeric"
                    value={stake > 0 ? String(stake) : ''}
                    placeholder="0"
                    placeholderTextColor={textSecondary}
                    onChangeText={(txt) => {
                      const num = parseInt(txt.replace(/[^0-9]/g, ''), 10);
                      onStakeChange(Number.isNaN(num) ? 0 : num);
                    }}
                  />
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => onStakeChange(Math.max(90, stake - 100))}
                    style={styles.inlineStepBtn}
                  >
                    <Text style={[styles.inlineStepMinusText, { color: mutedGray }]}>
                      —
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => onStakeChange(stake + 100)}
                    style={styles.inlineStepBtn}
                  >
                    <Text style={[styles.inlineStepPlusText, { color: accentColor }]}>
                      +
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={onPlaceBet}
                  style={[styles.sidePariButton, { backgroundColor: pariButtonBg }]}
                >
                  <Text style={styles.sidePariButtonText}>Pari</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.limitsText, { color: mutedGray }]}>
                90 F - 1 910 000 F
              </Text>
            </View>
          ) : (
            <View style={styles.stakeAndPariRow}>
              <View style={[styles.stakeInputContainer, { backgroundColor: recessedCardBg }]}>
                <TextInput
                  style={[
                    styles.stakeInput,
                    { color: textPrimary, fontSize: 14.5 },
                    Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                  ]}
                  placeholder={
                    betTab === 'Code promo'
                      ? 'Saisir le code promo'
                      : 'Cote de référence'
                  }
                  placeholderTextColor={textSecondary}
                  value={promoCode}
                  onChangeText={onPromoCodeChange}
                />
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={onPlaceBet}
                style={[styles.sidePariButton, { backgroundColor: pariButtonBg }]}
              >
                <Text style={styles.sidePariButtonText}>Pari</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.payoutInfoRow}>
            <Text style={[styles.payoutLabel, { color: isDark ? '#C8D0D8' : textSecondary }]}>
              Gains potentiels:{' '}
            </Text>
            <Text style={[styles.payoutValue, { color: accentColor }]}>
              {formatExactPayout(potentialPayout)} F
            </Text>
          </View>

          <View style={styles.advancebetRow}>
            <Text style={[styles.advancebetLabel, { color: isDark ? '#C8D0D8' : textSecondary }]}>
              Advancebet disponible: <Text style={{ color: textPrimary, fontWeight: '700' }}>—</Text>
            </Text>
            <TouchableOpacity activeOpacity={0.75} style={styles.demandeBtn}>
              <Text style={[styles.demandeText, { color: accentColor }]}>
                Demande
              </Text>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C15.3019 3 18.1885 4.77814 19.7545 7.42909M19.7545 7.42909V3M19.7545 7.42909H15.5"
                  stroke={accentColor}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </TouchableOpacity>
          </View>

          <View style={styles.quickBetsSection}>
            <Text style={[styles.quickBetsTitle, { color: textPrimary }]}>
              Paris rapides
            </Text>
            <Text style={[styles.quickBetsSubtitle, { color: textSecondary }]}>
              Choisissez un montant de mise pour placer un pari
            </Text>
            <View style={styles.quickBetsRow}>
              {[90, 1000, 5000].map((amt) => (
                <TouchableOpacity
                  key={amt}
                  activeOpacity={0.85}
                  onPress={() => onStakeChange(amt)}
                  style={[styles.quickBetBtn, { backgroundColor: pariButtonBg }]}
                >
                  <Text style={styles.quickBetBtnText}>
                    {formatExactBalance(amt)} F
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </Animated.View>
      )}
    </View>
  );
};

const oneXStyles = StyleSheet.create({
  outerSheet: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.12,
        shadowRadius: 14,
      },
      android: {
        elevation: 14,
      },
      default: {
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.12,
        shadowRadius: 14,
      },
    }),
  },
  handleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    paddingBottom: 6,
  },
  handleBar: {
    width: 36,
    height: 3.5,
    borderRadius: 2,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 11,
  },
  summaryLeftCol: {
    flex: 1,
    marginRight: 10,
  },
  countLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countText: {
    ...ONEXBET_NUM_STYLES.sheetEventCount,
    marginLeft: 6,
  },
  oddsLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 3,
  },
  oddsLabel: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13.5,
    fontWeight: '400',
  },
  prevOddsStrike: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    textDecorationLine: 'line-through',
    marginRight: 4,
  },
  oddsArrow: {
    fontSize: 10,
    fontWeight: '700',
    marginRight: 3,
  },
  oddsValue: {
    ...ONEXBET_NUM_STYLES.sheetTotalOdds,
  },
  policyLine: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12.5,
    fontWeight: '400',
    marginTop: 2.5,
  },
  policyValue: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontWeight: '600',
  },
  settingsSquareBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.06,
        shadowRadius: 5,
      },
      android: {
        elevation: 2,
      },
      default: {
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.06,
        shadowRadius: 5,
      },
    }),
  },
  whiteActionPanel: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  tabPill: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  tabPillText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12.5,
    letterSpacing: -0.1,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  balanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  smallGreenPlus: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  balanceAmountText: {
    ...ONEXBET_NUM_STYLES.sheetBalance,
  },
  advancebetRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  advancebetText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13.5,
    fontWeight: '500',
  },
  questionBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#8CA3BA',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 5,
  },
  questionBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 13,
  },
  stakeBox: {
    height: 54,
    borderRadius: 12,
    borderWidth: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  stepperSideBtn: {
    width: 44,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperMinusText: {
    fontSize: 22,
    fontWeight: '400',
    lineHeight: 24,
  },
  stepperPlusText: {
    fontSize: 22,
    fontWeight: '500',
    lineHeight: 24,
  },
  stakeCenterStack: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stakeInputLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stakeNumberInput: {
    ...ONEXBET_NUM_STYLES.stakeInput,
    textAlign: 'center',
    paddingVertical: 0,
    paddingHorizontal: 2,
    minWidth: 30,
    maxWidth: 148,
  },
  stakeCurrencyUnit: {
    ...ONEXBET_NUM_STYLES.stakeInput,
    marginLeft: 2,
  },
  stakeLimitsText: {
    ...ONEXBET_NUM_STYLES.stakeLimits,
    marginTop: 1,
  },
  inlineErrorText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 6,
  },
  payoutCenteredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 10,
  },
  payoutLabelText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13.5,
    fontWeight: '400',
  },
  payoutValueText: {
    ...ONEXBET_NUM_STYLES.sheetPotentialPayout,
  },
  greenPariBtn: {
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greenPariBtnText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  loadingBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickStakesRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  quickStakeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickStakeBtnText: {
    ...ONEXBET_NUM_STYLES.quickBetAmount,
    color: '#FFFFFF',
  },
  quickStakeCaption: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 11.5,
    fontWeight: '400',
    textAlign: 'center',
    marginTop: 8,
  },
  promoInputBox: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1.3,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  promoInputText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  tabHelperHint: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 8,
  },
});

const styles = StyleSheet.create({
  sheetContainer: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 14,
  },
  handleHitSlop: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 32,
    height: 4,
    borderRadius: 2,
    marginBottom: 8,
  },
  summaryBox: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 13.5,
    fontWeight: '400',
  },
  summaryEventsRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryEventsValue: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  summaryOddsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  previousOddsStrike: {
    fontSize: 12.5,
    textDecorationLine: 'line-through',
  },
  oddsArrow: {
    fontSize: 11,
    fontWeight: '700',
  },
  summaryOddsValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  collapsedPariButton: {
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedPariButtonText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
  },
  oddsChangeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 10,
  },
  oddsChangeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  oddsChangeSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  parametresButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  parametresText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  segmentedTrack: {
    flexDirection: 'row',
    height: 36,
    borderRadius: 8,
    padding: 2,
    overflow: 'hidden',
  },
  segmentedTab: {
    flex: 1,
    height: '100%',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentedTabText: {
    fontSize: 12.5,
  },
  soldeCard: {
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  soldeLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  soldePlusCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soldeLabel: {
    fontSize: 11.5,
    fontWeight: '400',
  },
  soldeAmount: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 1,
  },
  changeAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  changeAccountText: {
    fontSize: 13,
    fontWeight: '500',
  },
  stakeAndPariRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  stakeInputContainer: {
    flex: 1,
    minWidth: 0,
    height: 46,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  stakeInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 0,
  },
  inlineStepBtn: {
    paddingHorizontal: 8,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineStepMinusText: {
    fontSize: 20,
    fontWeight: '500',
    lineHeight: 22,
  },
  inlineStepPlusText: {
    fontSize: 20,
    fontWeight: '500',
    lineHeight: 22,
  },
  limitsText: {
    fontSize: 11.5,
    marginTop: 4,
    marginLeft: 2,
  },
  sidePariButton: {
    width: 112,
    height: 46,
    borderRadius: 10,
    marginLeft: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidePariButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  payoutInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  payoutLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  payoutValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  advancebetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  advancebetLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  demandeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  demandeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  quickBetsSection: {
    marginTop: 10,
  },
  quickBetsTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  quickBetsSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
    marginBottom: 8,
  },
  quickBetsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickBetBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBetBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default BetBottomSheet;
