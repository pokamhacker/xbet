import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Platform,
  StatusBar,
  Share,
  KeyboardAvoidingView,
  Pressable,
  Animated,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle } from 'react-native-svg';
import { useIsFocused } from '@react-navigation/native';
import { useResponsive } from '../utils/responsive';
import { getTopSafeInset, useSyncTopSafeAreaColor, useSyncModalTopSafeArea } from '../utils/systemTopBar';
import { useThemeStore } from '../store/themeStore';
import {
  getHeaderBgColor,
  getScreenBgColor,
  getStatusBarStyleForTheme,
} from '../theme/themes';
import { useBetStore } from '../store/useBetStore';
import { useCouponStore, computeTicketOdds, computeRawTicketOdds } from '../store/couponStore';
import { useAuthStore } from '../store/authStore';
import { BetSlip, MatchEvent } from '../types/bet';
import { formatCleanOdds } from '../utils/oddsFormatter';
import { EventCard, OddTrendDirection } from '../components/coupon/EventCard';
import { BetBottomSheet } from '../components/coupon/BetBottomSheet';
import { BetSuccessBottomSheet } from '../components/coupon/BetSuccessBottomSheet';
import {
  SaveCouponModal,
  ClearCouponConfirmModal,
} from '../components/coupon/SaveCouponModal';
import { CouponActionSheet } from '../components/coupon/CouponActionSheet';
import { EmptyCouponActions } from '../components/coupon/EmptyCouponActions';
import { LoadCouponModal } from '../components/coupon/LoadCouponModal';
import {
  OddsPolicyBottomSheet,
  AdvancebetInfoModal,
  DailyComboBottomSheet,
  EventSearchBottomSheet,
  DepositBottomSheet,
  OddsChangedConfirmModal,
} from '../components/coupon/CouponSettingsModals';
import {
  isOneXBetTheme,
  getOneXBetCouponPalette,
  formatOneXBetAmount,
  ONEXBET_MIN_STAKE,
  ONEXBET_MAX_STAKE,
  ONEXBET_FONT_FAMILY,
  triggerLightHaptic,
  triggerWarningHaptic,
} from '../components/coupon/oneXBetCouponTheme';
import {
  TrashBinIcon,
  CouponMenuDotsIcon,
} from '../components/common/CouponIcons';
import {
  createAppRefreshControl,
  useAppRefresh,
} from '../components/common/AppRefreshControl';
import { useTranslation } from '../store/languageStore';
import { BalanceEditorModal } from '../components/modals/BalanceEditorModal';

interface FeedbackToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'default' | 'success' | 'error';
}

export default function CouponScreen({ navigation }: any) {
  const { theme, currentTheme: rawCurrentTheme, currentBrand } = useThemeStore();
  const { t, translateType } = useTranslation();
  const currentTheme = rawCurrentTheme || theme;
  const isOneXBet = isOneXBetTheme(currentTheme, currentBrand);
  const oneXPalette = useMemo(
    () => getOneXBetCouponPalette(currentTheme),
    [currentTheme]
  );

  const { balance, deposit, withdraw, setBalance, coupons } = useBetStore();
  const { currentUser } = useAuthStore();
  const isFocused = useIsFocused();
  const {
    insets,
    topSafeInset,
    bottomSafeInset,
    bottomTabBarHeight,
    horizontalPadding,
    isNarrowPhone,
    isProMaxPhone,
    contentContainerStyle,
    modalSheetStyle,
  } = useResponsive();
  const { refreshing, onRefresh } = useAppRefresh();

  const {
    activeEvents,
    currentSelections: storeSelections,
    ticketType,
    setTicketType,
    stake,
    setStake,
    oddsPolicy,
    setOddsPolicy,
    isLoadSheetVisible,
    setLoadSheetVisible,
    isBetSheetVisible,
    setBetSheetVisible,
    addEvent,
    removeEvent,
    restoreEvent,
    clearCoupon,
    loadByCode,
    loadByCodeAsync,
    loadDailyAccumulator,
    placeBet,
    saveCouponCode,
    saveCouponCodeAsync,
    getPotentialPayout,
  } = useCouponStore();

  // Liste active garantie
  const currentSelections = useMemo(() => {
    return storeSelections && storeSelections.length > 0
      ? storeSelections
      : activeEvents || [];
  }, [storeSelections, activeEvents]);

  const hasSelections = currentSelections.length > 0;
  const potentialPayout = getPotentialPayout();

  // État d'expansion du BottomSheet amovible
  const [localIsExpanded, setLocalIsExpanded] = useState(false);
  const isExpanded = localIsExpanded || isBetSheetVisible;
  const setIsExpanded = useCallback(
    (val: boolean) => {
      setLocalIsExpanded(val);
      setBetSheetVisible(val);
    },
    [setBetSheetVisible]
  );

  // Modales & Menus
  const [showTicketTypeMenu, setShowTicketTypeMenu] = useState(false);
  const [show3DotsMenu, setShow3DotsMenu] = useState(false);
  const [isSaveModalVisible, setIsSaveModalVisible] = useState(false);
  const [isClearConfirmVisible, setIsClearConfirmVisible] = useState(false);
  const [savedCouponCode, setSavedCouponCode] = useState('');
  const [isBoosterDismissed, setIsBoosterDismissed] = useState(false);

  // Modales exclusives 1xBet
  const [placedSuccessCoupon, setPlacedSuccessCoupon] = useState<BetSlip | null>(null);
  const [showBetSuccessSheet, setShowBetSuccessSheet] = useState(false);
  const [showOddsPolicySheet, setShowOddsPolicySheet] = useState(false);
  const [showAdvancebetModal, setShowAdvancebetModal] = useState(false);
  const [showDailyComboSheet, setShowDailyComboSheet] = useState(false);
  const [showEventSearchSheet, setShowEventSearchSheet] = useState(false);
  const [pendingOddsConfirm, setPendingOddsConfirm] = useState<{
    previousOdds: string;
    currentOdds: string;
    stakeOverride?: number;
  } | null>(null);

  // Panneau de Pari (3 Onglets) : Mise | Code promo | Cote de référence
  const [betTab, setBetTab] = useState<'Mise' | 'Code promo' | 'Cote de référence'>('Mise');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [referenceOddInput, setReferenceOddInput] = useState('');
  const [isPlacingBet, setIsPlacingBet] = useState(false);
  const [betError, setBetError] = useState<string | null>(null);

  // Modale Recharger Compte (non-1xBet + partagée état)
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('50000');

  // Toast de retour visuel élégant (1xBet)
  const [toast, setToast] = useState<FeedbackToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;

  const showToast = useCallback(
    (nextToast: FeedbackToastState, durationMs = 3200) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast(nextToast);
      toastOpacity.setValue(0);
      Animated.timing(toastOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
      toastTimerRef.current = setTimeout(() => {
        Animated.timing(toastOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }).start(() => setToast(null));
      }, durationMs);
    },
    [toastOpacity]
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Réinitialise l'erreur dès que l'utilisateur modifie la mise, l'onglet ou les sélections
  useEffect(() => {
    setBetError(null);
  }, [stake, betTab, promoCodeInput, currentSelections.length]);

  // Réaffiche le Booster de Combiné si l'utilisateur vide puis regarnit le coupon (thèmes non-1xBet)
  useEffect(() => {
    if (!hasSelections) {
      setIsBoosterDismissed(false);
      setLocalIsExpanded(false);
    }
  }, [hasSelections]);

  // Suivi dynamique temps réel des variations de cotes
  const [liveEventOdds, setLiveEventOdds] = useState<
    Record<string, { odd: number; trend: OddTrendDirection }>
  >({});
  const [totalOddsTrend, setTotalOddsTrend] = useState<OddTrendDirection>('stable');
  const [previousTotalOddsStr, setPreviousTotalOddsStr] = useState<string | null>(null);
  const tickStepRef = useRef<number>(0);

  // Synchronise les cotes de base dès que la liste des sélections change
  useEffect(() => {
    if (!hasSelections) {
      setLiveEventOdds({});
      setTotalOddsTrend('stable');
      setPreviousTotalOddsStr(null);
      return;
    }
    setLiveEventOdds((prev) => {
      const next: Record<string, { odd: number; trend: OddTrendDirection }> = {};
      currentSelections.forEach((ev) => {
        if (prev[ev.id]) {
          next[ev.id] = prev[ev.id];
        } else {
          next[ev.id] = { odd: Number(ev.odd) || 1.5, trend: 'stable' };
        }
      });
      return next;
    });
  }, [hasSelections, currentSelections]);

  const effectiveTicketType: 'Simple' | 'Combiné' | 'Système' = useMemo(() => {
    if (currentSelections.length <= 1) return 'Simple';
    if (ticketType === 'Système' && currentSelections.length >= 3) return 'Système';
    if (ticketType === 'Simple') return 'Combiné';
    return ticketType;
  }, [currentSelections.length, ticketType]);

  const effectiveRawTotalOdds = useMemo(() => {
    if (!hasSelections) return 1;
    return computeRawTicketOdds(
      currentSelections,
      effectiveTicketType,
      (ev) => liveEventOdds[ev.id]?.odd ?? (Number(ev.odd) || 1)
    );
  }, [hasSelections, currentSelections, liveEventOdds, effectiveTicketType]);

  const effectiveTotalOdds = useMemo(() => {
    if (!hasSelections) return 1;
    return Math.floor((effectiveRawTotalOdds + 1e-12) * 1000) / 1000;
  }, [hasSelections, effectiveRawTotalOdds]);

  // Conserver les cotes officielles stables et exactes pour tous les thèmes (sans dérive aléatoire artificielle
  // ni flèches ▲/▼ bloquées sur les cotes FIFA / Football exactes).
  useEffect(() => {
    if (!hasSelections) {
      setLiveEventOdds({});
      setPreviousTotalOddsStr(null);
      setTotalOddsTrend('stable');
      return;
    }
    setLiveEventOdds((prev) => {
      let changed = false;
      const next: Record<string, { odd: number; trend: OddTrendDirection }> = {};
      currentSelections.forEach((ev) => {
        const officialOdd = Number(ev.odd) || 1;
        if (!prev[ev.id] || prev[ev.id].odd !== officialOdd || prev[ev.id].trend !== 'stable') {
          changed = true;
        }
        next[ev.id] = { odd: officialOdd, trend: 'stable' };
      });
      if (!changed && Object.keys(prev).length === currentSelections.length) {
        return prev;
      }
      return next;
    });
    setPreviousTotalOddsStr(null);
    setTotalOddsTrend('stable');
  }, [hasSelections, currentSelections]);

  // Formatage de la cote globale pour l'affichage
  const totalOddsDisplay = useMemo(() => {
    if (!hasSelections) return '1';
    return formatCleanOdds(effectiveTotalOdds);
  }, [hasSelections, effectiveTotalOdds]);

  const effectivePotentialPayout = useMemo(() => {
    if (!hasSelections) return potentialPayout;
    return Math.round((stake || 0) * effectiveRawTotalOdds * 100) / 100;
  }, [hasSelections, stake, effectiveRawTotalOdds, potentialPayout]);

  // Solde utilisateur actuel (synchronisé betStore <-> authStore)
  const userBalance = typeof balance === 'number' ? balance : (currentUser?.balance ?? 0);

  // Calcul Advancebet réaliste à partir des coupons en cours
  const { pendingBetsCount, advancebetAvailable } = useMemo(() => {
    const pending = (coupons || []).filter(
      (c) => c.status === 'Accepté' || c.status === 'En cours'
    );
    const totalPendingPotential = pending.reduce(
      (sum, c) => sum + (Number(c.potentialPayout) || 0),
      0
    );
    const avail =
      pending.length > 0
        ? Math.min(250000, Math.round(totalPendingPotential * 0.1))
        : 0;
    return {
      pendingBetsCount: pending.length,
      advancebetAvailable: avail,
    };
  }, [coupons]);

  // ---------------------------------------------------------------------------
  // HANDLERS
  // ---------------------------------------------------------------------------

  // Suppression d'un événement avec option Annuler (Undo) sur 1xBet
  const handleRemoveEvent = useCallback(
    (eventId: string) => {
      const removedIndex = currentSelections.findIndex((e) => e.id === eventId);
      const removedEvent: MatchEvent | undefined =
        removedIndex >= 0 ? currentSelections[removedIndex] : undefined;

      removeEvent(eventId);

      if (isOneXBet && removedEvent) {
        showToast(
          {
            message: 'Événement retiré du coupon',
            actionLabel: 'Annuler',
            onAction: () => {
              triggerLightHaptic();
              restoreEvent(removedEvent, removedIndex);
              setToast(null);
            },
          },
          3800
        );
      }
    },
    [currentSelections, removeEvent, isOneXBet, showToast, restoreEvent]
  );

  // Partage natif du coupon (publié sur le backend partagé pour tous les utilisateurs)
  const handleShareCoupon = async () => {
    const savedRes = await saveCouponCodeAsync();
    const code = savedRes.code || savedCouponCode || '1TSTV';
    setSavedCouponCode(code);
    const shareMessage = `Voici mon code de coupon de pari : ${code}. Chargez-le dans l'application pour jouer ensemble !`;
    try {
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(code);
        if (isOneXBet) {
          showToast({
            message: `Code coupon ${code} copié pour le partage !`,
            tone: 'success',
          });
        } else {
          setIsSaveModalVisible(true);
        }
      } else {
        await Share.share({ message: shareMessage });
      }
    } catch {
      setIsSaveModalVisible(true);
    }
  };

  // Sauvegarder le coupon de pari (publication sur le serveur partagé + affichage modale)
  const handleSaveCoupon = async () => {
    setShow3DotsMenu(false);
    setIsExpanded(false);
    const savedRes = await saveCouponCodeAsync();
    if (savedRes.code) {
      setSavedCouponCode(savedRes.code);
      setIsSaveModalVisible(true);
    } else if (isOneXBet) {
      showToast({
        message: 'Aucun événement dans le coupon à enregistrer.',
        tone: 'error',
      });
    } else {
      Alert.alert('Erreur', 'Aucun événement dans le coupon à enregistrer.');
    }
  };

  // Vider immédiatement le coupon
  const handleClearAll = () => {
    clearCoupon();
    setShow3DotsMenu(false);
    setIsExpanded(false);
  };

  // Exécution réelle du placement de pari
  const executePlaceBet = useCallback(
    (stakeOverride?: number) => {
      if (betTab === 'Code promo' && !stakeOverride) {
        if (!promoCodeInput.trim()) {
          if (isOneXBet) {
            triggerWarningHaptic();
            setBetError('Veuillez saisir un code promo valide.');
          } else {
            Alert.alert('Code promo requis', 'Veuillez saisir un code promo valide.');
          }
          return;
        }
      }

      const targetStake = stakeOverride !== undefined ? stakeOverride : stake;
      const isPromoMode = betTab === 'Code promo' && stakeOverride === undefined;

      if (!isPromoMode && isOneXBet) {
        if (!Number.isFinite(targetStake) || targetStake < ONEXBET_MIN_STAKE) {
          triggerWarningHaptic();
          setBetError(
            `Mise minimale autorisée : ${formatOneXBetAmount(ONEXBET_MIN_STAKE)}`
          );
          return;
        }
        if (targetStake > ONEXBET_MAX_STAKE) {
          triggerWarningHaptic();
          setBetError(
            `Mise maximale autorisée : ${formatOneXBetAmount(ONEXBET_MAX_STAKE)}`
          );
          return;
        }
        if (targetStake > userBalance) {
          triggerWarningHaptic();
          setBetError('Solde insuffisant. Veuillez recharger votre compte.');
          return;
        }
      }

      const parsedRefOdd =
        betTab === 'Cote de référence' && referenceOddInput.trim()
          ? parseFloat(referenceOddInput.replace(',', '.'))
          : undefined;
      const finalOddsToUse =
        parsedRefOdd && Number.isFinite(parsedRefOdd) && parsedRefOdd > 1
          ? parsedRefOdd
          : effectiveRawTotalOdds;

      if (isOneXBet) {
        setIsPlacingBet(true);
        setBetError(null);
        setTimeout(() => {
          const result = placeBet({
            stakeOverride: targetStake,
            totalOddsOverride: finalOddsToUse,
            promoCode: isPromoMode ? promoCodeInput.trim() : undefined,
            referenceOdd: parsedRefOdd,
            ticketTypeOverride: effectiveTicketType,
            minStake: ONEXBET_MIN_STAKE,
            maxStake: ONEXBET_MAX_STAKE,
          });
          setIsPlacingBet(false);

          if (result.success) {
            setIsExpanded(false);
            setPromoCodeInput('');
            setReferenceOddInput('');
            setPlacedSuccessCoupon(result.placedCoupon || null);
            setShowBetSuccessSheet(true);
          } else {
            triggerWarningHaptic();
            setBetError(result.message);
          }
        }, 240);
        return;
      }

      const result = placeBet({
        stakeOverride: targetStake,
        totalOddsOverride: finalOddsToUse,
        promoCode: isPromoMode ? promoCodeInput.trim() : undefined,
        ticketTypeOverride: effectiveTicketType,
      });
      if (result.success) {
        setIsExpanded(false);
        Alert.alert('Pari Enregistré !', result.message, [
          {
            text: "Consulter dans l'historique",
            onPress: () => {
              if (result.newCouponId) {
                navigation.navigate('BetDetailTicket', { couponId: result.newCouponId });
              } else {
                navigation.navigate('Historique');
              }
            },
          },
          { text: 'OK' },
        ]);
      } else {
        Alert.alert('Impossible de placer le pari', result.message);
      }
    },
    [
      betTab,
      promoCodeInput,
      stake,
      isOneXBet,
      userBalance,
      referenceOddInput,
      effectiveRawTotalOdds,
      placeBet,
      effectiveTicketType,
      setIsExpanded,
      navigation,
    ]
  );

  // Valider et placer le pari (vérifie la politique de changement de cote si 'ask')
  const handleConfirmBet = useCallback(() => {
    if (
      isOneXBet &&
      oddsPolicy === 'ask' &&
      totalOddsTrend === 'down' &&
      previousTotalOddsStr
    ) {
      setPendingOddsConfirm({
        previousOdds: previousTotalOddsStr,
        currentOdds: totalOddsDisplay,
      });
      return;
    }
    executePlaceBet();
  }, [
    isOneXBet,
    oddsPolicy,
    totalOddsTrend,
    previousTotalOddsStr,
    totalOddsDisplay,
    executePlaceBet,
  ]);

  // Pari instantané depuis les 3 boutons bleus (90 ₣, 1 000 ₣, 2 500 ₣)
  const handleInstantBet = useCallback(
    (amount: number) => {
      setStake(amount);
      if (
        isOneXBet &&
        oddsPolicy === 'ask' &&
        totalOddsTrend === 'down' &&
        previousTotalOddsStr
      ) {
        setPendingOddsConfirm({
          previousOdds: previousTotalOddsStr,
          currentOdds: totalOddsDisplay,
          stakeOverride: amount,
        });
        return;
      }
      executePlaceBet(amount);
    },
    [
      setStake,
      isOneXBet,
      oddsPolicy,
      totalOddsTrend,
      previousTotalOddsStr,
      totalOddsDisplay,
      executePlaceBet,
    ]
  );

  // Charger le coupon par code via LoadCouponModal (supporte les codes partagés entre utilisateurs)
  const handleLoadCouponByCode = async (code: string) => {
    const res = await loadByCodeAsync(code.trim().toUpperCase());
    if (res.success) {
      setLoadSheetVisible(false);
      if (isOneXBet) {
        showToast({
          message: res.message,
          tone: 'success',
        });
      } else {
        Alert.alert('Coupon chargé !', res.message);
      }
    } else if (!isOneXBet) {
      Alert.alert('Erreur', res.message || 'Code de coupon invalide.');
    }
    return res;
  };

  // Recharger le compte (non-1xBet legacy modal)
  const handleDepositLegacy = () => {
    const val = parseFloat(depositAmount);
    if (!isNaN(val) && val > 0) {
      deposit(val);
      setShowDepositModal(false);
      Alert.alert(
        'Dépôt effectué !',
        `Votre solde a été crédité de ${val.toLocaleString('fr-FR')} ₣.`
      );
    }
  };

  const handleDepositOneX = (amount: number) => {
    deposit(amount);
    showToast({
      message: `Solde crédité de +${formatOneXBetAmount(amount)}`,
      tone: 'success',
    });
  };

  const handleWithdrawOneX = (amount: number) => {
    withdraw(amount);
    showToast({
      message: `Solde réduit de −${formatOneXBetAmount(amount)}`,
      tone: 'default',
    });
  };

  const handleSetBalanceOneX = (amount: number) => {
    setBalance(amount);
    showToast({
      message: `Nouveau solde : ${formatOneXBetAmount(amount)}`,
      tone: 'success',
    });
  };

  // ---------------------------------------------------------------------------
  // COULEURS & THÉMATISATION MULTI-MARQUES
  // ---------------------------------------------------------------------------
  const isDark = Boolean(currentTheme.isDark);
  const themeName = String(
    currentTheme?.name || currentTheme?.key || currentBrand || '1xbet'
  ).toLowerCase();
  const isMelbet = themeName.includes('melbet');
  const isBlack = themeName.includes('black');

  const rawScreenBg = getScreenBgColor(currentTheme);
  const rawHeaderBg = getHeaderBgColor(currentTheme);
  const screenBg = isOneXBet
    ? oneXPalette.screenBg
    : isMelbet && isDark && !isBlack
      ? '#21262C'
      : rawScreenBg;
  const headerBg = isOneXBet
    ? oneXPalette.headerBg
    : isMelbet && isDark && !isBlack
      ? '#21262C'
      : hasSelections && isDark
        ? screenBg
        : rawHeaderBg;
  const statusBarStyle = getStatusBarStyleForTheme(currentTheme, headerBg);
  useSyncTopSafeAreaColor(headerBg, statusBarStyle === 'light-content');
  useSyncModalTopSafeArea(
    Boolean(showTicketTypeMenu || (!isOneXBet && showDepositModal)),
    headerBg,
    isDark ? 0.56 : 0.44
  );

  const textPrimary = isOneXBet
    ? oneXPalette.textPrimary
    : currentTheme.textPrimary || (isDark ? '#FFFFFF' : '#00325E');
  const textSecondary = isOneXBet
    ? oneXPalette.textSecondary
    : currentTheme.textSecondary || (isDark ? '#8FA2B6' : '#6E849B');

  const headerSelectorColor = isOneXBet
    ? oneXPalette.headerTitle
    : isDark
      ? '#9BA3AE'
      : '#557089';
  const headerIconsColor = isOneXBet
    ? oneXPalette.headerIcon
    : isDark
      ? '#7E8791'
      : '#557089';
  const boosterAccentColor = isMelbet
    ? '#D89228'
    : (currentTheme as any).accent || currentTheme.primary || '#D89228';

  const eligibleBoosterCount = currentSelections.filter(
    (ev) => (Number(ev.odd) || 0) >= 1.2
  ).length;
  const neededForBoosterBonus = Math.max(0, 4 - eligibleBoosterCount);

  const effectiveTicketLabel = translateType(effectiveTicketType);

  const activeEventIds = useMemo(
    () => currentSelections.map((ev) => ev.id),
    [currentSelections]
  );

  return (
    <View style={[styles.safeArea, { backgroundColor: screenBg }]}>
      <StatusBar
        animated
        barStyle={statusBarStyle}
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <View
          style={[
            styles.mainContainer,
            {
              backgroundColor: screenBg,
              paddingBottom: bottomTabBarHeight,
            },
          ]}
        >
          {/* ================================================================= */}
          {/* 1. BARRE SUPÉRIEURE (HEADER)                                      */}
          {/* ================================================================= */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: headerBg,
                borderBottomWidth: isOneXBet && !oneXPalette.isDark ? StyleSheet.hairlineWidth : 0,
                borderBottomColor: oneXPalette.cardBorder,
                paddingTop: topSafeInset,
                paddingHorizontal: isNarrowPhone ? 12 : isProMaxPhone ? 18 : 16,
                height: (isNarrowPhone ? 42 : 44) + topSafeInset,
              },
            ]}
          >
            {hasSelections ? (
              <>
                <View
                  style={[styles.headerCenterTitleWrap, { top: topSafeInset }]}
                  pointerEvents="box-none"
                >
                  <TouchableOpacity
                    style={styles.ticketTypeDropdown}
                    onPress={() => {
                      triggerLightHaptic();
                      setShowTicketTypeMenu(true);
                    }}
                    activeOpacity={0.7}
                    accessibilityLabel="Choisir le type de pari"
                    accessibilityRole="button"
                  >
                    <Text
                      style={[
                        styles.ticketTypeDropdownText,
                        isOneXBet && styles.oneXHeaderSelectorText,
                        { color: headerSelectorColor },
                      ]}
                    >
                      {effectiveTicketLabel}
                    </Text>
                    <Ionicons
                      name="chevron-down"
                      size={isOneXBet ? 16 : 15}
                      color={headerSelectorColor}
                      style={{ marginLeft: 5, marginTop: 1 }}
                    />
                  </TouchableOpacity>
                </View>

                <View style={{ width: 44 }} />

                <View style={[styles.headerRightActions, isOneXBet && { gap: 20 }]}>
                  <TouchableOpacity
                    onPress={() => {
                      triggerLightHaptic();
                      setIsClearConfirmVisible(true);
                    }}
                    style={styles.headerActionBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    activeOpacity={0.7}
                    accessibilityLabel="Vider le coupon"
                  >
                    <TrashBinIcon
                      size={22}
                      color={headerIconsColor}
                      cutoutColor={headerBg}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.headerActionBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    onPress={() => {
                      triggerLightHaptic();
                      setIsExpanded(false);
                      setShow3DotsMenu(true);
                    }}
                    accessibilityLabel="Options du coupon"
                    activeOpacity={0.7}
                  >
                    <CouponMenuDotsIcon
                      size={22}
                      color={headerIconsColor}
                    />
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <View style={styles.emptyHeaderContainer}>
                <Text
                  style={[
                    styles.emptyHeaderTitle,
                    isOneXBet && styles.oneXEmptyHeaderTitle,
                    {
                      color: isOneXBet
                        ? oneXPalette.headerTitle
                        : isDark
                          ? currentTheme?.textPrimary || '#FFFFFF'
                          : currentTheme?.primary || currentTheme?.colors?.primary || '#376996',
                    },
                  ]}
                >
                  {t('coupon.title')}
                </Text>
              </View>
            )}
          </View>

          {/* ================================================================= */}
          {/* 2. CONTENU PRINCIPAL (SCROLLVIEW)                                 */}
          {/* ================================================================= */}
          <ScrollView
            style={{ flex: 1, width: '100%' }}
            contentContainerStyle={[
              styles.contentScrollView,
              styles.scrollContent,
              contentContainerStyle,
              hasSelections && {
                paddingBottom: isOneXBet ? 18 : isExpanded ? 460 : 145,
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={createAppRefreshControl({
              refreshing,
              onRefresh,
              theme: currentTheme,
              progressViewOffset: 15,
            })}
          >
            {!hasSelections ? (
              <View style={{ paddingHorizontal: horizontalPadding }}>
                <EmptyCouponActions
                  navigation={navigation}
                  numericBalance={userBalance}
                  userBalance={
                    typeof userBalance === 'number'
                      ? `${Math.round(userBalance)} F`
                      : `${userBalance} F`
                  }
                  onDeposit={() => setShowDepositModal(true)}
                  onSearch={() => {
                    if (isOneXBet) {
                      setShowEventSearchSheet(true);
                    } else {
                      navigation.navigate('Populaire');
                    }
                  }}
                  onCombine={() => {
                    if (isOneXBet) {
                      setShowDailyComboSheet(true);
                    } else {
                      Alert.alert(
                        'Pari combiné du jour 🚀',
                        'Charger le combiné exclusif boosté (Cote : 4.01) ?',
                        [
                          { text: 'Annuler', style: 'cancel' },
                          { text: 'Charger', onPress: () => loadByCode('LR5CP') },
                        ]
                      );
                    }
                  }}
                  onCreateCoupon={() => navigation.navigate('StudioCreation')}
                  onLoadCoupon={() => setLoadSheetVisible(true)}
                />
              </View>
            ) : (
              <View
                style={[
                  styles.activeListContainer,
                  isOneXBet && { paddingTop: 10 },
                ]}
              >
                {/* Booster de Combiné : uniquement sur thèmes non-1xBet */}
                {!isOneXBet && currentSelections.length > 1 && !isBoosterDismissed && (
                  <View
                    style={[
                      styles.boosterCard,
                      {
                        backgroundColor: isBlack
                          ? currentTheme.cardBackground || '#0D0E12'
                          : isDark
                            ? '#262C33'
                            : '#FFFFFF',
                        borderColor: boosterAccentColor,
                      },
                    ]}
                  >
                    <View style={styles.boosterHeaderRow}>
                      <View style={styles.boosterTitleGroup}>
                        <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z"
                            fill={boosterAccentColor}
                            stroke={boosterAccentColor}
                            strokeWidth={1.2}
                            strokeLinejoin="round"
                          />
                        </Svg>
                        <Text
                          style={[
                            styles.boosterTitleText,
                            { color: isDark ? '#E2E6EA' : '#1E242B' },
                          ]}
                        >
                          Booster de Combiné
                        </Text>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() =>
                            Alert.alert(
                              'Booster de Combiné',
                              'Ajoutez au moins 4 sélections avec une cote supérieure ou égale à 1.2 pour recevoir un bonus sur la cote totale de votre combiné.'
                            )
                          }
                          style={{ marginLeft: 6 }}
                        >
                          <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                            <Circle
                              cx="12"
                              cy="12"
                              r="9.5"
                              stroke="#7E8791"
                              strokeWidth={1.8}
                            />
                            <Path
                              d="M12 11V16.5"
                              stroke="#7E8791"
                              strokeWidth={1.8}
                              strokeLinecap="round"
                            />
                            <Circle cx="12" cy="7.8" r="1.1" fill="#7E8791" />
                          </Svg>
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setIsBoosterDismissed(true)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M5 5L19 19M19 5L5 19"
                            stroke={boosterAccentColor}
                            strokeWidth={2.2}
                            strokeLinecap="round"
                          />
                        </Svg>
                      </TouchableOpacity>
                    </View>

                    {neededForBoosterBonus > 0 ? (
                      <Text style={styles.boosterBodyText}>
                        Ajoutez plus de sélections avec une cote supérieure ou égale à 1.2 pour bénéficier du bonus. Nombre de sélections que vous devez ajouter : {neededForBoosterBonus}
                      </Text>
                    ) : (
                      <View style={styles.boosterActiveOddsRow}>
                        <Text style={styles.boosterActiveLabel}>Cote</Text>
                        <Text
                          style={[
                            styles.boosterActiveValue,
                            { color: isDark ? '#FFFFFF' : '#1E242B' },
                          ]}
                        >
                          1.03
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                {currentSelections.map((event) => {
                  const liveInfo = liveEventOdds[event.id];
                  return (
                    <EventCard
                      key={event.id}
                      event={event}
                      liveOdd={liveInfo?.odd}
                      oddTrend={liveInfo?.trend || 'stable'}
                      onRemove={handleRemoveEvent}
                      theme={currentTheme}
                    />
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Toast flottant de retour visuel (Undo suppression / Succès / Erreur) sur 1xBet */}
          {isOneXBet && toast && (
            <Animated.View
              style={[
                styles.toastContainer,
                {
                  opacity: toastOpacity,
                  backgroundColor:
                    toast.tone === 'error'
                      ? oneXPalette.accentRed
                      : toast.tone === 'success'
                        ? oneXPalette.accentGreen
                        : oneXPalette.toastBg,
                },
              ]}
            >
              <Text style={[styles.toastText, { color: oneXPalette.toastText }]} numberOfLines={2}>
                {toast.message}
              </Text>
              {toast.actionLabel && toast.onAction ? (
                <TouchableOpacity
                  onPress={toast.onAction}
                  activeOpacity={0.75}
                  style={styles.toastActionBtn}
                >
                  <Text style={styles.toastActionText}>{toast.actionLabel}</Text>
                </TouchableOpacity>
              ) : null}
            </Animated.View>
          )}

          {/* ================================================================= */}
          {/* 3. PANNEAU DE MISE INFÉRIEUR (BetBottomSheet AMOVIBLE)            */}
          {/* ================================================================= */}
          {hasSelections && (
            <BetBottomSheet
              eventsCount={currentSelections.length}
              totalOdds={totalOddsDisplay}
              stake={stake}
              onStakeChange={setStake}
              userBalance={userBalance}
              potentialPayout={effectivePotentialPayout}
              isExpanded={isExpanded}
              onToggleExpand={() => setIsExpanded(!isExpanded)}
              onPlaceBet={handleConfirmBet}
              onInstantBet={handleInstantBet}
              onOpenDeposit={() => setShowDepositModal(true)}
              onOpenOddsSettings={() => setShowOddsPolicySheet(true)}
              onOpenAdvancebet={() => setShowAdvancebetModal(true)}
              betTab={betTab}
              onBetTabChange={setBetTab}
              promoCode={promoCodeInput}
              onPromoCodeChange={setPromoCodeInput}
              referenceOdd={referenceOddInput}
              onReferenceOddChange={setReferenceOddInput}
              oddsPolicy={oddsPolicy}
              onOddsPolicyChange={setOddsPolicy}
              oddsTrend={totalOddsTrend}
              previousTotalOdds={previousTotalOddsStr}
              isPlacingBet={isPlacingBet}
              betError={betError}
              theme={currentTheme}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      {/* ===================================================================== */}
      {/* 4. MODALE TYPE DE TICKET (1xBet Bottom Sheet / Autres Dropdown)       */}
      {/* ===================================================================== */}
      <Modal
        visible={showTicketTypeMenu}
        transparent
        animationType={isOneXBet ? 'slide' : 'fade'}
        onRequestClose={() => setShowTicketTypeMenu(false)}
        statusBarTranslucent
      >
        {isOneXBet ? (
          <Pressable
            style={[styles.oneXSheetBackdrop, { backgroundColor: oneXPalette.backdrop }]}
            onPress={() => setShowTicketTypeMenu(false)}
          >
            <Pressable
              style={[
                styles.oneXTicketSheet,
                modalSheetStyle,
                {
                  backgroundColor: oneXPalette.sheetBodyBg,
                  paddingBottom: Math.max(20, bottomSafeInset + 14),
                },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.oneXHandleWrap}>
                <View style={[styles.oneXHandle, { backgroundColor: oneXPalette.sheetHandle }]} />
              </View>
              <Text style={[styles.oneXTicketSheetTitle, { color: oneXPalette.textPrimary }]}>
                {t('coupon.betTypeTitle')}
              </Text>

              {(['Simple', 'Combiné', 'Système'] as const).map((type) => {
                const isSelected = effectiveTicketType === type;
                const isDisabled =
                  (type === 'Combiné' && currentSelections.length < 2) ||
                  (type === 'Système' && currentSelections.length < 3);
                const label = translateType(type);
                const subtitle =
                  type === 'Simple'
                    ? 'Pari sur une seule sélection'
                    : type === 'Combiné'
                      ? currentSelections.length < 2
                        ? 'Ajoutez au moins 2 événements'
                        : 'Toutes les sélections doivent gagner'
                      : currentSelections.length < 3
                        ? 'Ajoutez au moins 3 événements'
                        : 'Combinaisons multiples (Système 2/N)';

                return (
                  <TouchableOpacity
                    key={type}
                    disabled={isDisabled}
                    style={[
                      styles.oneXTicketRow,
                      {
                        backgroundColor: isSelected
                          ? oneXPalette.softBlueBg
                          : oneXPalette.recessedBg,
                        borderColor: isSelected ? oneXPalette.primaryBlue : 'transparent',
                        opacity: isDisabled ? 0.52 : 1,
                      },
                    ]}
                    onPress={() => {
                      triggerLightHaptic();
                      setTicketType(type);
                      setShowTicketTypeMenu(false);
                    }}
                    activeOpacity={0.78}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.oneXTicketRowTitle,
                          {
                            color: isSelected
                              ? oneXPalette.primaryBlue
                              : oneXPalette.textPrimary,
                          },
                        ]}
                      >
                        {label}
                      </Text>
                      <Text
                        style={[
                          styles.oneXTicketRowSub,
                          { color: oneXPalette.textSecondary },
                        ]}
                      >
                        {subtitle}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.oneXRadioOuter,
                        {
                          borderColor: isSelected
                            ? oneXPalette.primaryBlue
                            : oneXPalette.textMuted,
                        },
                      ]}
                    >
                      {isSelected && (
                        <View
                          style={[
                            styles.oneXRadioInner,
                            { backgroundColor: oneXPalette.primaryBlue },
                          ]}
                        />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </Pressable>
          </Pressable>
        ) : (
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setShowTicketTypeMenu(false)}
          >
            <View
              style={[
                styles.dropdownMenuCard,
                {
                  backgroundColor: currentTheme.cardBackground || theme.cardBackground,
                  borderColor: currentTheme.border || theme.border,
                },
              ]}
            >
              <Text style={[styles.dropdownHeaderTitle, { color: textSecondary }]}>
                {t('coupon.betTypeTitle').toUpperCase()}
              </Text>

              {(['Simple', 'Combiné', 'Système'] as const).map((type) => {
                const isSelected = ticketType === type;
                const label = type === 'Simple' ? 'Pari simple' : type;
                const subtitle =
                  type === 'Simple'
                    ? 'Pari portant sur un événement unique'
                    : type === 'Combiné'
                      ? 'Plusieurs sélections dépendantes'
                      : 'Combinaisons multiples de sélections';

                return (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.dropdownMenuItem,
                      isSelected && {
                        backgroundColor:
                          currentTheme.primarySoft || (isDark ? '#2A2E39' : '#EFF6FF'),
                      },
                    ]}
                    onPress={() => {
                      setTicketType(type);
                      setShowTicketTypeMenu(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.dropdownItemTitle,
                          { color: isSelected ? currentTheme.primary : textPrimary },
                          isSelected && { fontWeight: '700' },
                        ]}
                      >
                        {label}
                      </Text>
                      <Text style={[styles.dropdownItemSubtitle, { color: textSecondary }]}>
                        {subtitle}
                      </Text>
                    </View>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={currentTheme.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </TouchableOpacity>
        )}
      </Modal>

      {/* ===================================================================== */}
      {/* 5. MENU ACTIONS 3 POINTS (Bottom Sheet - Choisissez une action)       */}
      {/* ===================================================================== */}
      <CouponActionSheet
        visible={show3DotsMenu}
        onClose={() => setShow3DotsMenu(false)}
        onSaveCoupon={handleSaveCoupon}
        onLoadCoupon={() => setLoadSheetVisible(true)}
        onCreateCoupon={() => navigation.navigate('StudioCreation')}
        onShareCoupon={handleShareCoupon}
        theme={currentTheme}
      />

      {/* ===================================================================== */}
      {/* 6. MODALE MODIFIER LE SOLDE (Ajouter / Réduire / Fixer)               */}
      {/* ===================================================================== */}
      {isOneXBet ? (
        <DepositBottomSheet
          visible={showDepositModal}
          currentBalance={userBalance}
          onClose={() => setShowDepositModal(false)}
          onDeposit={handleDepositOneX}
          onWithdraw={handleWithdrawOneX}
          onSetBalance={handleSetBalanceOneX}
        />
      ) : (
        <BalanceEditorModal
          visible={showDepositModal}
          currentBalance={userBalance}
          onClose={() => setShowDepositModal(false)}
          onAdd={(val) => {
            deposit(val);
            Alert.alert('Solde augmenté', `Votre solde a été crédité de +${val.toLocaleString('fr-FR')} ₣.`);
          }}
          onSubtract={(val) => {
            withdraw(val);
            Alert.alert('Solde réduit', `Votre solde a été réduit de −${val.toLocaleString('fr-FR')} ₣.`);
          }}
          onSetBalance={(val) => {
            setBalance(val);
            Alert.alert('Solde mis à jour', `Votre nouveau solde est de ${val.toLocaleString('fr-FR')} ₣.`);
          }}
        />
      )}

      {/* ===================================================================== */}
      {/* 7. MODALE DE SUCCÈS DE PARI 1xBet (« Pari placé avec succès ! »)      */}
      {/* ===================================================================== */}
      {isOneXBet && (
        <BetSuccessBottomSheet
          visible={showBetSuccessSheet}
          coupon={placedSuccessCoupon}
          onClose={() => setShowBetSuccessSheet(false)}
          onGoToHistory={(coupon) => {
            setShowBetSuccessSheet(false);
            if (coupon?.id) {
              navigation.navigate('Historique');
            } else {
              navigation.navigate('Historique');
            }
          }}
          onShared={(msg) => showToast({ message: msg, tone: 'success' })}
        />
      )}

      {/* ===================================================================== */}
      {/* 8. MODALES HELPERS 1xBET (Politique cote, Advancebet, Combiné, Search) */}
      {/* ===================================================================== */}
      {isOneXBet && (
        <>
          <OddsPolicyBottomSheet
            visible={showOddsPolicySheet}
            policy={oddsPolicy}
            onSelect={(p) => {
              setOddsPolicy(p);
              showToast({ message: 'Préférence de changement de cote enregistrée.' });
            }}
            onClose={() => setShowOddsPolicySheet(false)}
          />

          <AdvancebetInfoModal
            visible={showAdvancebetModal}
            availableAmount={advancebetAvailable}
            pendingCount={pendingBetsCount}
            onClose={() => setShowAdvancebetModal(false)}
          />

          <DailyComboBottomSheet
            visible={showDailyComboSheet}
            onClose={() => setShowDailyComboSheet(false)}
            onLoadCombo={(events) => {
              const res = loadDailyAccumulator(events);
              showToast({
                message: `Combiné du jour ajouté (${res.count} événements · cote ${formatCleanOdds(res.totalOdds)})`,
                tone: 'success',
              });
            }}
          />

          <EventSearchBottomSheet
            visible={showEventSearchSheet}
            onClose={() => setShowEventSearchSheet(false)}
            onAddEvent={(ev) => {
              addEvent(ev);
              showToast({
                message: `${ev.homeTeam.name} vs ${ev.awayTeam.name} ajouté au coupon`,
              });
            }}
            activeEventIds={activeEventIds}
          />

          <OddsChangedConfirmModal
            visible={Boolean(pendingOddsConfirm)}
            previousOdds={pendingOddsConfirm?.previousOdds || ''}
            currentOdds={pendingOddsConfirm?.currentOdds || ''}
            onCancel={() => setPendingOddsConfirm(null)}
            onConfirm={() => {
              const override = pendingOddsConfirm?.stakeOverride;
              setPendingOddsConfirm(null);
              executePlaceBet(override);
            }}
          />
        </>
      )}

      {/* ===================================================================== */}
      {/* 9. MODALES SAUVEGARDE / SUPPRESSION / CHARGEMENT                      */}
      {/* ===================================================================== */}
      <SaveCouponModal
        visible={isSaveModalVisible}
        couponCode={savedCouponCode}
        onClose={() => setIsSaveModalVisible(false)}
      />

      <ClearCouponConfirmModal
        visible={isClearConfirmVisible}
        onCancel={() => setIsClearConfirmVisible(false)}
        onConfirm={() => {
          setIsClearConfirmVisible(false);
          handleClearAll();
        }}
      />

      <LoadCouponModal
        visible={isLoadSheetVisible}
        onClose={() => setLoadSheetVisible(false)}
        onLoadCoupon={handleLoadCouponByCode}
      />
    </View>
  );
}

export { CouponScreen };

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  mainContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    paddingHorizontal: 0,
    justifyContent: 'space-between',
  },
  contentScrollView: {
    flexGrow: 1,
    width: '100%',
    paddingBottom: 24,
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 0,
    zIndex: 5,
  },
  headerCenterTitleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ticketTypeDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  ticketTypeDropdownText: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  oneXHeaderSelectorText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 16.5,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  headerActionBtn: {
    padding: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHeaderContainer: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHeaderTitle: {
    fontSize: 16.5,
    fontWeight: '500',
    letterSpacing: -0.15,
  },
  oneXEmptyHeaderTitle: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 16.5,
    fontWeight: '500',
    letterSpacing: -0.15,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  activeListContainer: {
    paddingTop: 4,
  },
  toastContainer: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 6,
  },
  toastText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
  },
  toastActionBtn: {
    marginLeft: 12,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  toastActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  boosterCard: {
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#D89228',
    borderRadius: 12,
    backgroundColor: '#262C33',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  boosterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  boosterTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  boosterTitleText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#E2E6EA',
    marginLeft: 6,
  },
  boosterBodyText: {
    fontSize: 12,
    lineHeight: 16,
    color: '#7E8791',
    fontWeight: '400',
    marginTop: 6,
  },
  boosterActiveOddsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  boosterActiveLabel: {
    fontSize: 13.5,
    color: '#8A949E',
    fontWeight: '400',
  },
  boosterActiveValue: {
    fontSize: 14.5,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  oneXSheetBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  oneXTicketSheet: {
    width: '100%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  oneXHandleWrap: {
    alignItems: 'center',
    paddingBottom: 12,
  },
  oneXHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  oneXTicketSheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 14,
  },
  oneXTicketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 8,
  },
  oneXTicketRowTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  oneXTicketRowSub: {
    fontSize: 12.5,
  },
  oneXRadioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  oneXRadioInner: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  dropdownMenuCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
      default: {},
    }),
  },
  dropdownHeaderTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    paddingHorizontal: 18,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  dropdownItemTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  dropdownItemSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetHeaderTitle: {
    fontSize: 16.5,
    fontWeight: '700',
  },
  tabSectionHint: {
    fontSize: 13,
    marginBottom: 8,
  },
  promoTextInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  stakeInputContainer: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  depositCard: {
    width: '100%',
    maxWidth: 330,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  quickStakePillRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 8,
  },
  quickStakePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickStakePillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748B',
  },
  depositBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  depositCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  depositCancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  depositSubmitBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  depositSubmitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
