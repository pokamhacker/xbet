import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BetSlip, BetStatus, MatchEvent } from '../types/bet';
import { Colors } from '../theme/theme';
import { getHeaderBgColor } from '../theme/themes';
import { useBetStore } from '../store/useBetStore';
import { useThemeStore } from '../stores/themeStore';
import { useResponsive } from '../utils/responsive';
import { getTopSafeInset, useSyncModalTopSafeArea } from '../utils/systemTopBar';
import {
  adaptEventResultToPrediction,
  ensureTwoHalvesScoreFormat,
} from '../utils/scoreAdapter';
import { formatCleanOdds } from '../utils/oddsFormatter';
import { estimateFifaExactScoreOdd } from '../utils/fifaCombineGenerator';
import {
  isYahtzeeEvent,
  ALL_YAHTZEE_OPTIONS,
} from '../utils/yahtzeeEngine';
import {
  isIndianPokerEvent,
  ALL_INDIAN_POKER_OPTIONS,
} from '../utils/indianPokerEngine';
import { HalfDigitInput } from './common/HalfDigitInput';
import { ScoreNumericKeypad } from './common/ScoreNumericKeypad';

type HalfFieldKey = 'ht1Home' | 'ht1Away' | 'ht2Home' | 'ht2Away';

const HALF_FIELD_LABELS: Record<HalfFieldKey, string> = {
  ht1Home: '1ère MT • Dom.',
  ht1Away: '1ère MT • Ext.',
  ht2Home: '2ème MT • Dom.',
  ht2Away: '2ème MT • Ext.',
};

interface ScoreEditorModalProps {
  visible: boolean;
  coupon: BetSlip | null;
  targetEventId?: string | null;
  onClose: () => void;
}

interface EventHalfScoreState {
  ht1Home: string;
  ht1Away: string;
  ht2Home: string;
  ht2Away: string;
  status: BetStatus;
  prediction: string;
  odd: string;
}

function parseEditableOdd(raw: string, fallback?: number): number | undefined {
  const normalized = String(raw || '')
    .replace(',', '.')
    .replace(/[^0-9.]/g, '');
  const parsed = parseFloat(normalized);
  if (Number.isFinite(parsed) && parsed >= 1.01) {
    return Math.round(parsed * 1000) / 1000;
  }
  return typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 1.01
    ? fallback
    : undefined;
}

function isFifaLikeEvent(e: MatchEvent): boolean {
  const s = String(e.sport || '').toLowerCase();
  const l = String(e.league || '').toLowerCase();
  return (
    Boolean((e as any).isFifa) ||
    s.includes('fifa') ||
    s.includes('fc 2') ||
    l.includes('fifa') ||
    l.includes('fc 2') ||
    l.includes('rush') ||
    l.includes('volta')
  );
}

function isPokerEventCheck(e: MatchEvent): boolean {
  if (isIndianPokerEvent(e) || isYahtzeeEvent(e)) return false;
  const s = String(e.sport || '').toUpperCase();
  const l = String(e.league || '').toUpperCase();
  return e.gameCategory === 'poker' || s.includes('POKER') || l.includes('POKER');
}

function isNonHalfScoreGame(e: MatchEvent): boolean {
  return isIndianPokerEvent(e) || isYahtzeeEvent(e) || isPokerEventCheck(e);
}

function isBonusOnlyEvent(e: MatchEvent): boolean {
  const s = String(e.sport || '').toUpperCase();
  const l = String(e.league || '').toUpperCase();
  const h = typeof e.homeTeam === 'string' ? e.homeTeam : e.homeTeam?.name || '';
  return s === 'BONUS' || l === 'BONUS' || h.toUpperCase() === 'BONUS';
}

function resolveInitialEventStatus(e: MatchEvent): BetStatus {
  const raw = String(e.status || 'Accepté').toLowerCase();
  if (raw === 'gain' || raw === 'payé' || raw === 'gagné' || raw === 'gagne' || raw === 'paid') {
    return 'Gain';
  }
  if (raw === 'perdu' || raw === 'perte' || raw === 'lost') {
    return 'Perdu';
  }
  return 'Accepté';
}

function buildInitialEventStates(
  coupon: BetSlip | null
): { [id: string]: EventHalfScoreState } {
  const map: { [id: string]: EventHalfScoreState } = {};
  if (!coupon || !coupon.events) return map;

  coupon.events.forEach((e: MatchEvent, idx: number) => {
    const evKey = e.id || `ev-${idx}`;
    const initialStatus = resolveInitialEventStatus(e);
    const isWin = initialStatus === 'Gain';

    const complete = ensureTwoHalvesScoreFormat({
      event: e,
      rawScoreFinal: (e as any).scoreFinal || e.actualScore,
      rawScoreDetail: (e as any).scoreDetail || e.halftimeScore,
      isWin: initialStatus === 'Perdu' ? false : isWin || true,
    });

    map[evKey] = {
      ht1Home: String(complete.ht1Home),
      ht1Away: String(complete.ht1Away),
      ht2Home: String(complete.ht2Home),
      ht2Away: String(complete.ht2Away),
      status: initialStatus,
      prediction: String(e.prediction || '1X2. V1'),
      odd: formatCleanOdds(Number(e.odd) || 1.5),
    };
  });

  return map;
}

export const ScoreEditorModal: React.FC<ScoreEditorModalProps> = ({
  visible,
  coupon,
  targetEventId = null,
  onClose,
}) => {
  const { currentTheme } = useThemeStore();
  const { updateEventScore, validateCouponWithResult } = useBetStore();
  const { isTablet, isDesktop, font, moderateScale, insets, modalSheetStyle } = useResponsive();
  useSyncModalTopSafeArea(
    Boolean(visible && coupon),
    getHeaderBgColor(currentTheme),
    currentTheme?.isDark ? 0.56 : 0.44
  );

  const [eventStates, setEventStates] = useState<{
    [id: string]: EventHalfScoreState;
  }>(() => buildInitialEventStates(coupon));
  const [showAllEvents, setShowAllEvents] = useState<boolean>(!targetEventId);

  const [activeField, setActiveField] = useState<{
    eventId: string;
    field: HalfFieldKey;
  } | null>(null);
  const replaceNextRef = useRef(true);

  const wasVisibleRef = useRef(false);
  const lastCouponIdRef = useRef<string | null>(null);
  const lastTargetEventRef = useRef<string | null>(null);

  useEffect(() => {
    const currentId = coupon?.id ? String(coupon.id) : null;
    if (visible && coupon) {
      if (
        !wasVisibleRef.current ||
        lastCouponIdRef.current !== currentId ||
        lastTargetEventRef.current !== (targetEventId || null)
      ) {
        const initStates = buildInitialEventStates(coupon);
        setEventStates(initStates);
        setShowAllEvents(!targetEventId);

        if (targetEventId) {
          const targetObj = coupon.events.find(
            (ev, i) => (ev.id || `ev-${i}`) === targetEventId || ev.id === targetEventId
          );
          if (targetObj && !isNonHalfScoreGame(targetObj)) {
            setActiveField({ eventId: targetEventId, field: 'ht1Home' });
            replaceNextRef.current = true;
          } else {
            setActiveField(null);
          }
        } else {
          const firstNonSpecial = coupon.events.findIndex(
            (ev) => !isBonusOnlyEvent(ev) && !isNonHalfScoreGame(ev)
          );
          if (firstNonSpecial >= 0) {
            const firstEv = coupon.events[firstNonSpecial];
            const firstKey = firstEv.id || `ev-${firstNonSpecial}`;
            setActiveField({ eventId: firstKey, field: 'ht1Home' });
            replaceNextRef.current = true;
          } else {
            setActiveField(null);
          }
        }
        lastCouponIdRef.current = currentId;
        lastTargetEventRef.current = targetEventId || null;
      }
      wasVisibleRef.current = true;
    } else if (!visible) {
      wasVisibleRef.current = false;
    }
  }, [visible, coupon, targetEventId]);

  if (!visible || !coupon) return null;

  const isBonusOrPokerEvent = (e: MatchEvent): boolean => isBonusOnlyEvent(e);

  const computeFormattedFromHalves = (st: EventHalfScoreState) => {
    const h1 = Math.max(0, parseInt(st.ht1Home, 10) || 0);
    const a1 = Math.max(0, parseInt(st.ht1Away, 10) || 0);
    const h2 = Math.max(0, parseInt(st.ht2Home, 10) || 0);
    const a2 = Math.max(0, parseInt(st.ht2Away, 10) || 0);
    const totalH = h1 + h2;
    const totalA = a1 + a2;
    return {
      h1,
      a1,
      h2,
      a2,
      totalH,
      totalA,
      scoreFinal: `${totalH}:${totalA}`,
      scoreDetail: `${totalH}:${totalA} (${h1}:${a1},${h2}:${a2})`,
    };
  };

  const handlePredictionChange = (eventId: string, text: string) => {
    setEventStates((prev) => {
      const current = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: 'Gain' as BetStatus,
        prediction: text,
        odd: '1.5',
      };
      return {
        ...prev,
        [eventId]: {
          ...current,
          prediction: text,
        },
      };
    });
  };

  const handleOddChange = (eventId: string, text: string) => {
    const clean = text.replace(',', '.').replace(/[^0-9.]/g, '');
    // Autoriser un seul point décimal
    const parts = clean.split('.');
    const sanitized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : clean;
    setEventStates((prev) => {
      const current = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: 'Gain' as BetStatus,
        prediction: '1X2. V1',
        odd: sanitized,
      };
      return {
        ...prev,
        [eventId]: {
          ...current,
          odd: sanitized,
        },
      };
    });
  };

  const handleSelectPredictionPreset = (
    eventId: string,
    presetPrediction: string,
    suggestedOdd?: string
  ) => {
    setActiveField(null);
    setEventStates((prev) => {
      const current = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: 'Gain' as BetStatus,
        prediction: presetPrediction,
        odd: suggestedOdd || '1.5',
      };
      return {
        ...prev,
        [eventId]: {
          ...current,
          prediction: presetPrediction,
          ...(suggestedOdd ? { odd: suggestedOdd } : {}),
        },
      };
    });
  };

  const handleHalfFieldChange = (
    eventId: string,
    field: HalfFieldKey,
    text: string
  ) => {
    const clean = text.replace(/[^0-9]/g, '').slice(0, 2);
    replaceNextRef.current = false;
    setEventStates((prev) => {
      const current = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: 'Gain' as BetStatus,
        prediction: '1X2. V1',
        odd: '1.5',
      };
      return {
        ...prev,
        [eventId]: {
          ...current,
          [field]: clean,
        },
      };
    });
  };

  const handleFocusHalfField = (eventId: string, field: HalfFieldKey) => {
    setActiveField({ eventId, field });
    replaceNextRef.current = true;
  };

  const handleKeypadDigit = (digit: string) => {
    if (!activeField) return;
    const { eventId, field } = activeField;
    setEventStates((prev) => {
      const current = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: 'Gain' as BetStatus,
        prediction: '1X2. V1',
        odd: '1.5',
      };
      const curVal = String(current[field] || '');
      const nextVal = replaceNextRef.current
        ? digit
        : (curVal + digit).replace(/[^0-9]/g, '').slice(0, 2);
      replaceNextRef.current = false;
      return {
        ...prev,
        [eventId]: {
          ...current,
          [field]: nextVal,
        },
      };
    });
  };

  const handleKeypadBackspace = () => {
    if (!activeField) return;
    const { eventId, field } = activeField;
    replaceNextRef.current = false;
    setEventStates((prev) => {
      const current = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: 'Gain' as BetStatus,
        prediction: '1X2. V1',
        odd: '1.5',
      };
      const curVal = String(current[field] || '');
      const nextVal = curVal.length > 0 ? curVal.slice(0, -1) : '';
      return {
        ...prev,
        [eventId]: {
          ...current,
          [field]: nextVal,
        },
      };
    });
  };

  const adjustHalfField = (
    eventId: string,
    field: HalfFieldKey,
    delta: number
  ) => {
    replaceNextRef.current = false;
    setActiveField({ eventId, field });
    setEventStates((prev) => {
      const current = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: 'Gain' as BetStatus,
        prediction: '1X2. V1',
        odd: '1.5',
      };
      const curNum = parseInt(current[field], 10) || 0;
      const nextNum = Math.max(0, Math.min(99, curNum + delta));
      return {
        ...prev,
        [eventId]: {
          ...current,
          [field]: String(nextNum),
        },
      };
    });
  };

  const handleStatusChange = (eventId: string, newStatus: BetStatus) => {
    const targetEv = coupon.events.find(
      (e, idx) => (e.id || `ev-${idx}`) === eventId || e.id === eventId
    );
    setEventStates((prev) => {
      const cur = prev[eventId] || {
        ht1Home: '1',
        ht1Away: '0',
        ht2Home: '1',
        ht2Away: '0',
        status: newStatus,
        prediction: String(targetEv?.prediction || '1X2. V1'),
        odd: formatCleanOdds(Number(targetEv?.odd) || 1.5),
      };
      if (targetEv && !isPokerEventCheck(targetEv) && (newStatus === 'Gain' || newStatus === 'Perdu')) {
        const isWin = newStatus === 'Gain';
        const effectiveEv: MatchEvent = {
          ...targetEv,
          prediction: cur.prediction?.trim() || targetEv.prediction,
        };
        const adapted = adaptEventResultToPrediction(effectiveEv, isWin);
        const complete = ensureTwoHalvesScoreFormat({
          event: effectiveEv,
          rawScoreFinal: adapted.actualScore,
          rawScoreDetail: adapted.halftimeScore,
          isWin,
        });
        return {
          ...prev,
          [eventId]: {
            ...cur,
            ht1Home: String(complete.ht1Home),
            ht1Away: String(complete.ht1Away),
            ht2Home: String(complete.ht2Home),
            ht2Away: String(complete.ht2Away),
            status: newStatus,
          },
        };
      }
      return {
        ...prev,
        [eventId]: { ...cur, status: newStatus },
      };
    });
  };

  const handleSaveSingleEvent = (ev: MatchEvent, evKey: string, closeAfter: boolean = true) => {
    const st = eventStates[evKey] || (ev.id ? eventStates[ev.id] : undefined);
    if (!st) return;
    const formatted = computeFormattedFromHalves(st);
    const nextPred = st.prediction?.trim() || ev.prediction;
    const nextOdd = parseEditableOdd(st.odd, ev.odd);
    updateEventScore(
      coupon.id,
      ev.id || evKey,
      formatted.scoreFinal,
      st.status,
      formatted.scoreDetail,
      nextPred,
      nextOdd
    );
    if (closeAfter) {
      onClose();
    }
  };

  const handleAutoAdaptScores = (isWin: boolean = true) => {
    const newStates: { [id: string]: EventHalfScoreState } = { ...eventStates };
    coupon.events.forEach((e, idx) => {
      const evKey = e.id || `ev-${idx}`;
      if (targetEventId && !showAllEvents && evKey !== targetEventId && e.id !== targetEventId) {
        return;
      }
      const prevSt = newStates[evKey];
      const effectiveEv: MatchEvent = {
        ...e,
        prediction: prevSt?.prediction?.trim() || e.prediction,
      };
      const adapted = adaptEventResultToPrediction(effectiveEv, isWin);
      const complete = ensureTwoHalvesScoreFormat({
        event: effectiveEv,
        rawScoreFinal: adapted.actualScore,
        rawScoreDetail: adapted.halftimeScore,
        isWin,
      });
      newStates[evKey] = {
        ht1Home: String(complete.ht1Home),
        ht1Away: String(complete.ht1Away),
        ht2Home: String(complete.ht2Home),
        ht2Away: String(complete.ht2Away),
        status: isWin ? 'Gain' : 'Perdu',
        prediction: prevSt?.prediction ?? String(e.prediction || '1X2. V1'),
        odd: prevSt?.odd ?? formatCleanOdds(Number(e.odd) || 1.5),
      };
    });
    setEventStates(newStates);
  };

  const handleValidateCouponWithEnteredHalves = (isWin: boolean) => {
    if (targetEventId && !showAllEvents) {
      const idx = coupon.events.findIndex(
        (ev, i) => (ev.id || `ev-${i}`) === targetEventId || ev.id === targetEventId
      );
      if (idx >= 0) {
        const ev = coupon.events[idx];
        const evKey = ev.id || `ev-${idx}`;
        const st = eventStates[evKey] || {
          ht1Home: '1',
          ht1Away: '0',
          ht2Home: '1',
          ht2Away: '0',
          status: (isWin ? 'Gain' : 'Perdu') as BetStatus,
          prediction: String(ev.prediction || '1X2. V1'),
          odd: formatCleanOdds(Number(ev.odd) || 1.5),
        };
        const formatted = computeFormattedFromHalves(st);
        updateEventScore(
          coupon.id,
          ev.id || evKey,
          formatted.scoreFinal,
          isWin ? 'Gain' : 'Perdu',
          formatted.scoreDetail,
          st.prediction?.trim() || ev.prediction,
          parseEditableOdd(st.odd, ev.odd)
        );
        onClose();
        return;
      }
    }

    const customScores: {
      [eventId: string]: {
        scoreFinal: string;
        halftimeScore: string;
        prediction?: string;
        odd?: number;
      };
    } = {};

    coupon.events.forEach((ev, idx) => {
      if (isBonusOrPokerEvent(ev)) return;
      const evKey = ev.id || `ev-${idx}`;
      const st = eventStates[evKey] || (ev.id ? eventStates[ev.id] : undefined);
      if (st) {
        const formatted = computeFormattedFromHalves(st);
        const entry = {
          scoreFinal: formatted.scoreFinal,
          halftimeScore: formatted.scoreDetail,
          prediction: st.prediction?.trim() || ev.prediction,
          odd: parseEditableOdd(st.odd, ev.odd),
        };
        customScores[evKey] = entry;
        if (ev.id) customScores[ev.id] = entry;
      } else {
        const adapted = adaptEventResultToPrediction(ev, isWin);
        const complete = ensureTwoHalvesScoreFormat({
          event: ev,
          rawScoreFinal: adapted.actualScore,
          rawScoreDetail: adapted.halftimeScore,
          isWin,
        });
        const entry = {
          scoreFinal: complete.scoreFinal,
          halftimeScore: complete.scoreDetail,
        };
        customScores[evKey] = entry;
        if (ev.id) customScores[ev.id] = entry;
      }
    });

    validateCouponWithResult(coupon.id, isWin, customScores);
    onClose();

    if (Platform.OS !== 'web') {
      Alert.alert(
        isWin ? 'Coupon validé (Gain / Payé)' : 'Coupon marqué comme Perdu',
        isWin
          ? `Les pronostics et scores des 2 mi-temps ont été enregistrés. Le coupon est maintenant Payé.`
          : 'Le coupon a été marqué comme Perdu avec les pronostics et scores saisis.'
      );
    }
  };

  const handleApplyIndividualScores = () => {
    coupon.events.forEach((ev, idx) => {
      if (isBonusOrPokerEvent(ev)) return;
      const evKey = ev.id || `ev-${idx}`;
      if (targetEventId && !showAllEvents && evKey !== targetEventId && ev.id !== targetEventId) {
        return;
      }
      const st = eventStates[evKey] || (ev.id ? eventStates[ev.id] : undefined);
      if (st) {
        const formatted = computeFormattedFromHalves(st);
        updateEventScore(
          coupon.id,
          ev.id || evKey,
          formatted.scoreFinal,
          st.status,
          formatted.scoreDetail,
          st.prediction?.trim() || ev.prediction,
          parseEditableOdd(st.odd, ev.odd)
        );
      }
    });
    onClose();
    if (Platform.OS !== 'web') {
      Alert.alert(
        'Événement(s) mis à jour',
        'Le pronostic, la cote, le statut et les scores ont été mis à jour.'
      );
    }
  };

  const isDark = Boolean(currentTheme?.isDark);
  const sheetBg = currentTheme.modalBackground || currentTheme.cardBackground || '#FFFFFF';
  const cardSurfaceBg = isDark ? currentTheme.surface || '#1E293B' : '#F8FAFC';
  const inputBg = currentTheme.cardBackground || (isDark ? '#0F172A' : '#FFFFFF');
  const payeGreen = '#4EBA6F';
  const webStopBubbleProps: any =
    Platform.OS === 'web'
      ? {
          onTouchStart: (e: any) => e?.stopPropagation?.(),
          onTouchEnd: (e: any) => e?.stopPropagation?.(),
          onPointerDown: (e: any) => e?.stopPropagation?.(),
          onMouseDown: (e: any) => e?.stopPropagation?.(),
        }
      : {};
  const webKeepFocusProps: any =
    Platform.OS === 'web'
      ? {
          'data-keep-input-focus': 'true',
          onMouseDown: (e: any) => {
            e?.preventDefault?.();
            e?.stopPropagation?.();
          },
          onTouchStart: (e: any) => {
            e?.stopPropagation?.();
          },
        }
      : {};

  const modalContent = (
    <View
      style={[
        Platform.OS === 'web' ? styles.webPortalOverlay : styles.overlay,
        { paddingTop: Math.max(getTopSafeInset(insets.top) + 8, 12) },
        (isTablet || isDesktop) && styles.overlayTablet,
      ]}
      {...webStopBubbleProps}
    >
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={onClose}
      />
      <View
        style={[
          styles.sheet,
          modalSheetStyle,
          {
            backgroundColor: sheetBg,
            borderColor: currentTheme.border,
            paddingBottom: Math.max(18, insets.bottom + 10),
            zIndex: 2,
          },
          (isTablet || isDesktop) && styles.sheetTablet,
        ]}
        onStartShouldSetResponder={() => false}
        {...webStopBubbleProps}
      >
        <View style={[styles.handle, { backgroundColor: currentTheme.border }]} />

        <View style={styles.headerRow}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text
              style={[styles.title, { color: currentTheme.textPrimary, fontSize: font(16.5) }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              Modifier pronostic & scores
            </Text>
            <Text style={[styles.subtitle, { color: currentTheme.textSecondary, fontSize: font(12) }]}>
              Coupon № {coupon.id} • Pronostic, cote, scores & statut (même terminé)
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={moderateScale(22)} color={currentTheme.textSecondary} />
          </TouchableOpacity>
        </View>

        {Boolean(targetEventId && coupon.events.length > 1) && (
          <TouchableOpacity
            style={[
              styles.adaptScoresBtn,
              {
                borderColor: currentTheme.primary || '#3B82F6',
                backgroundColor: isDark ? currentTheme.surface || '#1E293B' : '#EFF6FF',
                marginBottom: 8,
              },
            ]}
            onPress={() => setShowAllEvents((prev) => !prev)}
          >
            <Ionicons
              name={showAllEvents ? 'filter-outline' : 'list-outline'}
              size={moderateScale(14)}
              color={currentTheme.primary}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.adaptScoresBtnText, { color: currentTheme.primary, fontSize: font(12) }]}>
              {showAllEvents
                ? 'Modifier uniquement l’événement sélectionné'
                : `Voir tous les événements du coupon (${coupon.events.filter((e) => !isBonusOrPokerEvent(e)).length})`}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.adaptScoresBtn,
            {
              borderColor: currentTheme.border || '#CBD5E1',
              backgroundColor: isDark ? currentTheme.surface || '#1E293B' : '#F1F5F9',
            },
          ]}
          onPress={() => handleAutoAdaptScores(true)}
        >
          <Ionicons
            name="sparkles"
            size={moderateScale(14)}
            color={currentTheme.primary}
            style={{ marginRight: 6 }}
          />
          <Text style={[styles.adaptScoresBtnText, { color: currentTheme.primary, fontSize: font(12) }]}>
            Générer des scores de mi-temps adaptés aux pronostics
          </Text>
        </TouchableOpacity>

        <ScrollView
          style={styles.eventsScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="none"
        >
          {coupon.events.map((ev, index) => {
            if (isBonusOrPokerEvent(ev)) {
              return null;
            }
            const evKey = ev.id || `ev-${index}`;
            if (targetEventId && !showAllEvents && evKey !== targetEventId && ev.id !== targetEventId) {
              return null;
            }
            const current = eventStates[evKey] || {
              ht1Home: '1',
              ht1Away: '0',
              ht2Home: '1',
              ht2Away: '0',
              status: resolveInitialEventStatus(ev),
              prediction: String(ev.prediction || '1X2. V1'),
              odd: formatCleanOdds(Number(ev.odd) || 1.5),
            };
            const computed = computeFormattedFromHalves(current);
            const isIndianPokerEv = isIndianPokerEvent(ev);
            const isYahtzeeEv = !isIndianPokerEv && isYahtzeeEvent(ev);
            const isPokerEv = !isIndianPokerEv && !isYahtzeeEv && isPokerEventCheck(ev);
            const hideHalvesInput = isIndianPokerEv || isYahtzeeEv || isPokerEv;
            const isFifaEv = !hideHalvesInput && isFifaLikeEvent(ev);
            const homeName =
              typeof ev.homeTeam === 'string' ? ev.homeTeam : ev.homeTeam?.name || 'Équipe 1';
            const awayName =
              typeof ev.awayTeam === 'string' ? ev.awayTeam : ev.awayTeam?.name || 'Équipe 2';

            const exactScorePresetLabel = `Score exact. ${computed.totalH}-${computed.totalA}`;
            const exactScoreSuggestedOdd = isFifaEv
              ? estimateFifaExactScoreOdd(computed.totalH, computed.totalA, 'regular')
              : undefined;
            const totalGoals = computed.totalH + computed.totalA;
            const quickPresets: Array<{ label: string; value: string; odd?: string }> = isIndianPokerEv
              ? ALL_INDIAN_POKER_OPTIONS.map((opt) => ({
                  label: `${opt.optionLabel} (${formatCleanOdds(opt.odd)})`,
                  value: opt.predictionLabel,
                  odd: formatCleanOdds(opt.odd),
                }))
              : isYahtzeeEv
              ? ALL_YAHTZEE_OPTIONS.map((opt) => ({
                  label: `${opt.optionLabel} (${formatCleanOdds(opt.odd)})`,
                  value: opt.predictionLabel,
                  odd: formatCleanOdds(opt.odd),
                }))
              : isPokerEv
              ? [
                  { label: 'Une Paire', value: 'Combinaison gagnante. Une Paire' },
                  { label: 'Deux Paires', value: 'Combinaison gagnante. Deux Paires' },
                  { label: 'Brelan', value: 'Combinaison gagnante. Brelan' },
                  { label: 'Quinte', value: 'Combinaison gagnante. Quinte' },
                  { label: 'Couleur', value: 'Combinaison gagnante. Couleur' },
                ]
              : [
                  {
                    label: `Score exact ${computed.totalH}-${computed.totalA}`,
                    value: exactScorePresetLabel,
                    odd: exactScoreSuggestedOdd,
                  },
                  { label: '1X2. V1', value: '1X2. V1' },
                  { label: '1X2. X', value: '1X2. X' },
                  { label: '1X2. V2', value: '1X2. V2' },
                  { label: 'DC 1X', value: 'Double chance. 1X' },
                  { label: 'DC 12', value: 'Double chance. 12' },
                  { label: 'DC 2X', value: 'Double chance. 2X' },
                  { label: 'BTTS Oui', value: 'Deux équipes vont marquer. Oui' },
                  { label: 'BTTS Non', value: 'Deux équipes vont marquer. Non' },
                  {
                    label: totalGoals >= 4 ? `Total +${totalGoals - 0.5}` : 'Total +2.5',
                    value:
                      totalGoals >= 4
                        ? `Total. (${totalGoals - 0.5}) Plus de`
                        : 'Total. (2.5) Plus de',
                  },
                  { label: 'Total -2.5', value: 'Total. (2.5) Moins de' },
                ];

            return (
              <View
                key={evKey}
                style={[
                  styles.eventCard,
                  {
                    backgroundColor: cardSurfaceBg,
                    borderColor: currentTheme.border,
                  },
                ]}
              >
                <View style={styles.eventHeader}>
                  <Text style={[styles.eventIndex, { color: currentTheme.primary }]}>
                    Match {index + 1}
                  </Text>
                  <Text
                    style={[styles.eventLeague, { color: currentTheme.textSecondary }]}
                    numberOfLines={1}
                  >
                    {ev.league}
                  </Text>
                </View>

                <Text style={[styles.eventMatch, { color: currentTheme.textPrimary }]}>
                  {isPokerEv ? 'TvBet. POKER' : `${homeName} vs ${awayName}`}
                </Text>

                {/* Édition directe du Pronostic et de la Cote (autorisée même si terminé / Payé / Perdu) */}
                <View style={styles.predictionEditorBlock}>
                  <View style={styles.predictionRow}>
                    <View style={styles.predictionFieldWrap}>
                      <Text style={[styles.inputLabel, { color: currentTheme.textSecondary }]}>
                        Pronostic (modifiable) :
                      </Text>
                      <TextInput
                        value={current.prediction}
                        onChangeText={(txt) => handlePredictionChange(evKey, txt)}
                        onFocus={() => setActiveField(null)}
                        placeholder="Ex: Score exact. 2-1, 1X2. V1..."
                        placeholderTextColor={currentTheme.textSecondary}
                        style={[
                          styles.predictionTextInput,
                          {
                            backgroundColor: inputBg,
                            color: currentTheme.textPrimary,
                            borderColor: currentTheme.border || '#CBD5E1',
                          },
                          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                        ]}
                        {...(Platform.OS === 'web' ? ({ 'data-keep-input-focus': 'true' } as any) : {})}
                      />
                    </View>
                    <View style={styles.oddFieldWrap}>
                      <Text style={[styles.inputLabel, { color: currentTheme.textSecondary }]}>
                        Cote :
                      </Text>
                      <TextInput
                        value={current.odd}
                        onChangeText={(txt) => handleOddChange(evKey, txt)}
                        onFocus={() => setActiveField(null)}
                        keyboardType="decimal-pad"
                        placeholder="1.85"
                        placeholderTextColor={currentTheme.textSecondary}
                        style={[
                          styles.oddTextInput,
                          {
                            backgroundColor: inputBg,
                            color: currentTheme.textPrimary,
                            borderColor: currentTheme.border || '#CBD5E1',
                          },
                          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                        ]}
                        {...(Platform.OS === 'web' ? ({ 'data-keep-input-focus': 'true' } as any) : {})}
                      />
                    </View>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="always"
                    style={styles.presetChipsScroll}
                    contentContainerStyle={styles.presetChipsContent}
                  >
                    {quickPresets.map((preset) => {
                      const isSelected =
                        current.prediction.trim().toLowerCase() === preset.value.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={preset.value}
                          activeOpacity={0.78}
                          onPress={() =>
                            handleSelectPredictionPreset(evKey, preset.value, preset.odd)
                          }
                          style={[
                            styles.presetChip,
                            {
                              backgroundColor: isSelected
                                ? currentTheme.primary || payeGreen
                                : inputBg,
                              borderColor: isSelected
                                ? currentTheme.primary || payeGreen
                                : currentTheme.border || '#CBD5E1',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.presetChipText,
                              {
                                color: isSelected ? '#FFFFFF' : currentTheme.textPrimary,
                                fontWeight: isSelected ? '700' : '600',
                              },
                            ]}
                          >
                            {preset.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>

                {/* Saisie 1ère Mi-Temps et 2ème Mi-Temps (masquée pour IndianPoker / Yahtzee / Poker) */}
                {!hideHalvesInput && (
                <>
                <View style={styles.halvesContainer}>
                  {/* 1ère Mi-Temps */}
                  <View
                    style={[
                      styles.halfBox,
                      {
                        backgroundColor: inputBg,
                        borderColor: currentTheme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.halfTitle, { color: currentTheme.textSecondary }]}>
                      1ère mi-temps
                    </Text>
                    <View style={styles.halfInputsRow}>
                      <View style={styles.teamScoreCol}>
                        <Text
                          style={[styles.teamMiniLabel, { color: currentTheme.textSecondary }]}
                          numberOfLines={1}
                        >
                          Dom.
                        </Text>
                        <HalfDigitInput
                          value={current.ht1Home}
                          onChangeText={(t) => handleHalfFieldChange(evKey, 'ht1Home', t)}
                          isActive={activeField?.eventId === evKey && activeField?.field === 'ht1Home'}
                          onFocusInput={() => handleFocusHalfField(evKey, 'ht1Home')}
                          backgroundColor={cardSurfaceBg}
                          textColor={currentTheme.textPrimary}
                          borderColor={currentTheme.border || '#CBD5E1'}
                          activeBorderColor={currentTheme.primary || payeGreen}
                          accessibilityLabel="1ère mi-temps domicile"
                        />
                        <View style={styles.miniStepperRow}>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht1Home', -1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.textSecondary }]}>-</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht1Home', 1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.primary }]}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={[styles.scoreColon, { color: currentTheme.textPrimary }]}>:</Text>
                      <View style={styles.teamScoreCol}>
                        <Text
                          style={[styles.teamMiniLabel, { color: currentTheme.textSecondary }]}
                          numberOfLines={1}
                        >
                          Ext.
                        </Text>
                        <HalfDigitInput
                          value={current.ht1Away}
                          onChangeText={(t) => handleHalfFieldChange(evKey, 'ht1Away', t)}
                          isActive={activeField?.eventId === evKey && activeField?.field === 'ht1Away'}
                          onFocusInput={() => handleFocusHalfField(evKey, 'ht1Away')}
                          backgroundColor={cardSurfaceBg}
                          textColor={currentTheme.textPrimary}
                          borderColor={currentTheme.border || '#CBD5E1'}
                          activeBorderColor={currentTheme.primary || payeGreen}
                          accessibilityLabel="1ère mi-temps extérieur"
                        />
                        <View style={styles.miniStepperRow}>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht1Away', -1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.textSecondary }]}>-</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht1Away', 1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.primary }]}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* 2ème Mi-Temps */}
                  <View
                    style={[
                      styles.halfBox,
                      {
                        backgroundColor: inputBg,
                        borderColor: currentTheme.border,
                      },
                    ]}
                  >
                    <Text style={[styles.halfTitle, { color: currentTheme.textSecondary }]}>
                      2ème mi-temps
                    </Text>
                    <View style={styles.halfInputsRow}>
                      <View style={styles.teamScoreCol}>
                        <Text
                          style={[styles.teamMiniLabel, { color: currentTheme.textSecondary }]}
                          numberOfLines={1}
                        >
                          Dom.
                        </Text>
                        <HalfDigitInput
                          value={current.ht2Home}
                          onChangeText={(t) => handleHalfFieldChange(evKey, 'ht2Home', t)}
                          isActive={activeField?.eventId === evKey && activeField?.field === 'ht2Home'}
                          onFocusInput={() => handleFocusHalfField(evKey, 'ht2Home')}
                          backgroundColor={cardSurfaceBg}
                          textColor={currentTheme.textPrimary}
                          borderColor={currentTheme.border || '#CBD5E1'}
                          activeBorderColor={currentTheme.primary || payeGreen}
                          accessibilityLabel="2ème mi-temps domicile"
                        />
                        <View style={styles.miniStepperRow}>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht2Home', -1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.textSecondary }]}>-</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht2Home', 1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.primary }]}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <Text style={[styles.scoreColon, { color: currentTheme.textPrimary }]}>:</Text>
                      <View style={styles.teamScoreCol}>
                        <Text
                          style={[styles.teamMiniLabel, { color: currentTheme.textSecondary }]}
                          numberOfLines={1}
                        >
                          Ext.
                        </Text>
                        <HalfDigitInput
                          value={current.ht2Away}
                          onChangeText={(t) => handleHalfFieldChange(evKey, 'ht2Away', t)}
                          isActive={activeField?.eventId === evKey && activeField?.field === 'ht2Away'}
                          onFocusInput={() => handleFocusHalfField(evKey, 'ht2Away')}
                          backgroundColor={cardSurfaceBg}
                          textColor={currentTheme.textPrimary}
                          borderColor={currentTheme.border || '#CBD5E1'}
                          activeBorderColor={currentTheme.primary || payeGreen}
                          accessibilityLabel="2ème mi-temps extérieur"
                        />
                        <View style={styles.miniStepperRow}>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht2Away', -1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.textSecondary }]}>-</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.miniStepBtn, { borderColor: currentTheme.border }]}
                            onPress={() => adjustHalfField(evKey, 'ht2Away', 1)}
                            {...webKeepFocusProps}
                          >
                            <Text style={[styles.miniStepTxt, { color: currentTheme.primary }]}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Aperçu en direct du score final et détail */}
                <View
                  style={[
                    styles.previewScoreBar,
                    {
                      backgroundColor: isDark ? 'rgba(78, 186, 111, 0.14)' : '#ECFDF5',
                      borderColor: isDark ? 'rgba(78, 186, 111, 0.35)' : '#A7F3D0',
                    },
                  ]}
                >
                  <Text style={[styles.previewScoreLabel, { color: currentTheme.textSecondary }]}>
                    Score affiché sur le coupon :
                  </Text>
                  <Text style={[styles.previewScoreValue, { color: payeGreen }]}>
                    {computed.scoreDetail}
                  </Text>
                </View>
                </>
                )}

                {/* Statut individuel de l'événement (Accepté / Perdu / Gain) adapté au thème */}
                <View style={styles.statusPillsBox}>
                  <Text style={[styles.inputLabel, { color: currentTheme.textSecondary }]}>
                    Statut de l'événement (individuel) :
                  </Text>
                  <View style={styles.pillsRow}>
                    <TouchableOpacity
                      style={[
                        styles.statusPill,
                        { borderColor: currentTheme.border, backgroundColor: inputBg },
                        current.status === 'Accepté' && {
                          backgroundColor: currentTheme.status?.accepte || currentTheme.primary || '#CC841E',
                          borderColor: currentTheme.status?.accepte || currentTheme.primary || '#CC841E',
                        },
                      ]}
                      onPress={() => handleStatusChange(evKey, 'Accepté')}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          { color: currentTheme.textSecondary },
                          current.status === 'Accepté' && {
                            color: '#FFFFFF',
                            fontWeight: '700',
                          },
                        ]}
                      >
                        Accepté
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.statusPill,
                        { borderColor: currentTheme.border, backgroundColor: inputBg },
                        current.status === 'Perdu' && {
                          backgroundColor: currentTheme.status?.perdu || currentTheme.colors?.accentRed || '#EF4444',
                          borderColor: currentTheme.status?.perdu || currentTheme.colors?.accentRed || '#EF4444',
                        },
                      ]}
                      onPress={() => handleStatusChange(evKey, 'Perdu')}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          { color: currentTheme.textSecondary },
                          current.status === 'Perdu' && styles.statusPillTextActive,
                        ]}
                      >
                        Perdu
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.statusPill,
                        { borderColor: currentTheme.border, backgroundColor: inputBg },
                        current.status === 'Gain' && {
                          backgroundColor: currentTheme.status?.paye || currentTheme.colors?.accentGreen || payeGreen,
                          borderColor: currentTheme.status?.paye || currentTheme.colors?.accentGreen || payeGreen,
                        },
                      ]}
                      onPress={() => handleStatusChange(evKey, 'Gain')}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          { color: currentTheme.textSecondary },
                          current.status === 'Gain' && styles.statusPillTextActive,
                        ]}
                      >
                        Gain
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {coupon.events.filter((e) => !isBonusOrPokerEvent(e)).length > 1 && (
                    <TouchableOpacity
                      style={{
                        marginTop: 8,
                        paddingVertical: 7,
                        borderRadius: 7,
                        backgroundColor: currentTheme.primary || '#CC841E',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      activeOpacity={0.85}
                      onPress={() => handleSaveSingleEvent(ev, evKey, true)}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                        Enregistrer uniquement le Match {index + 1} ({current.status})
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>

        {activeField ? (
          <ScoreNumericKeypad
            activeLabel={HALF_FIELD_LABELS[activeField.field]}
            onDigit={handleKeypadDigit}
            onBackspace={handleKeypadBackspace}
            backgroundColor={cardSurfaceBg}
            keyBg={inputBg}
            keyTextColor={currentTheme.textPrimary}
            borderColor={currentTheme.border || '#CBD5E1'}
            accentColor={currentTheme.primary || payeGreen}
            labelColor={currentTheme.textSecondary}
          />
        ) : null}

        {/* Boutons d'enregistrement individuel ou global */}
        <TouchableOpacity
          style={[styles.validateMainBtn, { backgroundColor: currentTheme.primary || payeGreen }]}
          activeOpacity={0.85}
          onPress={handleApplyIndividualScores}
        >
          <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.validateMainBtnText}>
            {targetEventId && !showAllEvents
              ? 'Enregistrer cet événement'
              : 'Enregistrer les événements (statuts individuels)'}
          </Text>
        </TouchableOpacity>

        <View style={styles.bottomSecondaryRow}>
          <TouchableOpacity
            style={[
              styles.secondaryActionBtn,
              {
                backgroundColor: payeGreen,
              },
            ]}
            activeOpacity={0.85}
            onPress={() => handleValidateCouponWithEnteredHalves(true)}
          >
            <Text style={styles.secondaryActionBtnText}>Tout valider en Gain</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.secondaryActionBtn,
              {
                backgroundColor: currentTheme.status?.perdu || '#EF4444',
              },
            ]}
            activeOpacity={0.85}
            onPress={() => handleValidateCouponWithEnteredHalves(false)}
          >
            <Text style={styles.secondaryActionBtnText}>Tout valider en Perdu</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      // Rendu direct dans document.body sans ModalFocusTrap de react-native-web
      // pour empêcher toute perte de focus ou fermeture du clavier virtuel sur mobile.
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const ReactDOM = require('react-dom');
      if (ReactDOM && typeof ReactDOM.createPortal === 'function') {
        return ReactDOM.createPortal(modalContent, document.body);
      }
    } catch {
      // fallback
    }
    return modalContent;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {modalContent}
    </Modal>
  );
};

const styles = StyleSheet.create({
  webPortalOverlay: {
    position: 'fixed' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    backgroundColor: Colors.darkOverlay,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  overlay: {
    flex: 1,
    backgroundColor: Colors.darkOverlay,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  overlayTablet: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
    maxHeight: '92%',
    width: '100%',
    maxWidth: 480,
  },
  sheetTablet: {
    maxWidth: 560,
    borderRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 16,
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: Colors.borderDark,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  adaptScoresBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 12,
  },
  adaptScoresBtnText: {
    fontWeight: '700',
  },
  eventsScroll: {
    maxHeight: 380,
    marginBottom: 12,
  },
  eventCard: {
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  eventIndex: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primaryAccent,
  },
  eventLeague: {
    fontSize: 11,
    color: Colors.textMuted,
    maxWidth: '75%',
  },
  eventMatch: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  eventPrediction: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  predictionEditorBlock: {
    marginTop: 6,
    marginBottom: 10,
  },
  predictionRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  predictionFieldWrap: {
    flex: 1,
  },
  oddFieldWrap: {
    width: 78,
  },
  predictionTextInput: {
    height: 36,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '600',
  },
  oddTextInput: {
    height: 36,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  presetChipsScroll: {
    marginTop: 7,
  },
  presetChipsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 6,
  },
  presetChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 11,
  },
  halvesContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  halfBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  halfTitle: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  halfInputsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  teamScoreCol: {
    alignItems: 'center',
  },
  teamMiniLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    marginBottom: 3,
  },
  halfDigitInput: {
    width: 46,
    height: 38,
    borderWidth: 1,
    borderRadius: 7,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 0,
  },
  miniStepperRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
  },
  miniStepBtn: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStepTxt: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },
  scoreColon: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 14,
  },
  previewScoreBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 10,
  },
  previewScoreLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  previewScoreValue: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  statusPillsBox: {
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: Colors.textMuted,
    marginBottom: 5,
  },
  pillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  statusPill: {
    flex: 1,
    paddingVertical: 6,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 6,
    alignItems: 'center',
  },
  statusPillLoss: {
    backgroundColor: Colors.danger,
    borderColor: Colors.danger,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  statusPillTextActive: {
    color: '#fff',
  },
  validateMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    paddingVertical: 13,
    marginBottom: 8,
  },
  validateMainBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  bottomSecondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryActionBtn: {
    flex: 1,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});

export default ScoreEditorModal;
