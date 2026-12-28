import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
  Platform,
  useWindowDimensions,
  Alert,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { useThemeStore } from '../stores/themeStore';
import { useCouponStore } from '../store/couponStore';
import { useResponsive } from '../utils/responsive';
import { getTopSafeInset, useSystemTopBar } from '../utils/systemTopBar';
import { MatchEvent, YahtzeeRoundResult } from '../types/bet';
import { formatCleanOdds } from '../utils/oddsFormatter';
import {
  YAHTZEE_1X2_OPTIONS,
  YAHTZEE_RESULT_AND_HAND_OPTIONS,
  YAHTZEE_WINNING_COMBO_OPTIONS,
  YahtzeeMarketOption,
  evaluateYahtzeeHand,
  generateYahtzeeDrawForPrediction,
  generateYahtzeeRoundNumber,
} from '../utils/yahtzeeEngine';
import {
  YahtzeeCasinoHeaderArt,
  YahtzeeDiceCup,
  YahtzeeDiceIcon,
  YahtzeeDieFace,
  YahtzeePlayerAvatar,
} from '../components/yahtzee/YahtzeeIcons';
import { addMinutesToSchedule, getCurrentDateString, getCurrentTimeString } from '../utils/scheduleHelper';
import { combineDateAndTime } from '../utils/dateFormatter';

function formatHHMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function YahtzeeLiveMatchScreen({ route, navigation }: any) {
  const passedEvent: MatchEvent | undefined = route?.params?.event;
  const forcePreMatch: boolean | undefined = route?.params?.isPreMatch;
  const forceFinished: boolean | undefined = route?.params?.isFinished;

  const { currentTheme } = useThemeStore();
  const isDark = Boolean(currentTheme?.isDark);
  const { width: windowWidth } = useWindowDimensions();
  const {
    insets,
    contentContainerStyle,
    bottomTabBarHeight,
    isNarrowPhone,
  } = useResponsive();
  const topInset = getTopSafeInset(insets.top);

  useSystemTopBar('#133D29', 'light-content');

  const { activeEvents: couponEvents, addEvent: addEventToCoupon, removeEvent: removeEventFromCoupon } =
    useCouponStore();

  // Détermination de l'état de la manche (PRE_MATCH / LIVE / FINISHED)
  const initialRoundCode = String(
    passedEvent?.roundCode || route?.params?.roundCode || generateYahtzeeRoundNumber(0)
  );
  const [roundCode, setRoundCode] = useState<string>(initialRoundCode);

  const initialFinished = Boolean(
    forceFinished ||
      (!forcePreMatch &&
        passedEvent &&
        ['Gain', 'Payé', 'Gagné', 'Perdu', 'Perte'].includes(String(passedEvent.status || '')))
  );

  const [matchPhase, setMatchPhase] = useState<'prematch' | 'live' | 'finished'>(() => {
    if (initialFinished) return 'finished';
    if (forcePreMatch) return 'prematch';
    return passedEvent?.yahtzeeResult && !forcePreMatch && initialFinished
      ? 'finished'
      : 'prematch';
  });

  // Compte à rebours avant début du match (ex: 00:01:21 comme dans Palette_de_cote.mp4)
  const [countdownSec, setCountdownSec] = useState<number>(() => {
    if (passedEvent?.startDate) {
      const ts = Date.parse(passedEvent.startDate);
      if (!Number.isNaN(ts)) {
        const diff = Math.floor((ts - Date.now()) / 1000);
        if (diff > 5 && diff <= 3600) return diff;
      }
    }
    return 81; // 00:01:21 par défaut
  });

  // Résultat du tirage de dés (exactement cohérent avec le ticket ou simulé en direct)
  const [yahtzeeResult, setYahtzeeResult] = useState<YahtzeeRoundResult>(() => {
    if (passedEvent?.yahtzeeResult) return passedEvent.yahtzeeResult;
    const isLost = ['Perdu', 'Perte'].includes(String(passedEvent?.status || ''));
    return generateYahtzeeDrawForPrediction(
      passedEvent?.prediction || '1X2. V1',
      !isLost,
      `${passedEvent?.id || initialRoundCode}`
    );
  });

  // État UI des marchés
  const [marketFilter, setMarketFilter] = useState<'all' | 'popular'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [pinned, setPinned] = useState<Record<string, boolean>>({
    result_and_hand: true,
    '1x2': false,
    winning_combination: false,
  });

  // Synchronisation lorsque l'utilisateur ouvre une manche suivante
  useEffect(() => {
    if (matchPhase !== 'prematch') return;
    const timer = setInterval(() => {
      setCountdownSec((prev) => (prev > 1 ? prev - 1 : 60));
    }, 1000);
    return () => clearInterval(timer);
  }, [matchPhase]);

  const evalP1 = useMemo(
    () => evaluateYahtzeeHand(yahtzeeResult.player1Dice),
    [yahtzeeResult.player1Dice]
  );
  const evalP2 = useMemo(
    () => evaluateYahtzeeHand(yahtzeeResult.player2Dice),
    [yahtzeeResult.player2Dice]
  );

  const p1HighlightSet = useMemo(() => new Set(evalP1.highlightedIndices), [evalP1]);
  const p2HighlightSet = useMemo(() => new Set(evalP2.highlightedIndices), [evalP2]);

  const winnerBannerText =
    yahtzeeResult.winner === 1
      ? 'LE JOUEUR 1 GAGNE'
      : yahtzeeResult.winner === 2
        ? 'LE JOUEUR 2 GAGNE'
        : 'MATCH NUL';

  // Filtrage des marchés selon "Tous les marchés" / "Populaires" + Recherche
  const filterOptions = (list: YahtzeeMarketOption[]): YahtzeeMarketOption[] => {
    const q = searchQuery.trim().toLowerCase();
    return list.filter((opt) => {
      if (marketFilter === 'popular' && !opt.popular) return false;
      if (q && !opt.optionLabel.toLowerCase().includes(q) && !opt.marketTitle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  };

  const resultAndHandOpts = useMemo(
    () => filterOptions(YAHTZEE_RESULT_AND_HAND_OPTIONS),
    [marketFilter, searchQuery]
  );
  const oneXTwoOpts = useMemo(
    () => filterOptions(YAHTZEE_1X2_OPTIONS),
    [marketFilter, searchQuery]
  );
  const winningComboOpts = useMemo(
    () => filterOptions(YAHTZEE_WINNING_COMBO_OPTIONS),
    [marketFilter, searchQuery]
  );

  const buildEventIdForRound = (code: string, optId: string) =>
    `yahtzee_${code}_${optId}`;

  const isOptionInCoupon = (opt: YahtzeeMarketOption): boolean => {
    return couponEvents.some(
      (ev) =>
        (ev.roundCode === roundCode || ev.id === buildEventIdForRound(roundCode, opt.id)) &&
        String(ev.prediction || '').toLowerCase() === opt.predictionLabel.toLowerCase()
    );
  };

  const handleToggleOption = (opt: YahtzeeMarketOption, targetCode = roundCode) => {
    const existing = couponEvents.find(
      (ev) =>
        (ev.roundCode === targetCode || ev.id === buildEventIdForRound(targetCode, opt.id)) &&
        String(ev.prediction || '').toLowerCase() === opt.predictionLabel.toLowerCase()
    );

    try {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    } catch {
      // noop
    }

    if (existing) {
      removeEventFromCoupon(existing.id);
      return;
    }

    const baseTime = addMinutesToSchedule(
      getCurrentDateString(),
      getCurrentTimeString(),
      Math.max(1, Math.ceil(countdownSec / 60))
    );
    const combined = combineDateAndTime(baseTime.dateStr, baseTime.timeStr);

    const newEv: MatchEvent = {
      id: buildEventIdForRound(targetCode, opt.id),
      sport: 'Yahtzee',
      league: "Yahtzee. Poker d'as",
      date: combined.formatted,
      startDate: new Date(Date.now() + Math.max(40, countdownSec) * 1000).toISOString(),
      matchTime: baseTime.timeStr,
      matchDate: baseTime.dateStr,
      homeTeam: { name: 'Player 1' },
      awayTeam: { name: 'Player 2' },
      prediction: opt.predictionLabel,
      odd: opt.odd,
      status: 'Accepté',
      roundCode: targetCode,
      badge: 'YAHTZEE',
      gameCategory: 'yahtzee',
      isYahtzee: true,
      isLive: true,
      durationSeconds: 60,
    };

    addEventToCoupon(newEv);
  };

  const handleSimulateRoll = () => {
    const fresh = generateYahtzeeDrawForPrediction(
      '1X2. V1',
      Math.random() > 0.45,
      `${roundCode}_${Date.now()}`
    );
    setYahtzeeResult(fresh);
    setMatchPhase((prev) => (prev === 'prematch' ? 'finished' : 'prematch'));
  };

  const handleOpenNextRound = (nextCode: string, offsetMinutes: number) => {
    setRoundCode(nextCode);
    setCountdownSec(offsetMinutes * 60 + 21);
    setMatchPhase('prematch');
    setYahtzeeResult(generateYahtzeeDrawForPrediction('1X2. V1', true, `next_${nextCode}`));
  };

  const nextRoundNum = (parseInt(roundCode, 10) || 483) + 1;
  const upcomingRounds = [
    { code: String(nextRoundNum), minutes: 1 },
    { code: String(nextRoundNum + 1), minutes: 2 },
    { code: String(nextRoundNum + 2), minutes: 3 },
  ];

  const sheetBg = isDark ? '#141D28' : '#EFF3F8';
  const cardSurface = isDark ? '#1C2736' : '#FFFFFF';
  const tileBg = isDark ? '#253344' : '#EEF2F7';
  const primaryBlue = currentTheme?.primary || '#3E75C4';
  const titleColor = isDark ? '#F1F5F9' : '#0D2642';
  const mutedText = isDark ? '#8FA3B8' : '#6A8096';

  const dieSize = isNarrowPhone ? 24 : 28;
  const showDiceTable = matchPhase === 'finished' || matchPhase === 'live';

  const renderSectionHeader = (key: string, title: string) => {
    const isPinned = Boolean(pinned[key]);
    const isCollapsed = Boolean(collapsed[key]);
    return (
      <View style={styles.marketSectionHeader}>
        <Text style={[styles.marketSectionTitle, { color: titleColor }]}>{title}</Text>
        <View style={styles.marketSectionIcons}>
          <TouchableOpacity
            onPress={() => setPinned((p) => ({ ...p, [key]: !p[key] }))}
            style={[
              styles.roundHeaderIconBtn,
              {
                backgroundColor: isPinned ? primaryBlue : isDark ? '#253344' : '#EBF1F8',
              },
            ]}
          >
            <MaterialCommunityIcons
              name="pin"
              size={15}
              color={isPinned ? '#FFFFFF' : primaryBlue}
              style={{ transform: [{ rotate: '45deg' }] }}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setCollapsed((c) => ({ ...c, [key]: !c[key] }))}
            style={[
              styles.roundHeaderIconBtn,
              { backgroundColor: isDark ? '#253344' : '#EBF1F8' },
            ]}
          >
            <Ionicons
              name={isCollapsed ? 'chevron-down' : 'chevron-up'}
              size={16}
              color={primaryBlue}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar
        animated
        barStyle="light-content"
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />

      {/* Zone supérieure Casino Vert (fond dés + gobelet) */}
      <View style={[styles.heroArea, { paddingTop: topInset }]}>
        <YahtzeeCasinoHeaderArt width={windowWidth} height={showDiceTable ? 480 : 300} />

        {/* Barre supérieure : <  Yahtzee  ⚡ ••• */}
        <View style={[styles.topBar, contentContainerStyle]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.topIconBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
              <Path
                d="M15 19L8 12L15 5"
                stroke="#FFFFFF"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </TouchableOpacity>

          <Text style={styles.topTitle}>Yahtzee</Text>

          <View style={styles.topRightActions}>
            <TouchableOpacity
              onPress={handleSimulateRoll}
              style={styles.topIconBtn}
              accessibilityLabel="Basculer aperçu tirage / marchés"
            >
              <Ionicons name="flash" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  "Yahtzee. Poker d'as",
                  `Manche № ${roundCode}\nBasculer entre la vue des dés et les cotes avec l'icône éclair ⚡.`
                )
              }
              style={styles.topIconBtn}
            >
              <Ionicons name="ellipsis-horizontal" size={21} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Carte scoreboard sombre semi-transparente (fidèle à yahtzee3.jpg & f_01) */}
        <View style={[styles.scoreboardCard, contentContainerStyle]}>
          <View style={styles.scoreboardBadgesRow}>
            <View style={styles.diceBadgeBox}>
              <YahtzeeDiceIcon size={22} variant="color" />
            </View>
            <View style={styles.tournamentPill}>
              <Ionicons name="trophy" size={14} color="#FFFFFF" />
              <Text style={styles.tournamentPillText}>Poker d'as</Text>
            </View>
          </View>

          <View style={styles.playersRow}>
            <View style={styles.playerCol}>
              <YahtzeePlayerAvatar variant="live" size={58} />
              <Text style={styles.playerName}>Player 1</Text>
            </View>

            <View style={styles.centerScoreCol}>
              {showDiceTable ? (
                <View style={styles.scoreBox}>
                  <Text style={styles.scoreNum}>{yahtzeeResult.score1}</Text>
                  <Text style={styles.scoreColon}>:</Text>
                  <Text style={styles.scoreNum}>{yahtzeeResult.score2}</Text>
                </View>
              ) : (
                <Text style={styles.heroVsText}>VS</Text>
              )}
            </View>

            <View style={styles.playerCol}>
              <YahtzeePlayerAvatar variant="live" size={58} />
              <Text style={styles.playerName}>Player 2</Text>
            </View>
          </View>

          {!showDiceTable && (
            <Text style={styles.countdownLine}>
              Le match commence dans {formatHHMMSS(countdownSec)}
            </Text>
          )}
          <Text style={styles.roundNumberLabel}>№ {roundCode}</Text>
        </View>

        {/* Plateau Tapis Vert avec les 5 dés blancs (P1) et 5 dés noirs (P2) + gobelets (yahtzee3.jpg) */}
        {showDiceTable && (
          <View style={[styles.tableCard, contentContainerStyle]}>
            <View style={styles.tableHeaderRow}>
              <Text style={styles.tableHeaderPlayer}>Player 1</Text>
              <Text style={styles.tableHeaderStatus}>
                {matchPhase === 'finished' ? 'Match fini' : 'En direct'}
              </Text>
              <Text style={styles.tableHeaderPlayer}>Player 2</Text>
            </View>

            {/* Rangée des 10 dés : 5 blancs + 5 noirs */}
            <View style={styles.diceArenaRow}>
              <View style={styles.playerDiceGroup}>
                {yahtzeeResult.player1Dice.map((val, idx) => (
                  <YahtzeeDieFace
                    key={`p1_${idx}`}
                    value={val}
                    side="white"
                    highlighted={p1HighlightSet.has(idx)}
                    size={dieSize}
                  />
                ))}
              </View>

              <View style={styles.diceCenterSpacer} />

              <View style={styles.playerDiceGroup}>
                {yahtzeeResult.player2Dice.map((val, idx) => (
                  <YahtzeeDieFace
                    key={`p2_${idx}`}
                    value={val}
                    side="black"
                    highlighted={p2HighlightSet.has(idx)}
                    size={dieSize}
                  />
                ))}
              </View>
            </View>

            {/* Libellés des combinaisons sous chaque joueur */}
            <View style={styles.combosRow}>
              <Text style={styles.comboNameText} numberOfLines={1}>
                {evalP1.tableLabel}
              </Text>
              <Text style={styles.comboNameText} numberOfLines={1}>
                {evalP2.tableLabel}
              </Text>
            </View>

            {/* Résultat central + Gobelets inclinés blanc & noir */}
            <View style={styles.cupsAndWinnerZone}>
              <View style={styles.leftCupWrap}>
                <YahtzeeDiceCup side="left" size={76} />
              </View>

              <Text style={styles.winnerBanner}>{winnerBannerText}</Text>

              <View style={styles.rightCupWrap}>
                <YahtzeeDiceCup side="right" size={76} />
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Feuille inférieure arrondie : Marchés & Cotes (Pré-match) ou Prochaines manches (Terminé) */}
      <View style={[styles.bottomSheet, { backgroundColor: sheetBg }]}>
        <View style={styles.sheetHandle} />

        <ScrollView
          contentContainerStyle={[
            styles.sheetScrollContent,
            contentContainerStyle,
            { paddingBottom: bottomTabBarHeight + 28 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {showDiceTable ? (
            <>
              <Text style={[styles.finishedNoticeText, { color: mutedText }]}>
                La partie est terminée.{'\n'}Voici une sélection d'autres évènements susceptibles de vous intéresser.
              </Text>

              {upcomingRounds.map((next) => (
                <TouchableOpacity
                  key={next.code}
                  activeOpacity={0.86}
                  onPress={() => handleOpenNextRound(next.code, next.minutes)}
                  style={[styles.nextEventCard, { backgroundColor: cardSurface }]}
                >
                  <View style={styles.nextEventHeader}>
                    <View style={styles.nextEventTitleGroup}>
                      <YahtzeeDiceIcon
                        size={18}
                        color={isDark ? '#8FA3B8' : '#6A839C'}
                        cutoutColor={cardSurface}
                      />
                      <Text style={[styles.nextEventTitle, { color: mutedText }]}>
                        Poker d'as. {next.code}
                      </Text>
                    </View>
                    <Ionicons name="star-outline" size={18} color={primaryBlue} />
                  </View>

                  <View style={styles.nextEventBody}>
                    <Text style={[styles.nextEventPlayers, { color: titleColor }]}>
                      Player 1 — Player 2
                    </Text>
                    <View style={styles.nextEventLiveBadge}>
                      <Text style={styles.nextEventLiveBadgeText}>EN DIRECT</Text>
                    </View>
                  </View>

                  <View style={styles.nextEventQuickOdds}>
                    {YAHTZEE_1X2_OPTIONS.map((opt) => {
                      const active = couponEvents.some(
                        (ev) =>
                          ev.roundCode === next.code &&
                          ev.prediction.toLowerCase() === opt.predictionLabel.toLowerCase()
                      );
                      return (
                        <TouchableOpacity
                          key={opt.id}
                          activeOpacity={0.8}
                          onPress={() => handleToggleOption(opt, next.code)}
                          style={[
                            styles.quickOddChip,
                            { backgroundColor: active ? primaryBlue : tileBg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.quickOddLabel,
                              { color: active ? '#FFFFFF' : mutedText },
                            ]}
                          >
                            {opt.optionLabel}
                          </Text>
                          <Text
                            style={[
                              styles.quickOddVal,
                              { color: active ? '#FFFFFF' : titleColor },
                            ]}
                          >
                            {formatCleanOdds(opt.odd)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </TouchableOpacity>
              ))}
            </>
          ) : (
            <>
              {/* Pilules Tous les marchés | Populaires */}
              <View style={styles.filterPillsRow}>
                <TouchableOpacity
                  onPress={() => setMarketFilter('all')}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: marketFilter === 'all' ? primaryBlue : cardSurface,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      { color: marketFilter === 'all' ? '#FFFFFF' : titleColor },
                    ]}
                  >
                    Tous les marchés
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setMarketFilter('popular')}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: marketFilter === 'popular' ? primaryBlue : cardSurface,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="decagram"
                    size={16}
                    color={marketFilter === 'popular' ? '#FFFFFF' : primaryBlue}
                    style={{ marginRight: 5 }}
                  />
                  <Text
                    style={[
                      styles.filterPillText,
                      { color: marketFilter === 'popular' ? '#FFFFFF' : titleColor },
                    ]}
                  >
                    Populaires
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Onglet Temps réglementaire */}
              <View style={[styles.periodTabBar, { borderBottomColor: isDark ? '#243140' : '#DCE4EE' }]}>
                <View style={[styles.periodTabActive, { borderBottomColor: primaryBlue }]}>
                  <Text style={[styles.periodTabText, { color: titleColor }]}>
                    Temps réglementaire
                  </Text>
                </View>
              </View>

              {/* Barre Recherche (comme dans f_08 / f_09 de Palette_de_cote.mp4) */}
              <View
                style={[
                  styles.searchBar,
                  { backgroundColor: isDark ? '#202C3B' : '#DCE4EE' },
                ]}
              >
                <Ionicons name="search" size={17} color={mutedText} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Recherche"
                  placeholderTextColor={mutedText}
                  style={[styles.searchInput, { color: titleColor }]}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={17} color={mutedText} />
                  </TouchableOpacity>
                )}
              </View>

              {/* 1. Résultat Et Main Gagnante */}
              {resultAndHandOpts.length > 0 && (
                <View style={[styles.marketCard, { backgroundColor: cardSurface }]}>
                  {renderSectionHeader('result_and_hand', 'Résultat Et Main Gagnante')}
                  {!collapsed.result_and_hand && (
                    <View style={styles.marketGridTwoCol}>
                      {resultAndHandOpts.map((opt) => {
                        const active = isOptionInCoupon(opt);
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            activeOpacity={0.8}
                            onPress={() => handleToggleOption(opt)}
                            style={[
                              styles.marketOptionBtn,
                              styles.marketOptionHalf,
                              { backgroundColor: active ? primaryBlue : tileBg },
                            ]}
                          >
                            <Text
                              style={[
                                styles.marketOptionLabel,
                                { color: active ? '#FFFFFF' : mutedText },
                              ]}
                              numberOfLines={3}
                            >
                              {opt.optionLabel}
                            </Text>
                            <Text
                              style={[
                                styles.marketOptionOdd,
                                { color: active ? '#FFFFFF' : titleColor },
                              ]}
                            >
                              {formatCleanOdds(opt.odd)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}

              {/* 2. 1X2 */}
              {oneXTwoOpts.length > 0 && (
                <View style={[styles.marketCard, { backgroundColor: cardSurface }]}>
                  {renderSectionHeader('1x2', '1X2')}
                  {!collapsed['1x2'] && (
                    <View style={styles.marketRowThree}>
                      {oneXTwoOpts.map((opt) => {
                        const active = isOptionInCoupon(opt);
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            activeOpacity={0.8}
                            onPress={() => handleToggleOption(opt)}
                            style={[
                              styles.marketOptionBtn,
                              styles.marketOptionThird,
                              { backgroundColor: active ? primaryBlue : tileBg },
                            ]}
                          >
                            <Text
                              style={[
                                styles.marketOptionLabel,
                                { color: active ? '#FFFFFF' : mutedText },
                              ]}
                            >
                              {opt.optionLabel}
                            </Text>
                            <Text
                              style={[
                                styles.marketOptionOdd,
                                { color: active ? '#FFFFFF' : titleColor },
                              ]}
                            >
                              {formatCleanOdds(opt.odd)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}

              {/* 3. Combinaison gagnante */}
              {winningComboOpts.length > 0 && (
                <View style={[styles.marketCard, { backgroundColor: cardSurface }]}>
                  {renderSectionHeader('winning_combination', 'Combinaison gagnante')}
                  {!collapsed.winning_combination && (
                    <View style={styles.marketGridTwoCol}>
                      {winningComboOpts.map((opt) => {
                        const active = isOptionInCoupon(opt);
                        return (
                          <TouchableOpacity
                            key={opt.id}
                            activeOpacity={0.8}
                            onPress={() => handleToggleOption(opt)}
                            style={[
                              styles.marketOptionBtn,
                              styles.marketOptionHalf,
                              { backgroundColor: active ? primaryBlue : tileBg },
                            ]}
                          >
                            <Text
                              style={[
                                styles.marketOptionLabel,
                                { color: active ? '#FFFFFF' : mutedText },
                              ]}
                              numberOfLines={2}
                            >
                              {opt.optionLabel}
                            </Text>
                            <Text
                              style={[
                                styles.marketOptionOdd,
                                { color: active ? '#FFFFFF' : titleColor },
                              ]}
                            >
                              {formatCleanOdds(opt.odd)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#133D29',
  },
  heroArea: {
    paddingHorizontal: 10,
    paddingBottom: 12,
    overflow: 'hidden',
  },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 6,
  },
  topIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 17.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  scoreboardCard: {
    width: '100%',
    borderRadius: 18,
    backgroundColor: 'rgba(8, 22, 16, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
  },
  scoreboardBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  diceBadgeBox: {
    width: 34,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tournamentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  tournamentPillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  playersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  playerCol: {
    alignItems: 'center',
    gap: 8,
    minWidth: 84,
  },
  playerName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  centerScoreCol: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
  },
  heroVsText: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  scoreBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  scoreNum: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  scoreColon: {
    color: '#CBD5E1',
    fontSize: 17,
    fontWeight: '700',
  },
  countdownLine: {
    color: '#F1F5F9',
    fontSize: 13.5,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 2,
  },
  roundNumberLabel: {
    color: 'rgba(226, 232, 240, 0.65)',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 3,
  },
  tableCard: {
    width: '100%',
    marginTop: 10,
    borderRadius: 18,
    backgroundColor: '#155437',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 12,
    paddingHorizontal: 10,
    overflow: 'hidden',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginBottom: 14,
  },
  tableHeaderPlayer: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  tableHeaderStatus: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  diceArenaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerDiceGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  diceCenterSpacer: {
    width: 10,
  },
  combosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingHorizontal: 6,
  },
  comboNameText: {
    flex: 1,
    textAlign: 'center',
    color: '#E2F3EA',
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  cupsAndWinnerZone: {
    height: 110,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    marginTop: 4,
  },
  winnerBanner: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    textAlign: 'center',
    marginBottom: 22,
  },
  leftCupWrap: {
    position: 'absolute',
    left: -14,
    bottom: -14,
  },
  rightCupWrap: {
    position: 'absolute',
    right: -14,
    bottom: -14,
  },
  bottomSheet: {
    flex: 1,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
  },
  sheetHandle: {
    width: 34,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#C5D1DE',
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 6,
  },
  sheetScrollContent: {
    paddingHorizontal: 10,
    paddingTop: 6,
    gap: 10,
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  filterPillText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  periodTabBar: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  periodTabActive: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 2.5,
  },
  periodTabText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 11,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  marketCard: {
    borderRadius: 16,
    padding: 12,
  },
  marketSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  marketSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
    paddingRight: 8,
  },
  marketSectionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roundHeaderIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marketGridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 9,
  },
  marketRowThree: {
    flexDirection: 'row',
    gap: 8,
  },
  marketOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 11,
    minHeight: 46,
  },
  marketOptionHalf: {
    width: '48.7%',
  },
  marketOptionThird: {
    flex: 1,
  },
  marketOptionLabel: {
    fontSize: 12.5,
    fontWeight: '500',
    flex: 1,
    paddingRight: 6,
    lineHeight: 16,
  },
  marketOptionOdd: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  finishedNoticeText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  nextEventCard: {
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  nextEventHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextEventTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  nextEventTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  nextEventBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  nextEventPlayers: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  nextEventLiveBadge: {
    backgroundColor: '#E53935',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  nextEventLiveBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  nextEventQuickOdds: {
    flexDirection: 'row',
    gap: 8,
  },
  quickOddChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
  },
  quickOddLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  quickOddVal: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
