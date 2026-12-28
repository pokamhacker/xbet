import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Colors } from '../theme/theme';
import {
  getHeaderBgColor,
  getScreenBgColor,
  getStatusBarStyleForTheme,
} from '../theme/themes';
import { useBetStore } from '../store/useBetStore';
import { useCouponStore } from '../store/couponStore';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../stores/themeStore';
import { useResponsive } from '../utils/responsive';
import { getTopSafeInset, useSystemTopBar } from '../utils/systemTopBar';
import {
  generateCouponId,
  generateShareCode,
} from '../utils/pokerEngine';
import {
  YAHTZEE_1X2_OPTIONS,
  YAHTZEE_RESULT_AND_HAND_OPTIONS,
  YAHTZEE_WINNING_COMBO_OPTIONS,
  YahtzeeMarketGroupKey,
  YahtzeeMarketOption,
  generateYahtzeeDrawForPrediction,
  generateYahtzeeRoundNumber,
} from '../utils/yahtzeeEngine';
import { YahtzeeDiceIcon } from '../components/yahtzee/YahtzeeIcons';
import { BetSlip, MatchEvent } from '../types/bet';
import {
  getCurrentDateString,
  getCurrentTimeString,
  addMinutesToSchedule,
  parseScheduleString,
} from '../utils/scheduleHelper';
import { combineDateAndTime } from '../utils/dateFormatter';
import { formatCleanOdds } from '../utils/oddsFormatter';

interface YahtzeeRoundDraft {
  id: string;
  roundNumber: number;
  roundCode: string;
  timeString: string;
  marketGroup: YahtzeeMarketGroupKey;
  selectedOption: YahtzeeMarketOption;
  customOdd: string;
}

const MARKET_TABS: Array<{ key: YahtzeeMarketGroupKey; label: string }> = [
  { key: '1x2', label: '1X2' },
  { key: 'result_and_hand', label: 'Résultat & Main' },
  { key: 'winning_combination', label: 'Combinaison' },
];

const QUICK_STAKES = ['90', '500', '1000', '5000', '10000'];

export default function StudioYahtzeeScreen({ navigation }: any) {
  const hasAccess = useAuthStore((s) => s.hasAccessToFeature('studio_tv'));

  useEffect(() => {
    if (!hasAccess) {
      Alert.alert(
        'Accès restreint',
        "Vous n'avez pas l'autorisation d'accéder au Studio Yahtzee Poker d'as. Veuillez contacter votre administrateur.",
        [{ text: 'Compris', onPress: () => navigation.goBack() }]
      );
    }
  }, [hasAccess, navigation]);

  const { addCoupon } = useBetStore();
  const { addEvent: addEventToCoupon } = useCouponStore();
  const { currentTheme, theme: baseTheme } = useThemeStore();
  const theme = currentTheme || baseTheme;
  const isDark = Boolean(theme?.isDark);
  const { insets, contentContainerStyle } = useResponsive();
  const topInset = getTopSafeInset(insets.top);
  const headerBg = getHeaderBgColor(theme);
  const screenBg = getScreenBgColor(theme);
  const statusBarStyle = getStatusBarStyleForTheme(theme, headerBg);
  useSystemTopBar(hasAccess ? headerBg : '#0B2418', hasAccess ? statusBarStyle : 'light-content');

  const initialPlacedDate = getCurrentDateString();
  const initialPlacedTime = getCurrentTimeString();
  const initialStart = addMinutesToSchedule(initialPlacedDate, initialPlacedTime, 1);

  const [placedDate, setPlacedDate] = useState(initialPlacedDate);
  const [placedTime, setPlacedTime] = useState(initialPlacedTime);
  const [startDate, setStartDate] = useState(initialStart.dateStr);
  const [startTime, setStartTime] = useState(initialStart.timeStr);
  const [intervalMin, setIntervalMin] = useState<number>(1);
  const [baseRoundNum, setBaseRoundNum] = useState<string>(() => generateYahtzeeRoundNumber(0));
  const [stake, setStake] = useState<string>('90');

  const [rounds, setRounds] = useState<YahtzeeRoundDraft[]>(() => [
    {
      id: `yz_${Date.now()}_1`,
      roundNumber: 1,
      roundCode: generateYahtzeeRoundNumber(0),
      timeString: initialStart.formatted,
      marketGroup: '1x2',
      selectedOption: YAHTZEE_1X2_OPTIONS[0], // 1X2. V1 (1.93)
      customOdd: formatCleanOdds(YAHTZEE_1X2_OPTIONS[0].odd),
    },
  ]);

  const getOddForRound = (r: YahtzeeRoundDraft): number => {
    const parsed = parseFloat(String(r.customOdd || '').replace(',', '.'));
    return Number.isFinite(parsed) && parsed >= 1.01 ? parsed : r.selectedOption.odd;
  };

  const rawTotalOdd = rounds.reduce((acc, r) => acc * getOddForRound(r), 1);
  const totalOdd = Math.floor((rawTotalOdd + 1e-12) * 1000) / 1000;
  const numericStake = parseFloat(stake.replace(',', '.')) || 0;
  const potentialPayout = Math.round(numericStake * rawTotalOdd * 100) / 100;

  const triggerHaptic = () => {
    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    } catch {
      // noop
    }
  };

  const applyIntervalToAll = (newInterval: number) => {
    setIntervalMin(newInterval);
    const baseNum = parseInt(baseRoundNum, 10) || 483;
    setRounds((prev) =>
      prev.map((r, idx) => {
        const nextTime = addMinutesToSchedule(startDate, startTime, idx * newInterval);
        return {
          ...r,
          roundNumber: idx + 1,
          roundCode: String(baseNum + idx),
          timeString: nextTime.formatted,
        };
      })
    );
  };

  const handleQuickShift = (minutesDelta: number) => {
    const shiftedStart = addMinutesToSchedule(startDate, startTime, minutesDelta);
    setStartDate(shiftedStart.dateStr);
    setStartTime(shiftedStart.timeStr);
    setRounds((prev) =>
      prev.map((r, idx) => {
        const nextTime = addMinutesToSchedule(
          shiftedStart.dateStr,
          shiftedStart.timeStr,
          idx * intervalMin
        );
        return { ...r, timeString: nextTime.formatted };
      })
    );
    triggerHaptic();
  };

  const handleBaseRoundChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '').slice(0, 5);
    setBaseRoundNum(clean);
    const num = parseInt(clean, 10);
    if (Number.isFinite(num) && num > 0) {
      setRounds((prev) =>
        prev.map((r, idx) => ({
          ...r,
          roundCode: String(num + idx),
        }))
      );
    }
  };

  const handleAddRound = () => {
    const last = rounds[rounds.length - 1];
    const lastParsed = last ? parseScheduleString(last.timeString) : { dateStr: startDate, timeStr: startTime };
    const nextSchedule = addMinutesToSchedule(lastParsed.dateStr, lastParsed.timeStr, intervalMin);
    const lastCodeNum = parseInt(last?.roundCode || baseRoundNum, 10) || 483;

    const newRound: YahtzeeRoundDraft = {
      id: `yz_${Date.now()}_${rounds.length + 1}`,
      roundNumber: rounds.length + 1,
      roundCode: String(lastCodeNum + 1),
      timeString: nextSchedule.formatted,
      marketGroup: '1x2',
      selectedOption: YAHTZEE_1X2_OPTIONS[0],
      customOdd: formatCleanOdds(YAHTZEE_1X2_OPTIONS[0].odd),
    };
    setRounds([...rounds, newRound]);
    triggerHaptic();
  };

  const handleRemoveRound = (id: string) => {
    if (rounds.length <= 1) {
      Alert.alert('Action impossible', 'Le coupon doit contenir au moins 1 manche.');
      return;
    }
    setRounds(
      rounds
        .filter((r) => r.id !== id)
        .map((r, idx) => ({ ...r, roundNumber: idx + 1 }))
    );
    triggerHaptic();
  };

  const handleSelectMarketGroup = (roundId: string, group: YahtzeeMarketGroupKey) => {
    const defaultOpt =
      group === '1x2'
        ? YAHTZEE_1X2_OPTIONS[0]
        : group === 'result_and_hand'
          ? YAHTZEE_RESULT_AND_HAND_OPTIONS[0]
          : YAHTZEE_WINNING_COMBO_OPTIONS[0];
    setRounds((prev) =>
      prev.map((r) =>
        r.id === roundId
          ? {
              ...r,
              marketGroup: group,
              selectedOption: defaultOpt,
              customOdd: formatCleanOdds(defaultOpt.odd),
            }
          : r
      )
    );
    triggerHaptic();
  };

  const handleSelectOption = (roundId: string, opt: YahtzeeMarketOption) => {
    setRounds((prev) =>
      prev.map((r) =>
        r.id === roundId
          ? {
              ...r,
              selectedOption: opt,
              customOdd: formatCleanOdds(opt.odd),
            }
          : r
      )
    );
    triggerHaptic();
  };

  const handleChangeRoundOdd = (roundId: string, txt: string) => {
    const clean = txt.replace(',', '.').replace(/[^0-9.]/g, '');
    setRounds((prev) =>
      prev.map((r) => (r.id === roundId ? { ...r, customOdd: clean } : r))
    );
  };

  const handleChangeRoundCode = (roundId: string, txt: string) => {
    const clean = txt.replace(/[^0-9A-Za-z]/g, '').slice(0, 8);
    setRounds((prev) =>
      prev.map((r) => (r.id === roundId ? { ...r, roundCode: clean } : r))
    );
  };

  const buildMatchEvents = (): MatchEvent[] => {
    return rounds.map((r) => {
      const parsed = parseScheduleString(r.timeString);
      const evCombined = combineDateAndTime(parsed.dateStr, parsed.timeStr);
      const oddNum = getOddForRound(r);
      const draw = generateYahtzeeDrawForPrediction(
        r.selectedOption.predictionLabel,
        true,
        `${r.roundCode || r.id}`
      );
      return {
        id: r.id,
        sport: 'Yahtzee',
        league: "Yahtzee. Poker d'as",
        date: evCombined.formatted,
        startDate: evCombined.toISOString(),
        matchTime: parsed.timeStr,
        matchDate: parsed.dateStr,
        homeTeam: { name: 'Player 1' },
        awayTeam: { name: 'Player 2' },
        prediction: r.selectedOption.predictionLabel,
        odd: oddNum,
        status: 'Accepté' as const,
        roundCode: r.roundCode || generateYahtzeeRoundNumber(r.roundNumber - 1),
        badge: 'YAHTZEE',
        gameCategory: 'yahtzee' as const,
        isYahtzee: true,
        isLive: true,
        durationSeconds: 60,
        yahtzeeResult: draw,
      };
    });
  };

  const handleAddToActiveCoupon = () => {
    const slipEvents = buildMatchEvents();
    slipEvents.forEach((ev) => {
      addEventToCoupon(ev);
    });
    triggerHaptic();
    try {
      navigation.navigate('MainTabs', { screen: 'CouponTab' });
    } catch {
      navigation.navigate('CouponTab');
    }
  };

  const handleCreateDirectTicket = () => {
    if (numericStake <= 0) {
      Alert.alert('Mise invalide', 'Veuillez saisir une mise supérieure à 0.');
      return;
    }

    const ticketId = generateCouponId();
    const placedDateTime = combineDateAndTime(placedDate, placedTime);
    const combinedStart = combineDateAndTime(startDate, startTime);
    const slipEvents = buildMatchEvents();

    const newCoupon: BetSlip = {
      id: ticketId,
      ticketNumber: ticketId,
      createdAt: placedDateTime.formatted,
      startDate: combinedStart.toISOString(),
      matchTime: startTime,
      matchDate: startDate,
      type: slipEvents.length > 1 ? 'Combiné' : 'Simple',
      eventsCount: slipEvents.length,
      completedCount: 0,
      totalOdds: totalOdd,
      stake: numericStake,
      potentialPayout,
      status: 'Accepté',
      events: slipEvents,
      isForSale: true,
      cashoutAmount: Math.round(numericStake * 0.92 * 10) / 10,
      shareCode: generateShareCode(),
      sport: 'Yahtzee',
      league: "Yahtzee. Poker d'as",
      badge: 'YAHTZEE',
      gameCategory: 'yahtzee',
      drawNumber: slipEvents[0]?.roundCode,
      roundCode: slipEvents[0]?.roundCode,
      yahtzeeResult: slipEvents[0]?.yahtzeeResult,
      isLive: true,
    };

    addCoupon(newCoupon);
    triggerHaptic();

    if (Platform.OS === 'web') {
      navigation.navigate('TicketDetails', { couponId: ticketId, coupon: newCoupon });
      return;
    }

    Alert.alert(
      "Coupon Yahtzee. Poker d'as créé !",
      `Ticket ${newCoupon.type} № ${ticketId}\nCote totale : ${formatCleanOdds(totalOdd)}\nGains potentiels : ${potentialPayout.toLocaleString('fr-FR')} ₣`,
      [
        {
          text: 'Voir le détail',
          onPress: () =>
            navigation.navigate('TicketDetails', { couponId: ticketId, coupon: newCoupon }),
        },
        {
          text: 'Historique',
          onPress: () => navigation.navigate('MainTabs', { screen: 'Historique' }),
        },
        { text: 'Continuer', style: 'cancel' },
      ]
    );
  };

  const handleOpenLiveMatchPreview = () => {
    const first = buildMatchEvents()[0];
    navigation.navigate('YahtzeeLiveMatch', {
      event: first,
      isPreMatch: true,
    });
  };

  if (!hasAccess) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#0B2418',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
          paddingTop: 24 + topInset,
        }}
      >
        <StatusBar barStyle="light-content" {...({ translucent: true, backgroundColor: 'transparent' } as any)} />
        <Ionicons name="lock-closed" size={54} color="#EF4444" />
        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 14, textAlign: 'center' }}>
          Accès restreint
        </Text>
        <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', marginTop: 8, marginBottom: 22 }}>
          Votre compte n'a pas l'autorisation d'accéder au Studio Yahtzee Poker d'as.
        </Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ backgroundColor: '#EF4444', paddingVertical: 12, paddingHorizontal: 28, borderRadius: 10 }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const cardBg = theme.cardBackground || (isDark ? '#1B2532' : '#FFFFFF');
  const subtleBg = isDark ? '#131C26' : '#F1F5F9';
  const borderCol = theme.border || (isDark ? '#2A3747' : '#E2E8F0');
  const accentGreen = '#16874E';
  const primaryBlue = theme.primary || '#3E75C4';

  const getOptionsForGroup = (group: YahtzeeMarketGroupKey): YahtzeeMarketOption[] => {
    if (group === '1x2') return YAHTZEE_1X2_OPTIONS;
    if (group === 'result_and_hand') return YAHTZEE_RESULT_AND_HAND_OPTIONS;
    return YAHTZEE_WINNING_COMBO_OPTIONS;
  };

  return (
    <View style={[styles.container, { backgroundColor: screenBg }]}>
      <StatusBar
        animated
        barStyle={statusBarStyle}
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />

      {/* En-tête Studio Yahtzee */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: headerBg,
            borderBottomColor: borderCol,
            paddingTop: topInset + 10,
          },
        ]}
      >
        <View style={[styles.headerInner, contentContainerStyle]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={24} color={theme.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <View style={styles.headerTitleRow}>
              <YahtzeeDiceIcon
                size={20}
                color={isDark ? '#7DD3A8' : accentGreen}
                cutoutColor={headerBg}
              />
              <Text style={[styles.headerTitle, { color: theme.textPrimary }]} numberOfLines={1}>
                Yahtzee. Poker d'as
              </Text>
            </View>
            <Text style={[styles.headerSub, { color: theme.textSecondary }]}>
              Studio Multi-Manches • Cotes officielles 1xBet
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleOpenLiveMatchPreview}
            style={[styles.livePreviewBtn, { backgroundColor: accentGreen }]}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="dice-multiple" size={15} color="#FFFFFF" />
            <Text style={styles.livePreviewBtnText}>Direct</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          contentContainerStyle,
          { paddingBottom: 175 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Bloc Programmation (Horaires, Intervalle 1 min, Numéro de manche) */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleGroup}>
              <Ionicons name="time-outline" size={18} color={accentGreen} />
              <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
                Programmation & Tirages
              </Text>
            </View>
            <View style={styles.badgeGreen}>
              <Text style={styles.badgeGreenText}>1 MIN / MANCHE</Text>
            </View>
          </View>

          {/* Ligne Date/Heure pari + Date/Heure début */}
          <View style={styles.twoColRow}>
            <View style={styles.inputCol}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Date pari</Text>
              <TextInput
                value={placedDate}
                onChangeText={setPlacedDate}
                placeholder="JJ.MM.AAAA"
                placeholderTextColor={theme.textSecondary}
                style={[styles.inputBox, { backgroundColor: subtleBg, color: theme.textPrimary, borderColor: borderCol }]}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>Heure pari</Text>
              <TextInput
                value={placedTime}
                onChangeText={setPlacedTime}
                placeholder="HH:mm"
                placeholderTextColor={theme.textSecondary}
                style={[styles.inputBox, { backgroundColor: subtleBg, color: theme.textPrimary, borderColor: borderCol }]}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={[styles.fieldLabel, { color: theme.textSecondary }]}>№ départ</Text>
              <TextInput
                value={baseRoundNum}
                onChangeText={handleBaseRoundChange}
                keyboardType="number-pad"
                placeholder="483"
                placeholderTextColor={theme.textSecondary}
                style={[styles.inputBox, { backgroundColor: subtleBg, color: theme.textPrimary, borderColor: borderCol }]}
              />
            </View>
          </View>

          {/* Intervalle + Décalage rapide */}
          <View style={styles.intervalRow}>
            <Text style={[styles.fieldLabel, { color: theme.textSecondary, marginBottom: 0 }]}>
              Intervalle :
            </Text>
            <View style={styles.chipsWrap}>
              {[1, 2, 3, 5].map((m) => {
                const active = intervalMin === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => applyIntervalToAll(m)}
                    style={[
                      styles.smallChip,
                      {
                        backgroundColor: active ? accentGreen : subtleBg,
                        borderColor: active ? accentGreen : borderCol,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.smallChipText,
                        { color: active ? '#FFFFFF' : theme.textPrimary },
                      ]}
                    >
                      {m} min
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.shiftRow}>
            {[-5, -1, 1, 5].map((delta) => (
              <TouchableOpacity
                key={delta}
                onPress={() => handleQuickShift(delta)}
                style={[styles.shiftBtn, { backgroundColor: subtleBg, borderColor: borderCol }]}
              >
                <Text style={[styles.shiftBtnText, { color: theme.textPrimary }]}>
                  {delta > 0 ? `+${delta}m` : `${delta}m`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Cartes de chaque manche */}
        {rounds.map((round) => {
          const groupOptions = getOptionsForGroup(round.marketGroup);
          const isTwoCol = round.marketGroup !== '1x2';

          return (
            <View
              key={round.id}
              style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}
            >
              {/* En-tête manche */}
              <View style={styles.roundHeader}>
                <View style={styles.roundHeaderLeft}>
                  <View style={[styles.roundNumPill, { backgroundColor: 'rgba(22, 135, 78, 0.14)' }]}>
                    <Text style={[styles.roundNumPillText, { color: accentGreen }]}>
                      Manche {round.roundNumber}
                    </Text>
                  </View>
                  <Text style={[styles.roundTimeText, { color: theme.textSecondary }]}>
                    {round.timeString}
                  </Text>
                </View>

                <View style={styles.roundHeaderRight}>
                  <Text style={[styles.roundCodePrefix, { color: theme.textSecondary }]}>№</Text>
                  <TextInput
                    value={round.roundCode}
                    onChangeText={(txt) => handleChangeRoundCode(round.id, txt)}
                    keyboardType="number-pad"
                    style={[
                      styles.roundCodeInput,
                      {
                        backgroundColor: subtleBg,
                        color: theme.textPrimary,
                        borderColor: borderCol,
                      },
                    ]}
                  />
                  {rounds.length > 1 && (
                    <TouchableOpacity
                      onPress={() => handleRemoveRound(round.id)}
                      style={styles.removeRoundBtn}
                    >
                      <Ionicons name="trash-outline" size={17} color="#EF4444" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Face à face Player 1 VS Player 2 */}
              <View style={[styles.faceoffStrip, { backgroundColor: subtleBg }]}>
                <Text style={[styles.playerLabel, { color: theme.textPrimary }]}>Player 1</Text>
                <Text style={[styles.vsBadge, { color: accentGreen }]}>VS</Text>
                <Text style={[styles.playerLabel, { color: theme.textPrimary }]}>Player 2</Text>
              </View>

              {/* Onglets de marchés */}
              <View style={[styles.marketTabsRow, { backgroundColor: subtleBg }]}>
                {MARKET_TABS.map((tab) => {
                  const active = round.marketGroup === tab.key;
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      onPress={() => handleSelectMarketGroup(round.id, tab.key)}
                      style={[
                        styles.marketTabBtn,
                        active && { backgroundColor: primaryBlue },
                      ]}
                    >
                      <Text
                        style={[
                          styles.marketTabText,
                          { color: active ? '#FFFFFF' : theme.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Grille des cotes exactes de Palette_de_cote.mp4 */}
              <View style={[styles.optionsGrid, !isTwoCol && styles.optionsRowThree]}>
                {groupOptions.map((opt) => {
                  const selected = round.selectedOption.id === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      activeOpacity={0.8}
                      onPress={() => handleSelectOption(round.id, opt)}
                      style={[
                        styles.optionTile,
                        isTwoCol ? styles.optionTileHalf : styles.optionTileThird,
                        {
                          backgroundColor: selected
                            ? primaryBlue
                            : isDark
                              ? '#222F3E'
                              : '#EFF4FA',
                          borderColor: selected ? primaryBlue : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionName,
                          { color: selected ? '#FFFFFF' : theme.textSecondary },
                        ]}
                        numberOfLines={2}
                      >
                        {opt.optionLabel}
                      </Text>
                      <Text
                        style={[
                          styles.optionOdd,
                          { color: selected ? '#FFFFFF' : theme.textPrimary },
                        ]}
                      >
                        {formatCleanOdds(opt.odd)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Résumé pronostic sélectionné + ajustement cote */}
              <View style={[styles.selectedSummaryRow, { borderTopColor: borderCol }]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={[styles.selectedLabelCaption, { color: theme.textSecondary }]}>
                    Pronostic choisi
                  </Text>
                  <Text
                    style={[styles.selectedPredictionText, { color: theme.textPrimary }]}
                    numberOfLines={2}
                  >
                    {round.selectedOption.predictionLabel}
                  </Text>
                </View>
                <View style={styles.oddEditGroup}>
                  <Text style={[styles.selectedLabelCaption, { color: theme.textSecondary }]}>
                    Cote
                  </Text>
                  <TextInput
                    value={round.customOdd}
                    onChangeText={(txt) => handleChangeRoundOdd(round.id, txt)}
                    keyboardType="decimal-pad"
                    style={[
                      styles.oddEditInput,
                      {
                        backgroundColor: subtleBg,
                        color: theme.textPrimary,
                        borderColor: borderCol,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          );
        })}

        {/* Bouton + Ajouter une manche (Combiné) */}
        <TouchableOpacity
          onPress={handleAddRound}
          activeOpacity={0.85}
          style={[
            styles.addRoundBtn,
            {
              backgroundColor: cardBg,
              borderColor: accentGreen,
            },
          ]}
        >
          <Ionicons name="add-circle-outline" size={20} color={accentGreen} />
          <Text style={[styles.addRoundBtnText, { color: accentGreen }]}>
            Ajouter une manche suivante (+{intervalMin} min • Combiné)
          </Text>
        </TouchableOpacity>

        {/* Mise & Gains potentiels */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              Mise du ticket (₣)
            </Text>
            <Text style={[styles.totalOddPill, { color: primaryBlue }]}>
              Cote totale : {formatCleanOdds(totalOdd)}
            </Text>
          </View>

          <TextInput
            value={stake}
            onChangeText={(t) => setStake(t.replace(/[^0-9.,]/g, ''))}
            keyboardType="decimal-pad"
            placeholder="90"
            placeholderTextColor={theme.textSecondary}
            style={[
              styles.stakeInput,
              {
                backgroundColor: subtleBg,
                color: theme.textPrimary,
                borderColor: borderCol,
              },
            ]}
          />

          <View style={styles.quickStakesRow}>
            {QUICK_STAKES.map((q) => (
              <TouchableOpacity
                key={q}
                onPress={() => setStake(q)}
                style={[
                  styles.quickStakeChip,
                  {
                    backgroundColor: stake === q ? primaryBlue : subtleBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.quickStakeText,
                    { color: stake === q ? '#FFFFFF' : theme.textPrimary },
                  ]}
                >
                  {Number(q).toLocaleString('fr-FR')} ₣
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={[styles.payoutRow, { borderTopColor: borderCol }]}>
            <Text style={[styles.payoutLabel, { color: theme.textSecondary }]}>
              Gains potentiels ({rounds.length > 1 ? `Combiné ×${rounds.length}` : 'Simple'})
            </Text>
            <Text style={[styles.payoutValue, { color: Colors.success || '#22C55E' }]}>
              {potentialPayout.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ₣
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Barre d'actions inférieure fixe */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: cardBg,
            borderTopColor: borderCol,
            paddingBottom: Math.max(14, insets.bottom + 10),
          },
        ]}
      >
        <View style={[styles.bottomBarInner, contentContainerStyle]}>
          <TouchableOpacity
            onPress={handleAddToActiveCoupon}
            activeOpacity={0.85}
            style={[styles.secondaryActionBtn, { borderColor: primaryBlue, backgroundColor: isDark ? '#1A283A' : '#EAF2FC' }]}
          >
            <Ionicons name="ticket-outline" size={18} color={primaryBlue} />
            <Text style={[styles.secondaryActionText, { color: primaryBlue }]}>
              Vers Coupon
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleCreateDirectTicket}
            activeOpacity={0.85}
            style={[styles.primaryActionBtn, { backgroundColor: accentGreen }]}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryActionText}>Créer le Ticket</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 10,
    paddingHorizontal: 12,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  backBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 2,
  },
  livePreviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  livePreviewBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 12,
    gap: 12,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  badgeGreen: {
    backgroundColor: 'rgba(22, 135, 78, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeGreenText: {
    color: '#16874E',
    fontSize: 10,
    fontWeight: '800',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  inputCol: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 4,
  },
  inputBox: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  intervalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  chipsWrap: {
    flexDirection: 'row',
    gap: 6,
  },
  smallChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  smallChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  shiftRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shiftBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
  },
  shiftBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  roundHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  roundHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  roundNumPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  roundNumPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  roundTimeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  roundHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  roundCodePrefix: {
    fontSize: 12,
    fontWeight: '700',
  },
  roundCodeInput: {
    width: 58,
    borderWidth: 1,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 4,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  removeRoundBtn: {
    padding: 5,
    marginLeft: 2,
  },
  faceoffStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 7,
    borderRadius: 9,
    marginBottom: 10,
  },
  playerLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  vsBadge: {
    fontSize: 13,
    fontWeight: '900',
  },
  marketTabsRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    gap: 3,
    marginBottom: 10,
  },
  marketTabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  marketTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 7,
  },
  optionsRowThree: {
    flexWrap: 'nowrap',
  },
  optionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  optionTileHalf: {
    width: '48.8%',
  },
  optionTileThird: {
    flex: 1,
  },
  optionName: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
    paddingRight: 6,
  },
  optionOdd: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  selectedSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  selectedLabelCaption: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  selectedPredictionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  oddEditGroup: {
    width: 78,
  },
  oddEditInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  addRoundBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.4,
    borderStyle: 'dashed',
  },
  addRoundBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  totalOddPill: {
    fontSize: 13,
    fontWeight: '800',
  },
  stakeInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 9,
  },
  quickStakesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  quickStakeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  quickStakeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  payoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  payoutLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  payoutValue: {
    fontSize: 16.5,
    fontWeight: '900',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    paddingHorizontal: 12,
  },
  bottomBarInner: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.2,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '800',
  },
  primaryActionBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
