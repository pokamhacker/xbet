import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
  Animated,
  Platform,
  Share,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { BetSlip } from '../../types/bet';
import { useThemeStore } from '../../store/themeStore';
import { getHeaderBgColor } from '../../theme/themes';
import { useSyncModalTopSafeArea } from '../../utils/systemTopBar';
import { useResponsive } from '../../utils/responsive';
import { useTranslation } from '../../store/languageStore';
import { formatCleanOdds } from '../../utils/oddsFormatter';
import {
  DiagonalCouponTicketIcon,
  ForwardShareArrowIcon,
} from '../common/CouponIcons';
import {
  getOneXBetCouponPalette,
  formatOneXBetAmount,
  ONEXBET_FONT_FAMILY,
  ONEXBET_NUM_STYLES,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from './oneXBetCouponTheme';

export interface BetSuccessBottomSheetProps {
  visible: boolean;
  coupon: BetSlip | null;
  onClose: () => void;
  onGoToHistory: (coupon: BetSlip | null) => void;
  onShared?: (message: string) => void;
}

/**
 * Bottom Sheet 1xBet de confirmation « Pari placé avec succès ! »
 * Reproduction fidèle à la Capture 3 & Vidéo 00:12-00:13.
 */
export const BetSuccessBottomSheet: React.FC<BetSuccessBottomSheetProps> = ({
  visible,
  coupon,
  onClose,
  onGoToHistory,
  onShared,
}) => {
  const { currentTheme } = useThemeStore();
  const { t, translateType } = useTranslation();
  const { modalSheetStyle, bottomSafeInset, isShortPhone, isNarrowPhone } = useResponsive();
  const palette = getOneXBetCouponPalette(currentTheme);
  useSyncModalTopSafeArea(
    visible && Boolean(coupon),
    getHeaderBgColor(currentTheme),
    currentTheme?.isDark ? 0.56 : 0.44
  );

  const slideAnim = useRef(new Animated.Value(60)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      triggerSuccessHaptic();
      slideAnim.setValue(60);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, slideAnim, opacityAnim]);

  if (!coupon) return null;

  const ticketNumber = coupon.ticketNumber || coupon.id || '92516831517';
  const typeLabel = translateType(coupon.type).toUpperCase();
  const totalOddsStr = formatCleanOdds(coupon.totalOdds);
  const stakeStr = formatOneXBetAmount(coupon.stake);
  const potentialPayoutStr = formatOneXBetAmount(coupon.potentialPayout);

  const handleShare = async () => {
    triggerLightHaptic();
    const shareText = `Pari ${typeLabel} N° ${ticketNumber} — Cote : ${totalOddsStr} | Mise : ${stakeStr} | Gains potentiels : ${potentialPayoutStr}${coupon.shareCode ? ` (Code : ${coupon.shareCode})` : ''}`;
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(shareText);
        onShared?.('Détails du coupon copiés dans le presse-papiers !');
      } else {
        await Share.share({ message: shareText });
      }
    } catch {
      try {
        await Clipboard.setStringAsync(shareText);
        onShared?.('Détails du coupon copiés !');
      } catch {
        // noop
      }
    }
  };

  const bottomPadding = Math.max(isShortPhone ? 18 : 22, bottomSafeInset + 14);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        style={[styles.backdrop, { backgroundColor: palette.backdrop }]}
        onPress={onClose}
      >
        <Animated.View
          style={[
            styles.sheetWrapper,
            modalSheetStyle,
            {
              opacity: opacityAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <Pressable
            style={[
              styles.sheetCard,
              {
                backgroundColor: palette.sheetBodyBg,
                paddingBottom: bottomPadding,
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Poignée supérieure centrée */}
            <View style={styles.handleWrap}>
              <View style={[styles.handleBar, { backgroundColor: palette.sheetHandle }]} />
            </View>

            {/* Titre principal */}
            <Text
              style={[
                styles.successTitle,
                {
                  color: palette.textPrimary,
                  fontSize: isNarrowPhone ? 18.5 : 21,
                  marginBottom: isShortPhone ? 14 : 20,
                },
              ]}
              maxFontSizeMultiplier={1.15}
            >
              {t('coupon.betPlacedSuccess')}
            </Text>

            {/* Ligne Ticket Type + Numéro à gauche | Bouton Partager à droite */}
            <View style={styles.ticketMetaRow}>
              <View style={styles.ticketMetaLeft}>
                <View style={styles.ticketIconWrap}>
                  <DiagonalCouponTicketIcon size={20} color={palette.headerIcon} />
                </View>
                <View>
                  <Text style={[styles.ticketTypeText, { color: palette.headerTitle }]}>
                    {typeLabel}
                  </Text>
                  <Text style={[styles.ticketNumberText, { color: palette.textSecondary }]}>
                    N° {ticketNumber}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleShare}
                style={[styles.sharePillBtn, { backgroundColor: palette.softBlueBg }]}
                accessibilityRole="button"
                accessibilityLabel={t('common.share')}
              >
                <ForwardShareArrowIcon size={16} color={palette.softBlueText} />
                <Text style={[styles.sharePillText, { color: palette.softBlueText }]}>
                  {t('common.share')}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Carte grise récapitulative : Cotes / Montant de la mise / Gains potentiels */}
            <View style={[styles.metricsCard, { backgroundColor: palette.recessedBg }]}>
              <View style={styles.metricRow}>
                <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>
                  {t('common.odds')}
                </Text>
                <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                  {totalOddsStr}
                </Text>
              </View>

              <View style={[styles.metricRow, { marginTop: 12 }]}>
                <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>
                  {t('common.stakeAmount')}
                </Text>
                <Text style={[styles.metricValue, { color: palette.textPrimary }]}>
                  {stakeStr}
                </Text>
              </View>

              <View style={[styles.metricRow, { marginTop: 12 }]}>
                <Text style={[styles.metricLabel, { color: palette.textSecondary }]}>
                  {t('common.potentialWinnings')}
                </Text>
                <Text style={[styles.metricValue, { color: palette.accentGreen }]}>
                  {potentialPayoutStr}
                </Text>
              </View>
            </View>

            {/* Boutons inférieurs côte à côte : Historique | Continuer */}
            <View style={styles.footerButtonsRow}>
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => {
                  triggerLightHaptic();
                  onGoToHistory(coupon);
                }}
                style={[styles.secondaryBtn, { backgroundColor: palette.softBlueBg }]}
                accessibilityRole="button"
                accessibilityLabel={t('nav.history')}
              >
                <Text style={[styles.secondaryBtnText, { color: palette.softBlueText }]}>
                  {t('nav.history')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  triggerLightHaptic();
                  onClose();
                }}
                style={[styles.primaryBtn, { backgroundColor: palette.primaryBlue }]}
                accessibilityRole="button"
                accessibilityLabel={t('common.continue')}
              >
                <Text style={styles.primaryBtnText}>{t('common.continue')}</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    zIndex: 99999,
  },
  sheetWrapper: {
    width: '100%',
  },
  sheetCard: {
    width: '100%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.16,
        shadowRadius: 16,
      },
      android: {
        elevation: 16,
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.16,
        shadowRadius: 16,
      },
    }),
  },
  handleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  successTitle: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 20,
    letterSpacing: -0.3,
  },
  ticketMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  ticketMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  ticketIconWrap: {
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketTypeText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  ticketNumberText: {
    ...ONEXBET_NUM_STYLES.successTicketNumber,
    marginTop: 1,
  },
  sharePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 6,
  },
  sharePillText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14,
    fontWeight: '600',
  },
  metricsCard: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    marginBottom: 18,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricLabel: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14,
    fontWeight: '400',
  },
  metricValue: {
    ...ONEXBET_NUM_STYLES.successMetricValue,
  },
  footerButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 15.5,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
  },
});

export default BetSuccessBottomSheet;
