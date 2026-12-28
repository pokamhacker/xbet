import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Alert,
  Image,
  StatusBar,
  Modal,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackArrowIcon } from '../components/common/BackArrowIcon';
import { TeamLogo } from '../components/common/TeamLogo';
import { useThemeStore } from '../stores/themeStore';
import {
  getHeaderBgColor,
  getScreenBgColor,
  getStatusBarStyleForTheme,
} from '../theme/themes';
import { getTopSafeInset, useSystemTopBar } from '../utils/systemTopBar';
import { useResponsive } from '../utils/responsive';
import { useBetStore } from '../store/useBetStore';
import { useCouponStore } from '../store/couponStore';
import { useAuthStore } from '../store/authStore';
import {
  FIFA_LEAGUES_LIST,
  FifaLeague,
  FifaTeamData,
  getFifaLeagueLogo,
} from '../constants/fifaLeagues';
import {
  getCurrentDateString,
  getCurrentTimeString,
  addMinutesToSchedule,
} from '../utils/scheduleHelper';
import { formatCleanOdds } from '../utils/oddsFormatter';
import {
  FifaCombineDraftEvent,
  FifaCombineMode,
  FifaOptionCategory,
  FifaPeriodKey,
  FifaPeriodPreference,
  FifaExactScoreRange,
  FIFA_OPTION_CATEGORY_META,
  getTeamsForFifaLeague,
  getFifaLeagueByIdOrName,
  getFifaOptionsForCategory,
  estimateFifaExactScoreOdd,
  applyFifaPeriodSuffix,
  buildMatchupKey,
  generateRandomFifaDraftEvent,
  syncFifaDraftSchedule,
  buildFifaCombineBetSlip,
} from '../utils/fifaCombineGenerator';

const EVENT_COUNT_PRESETS = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
const INTERVAL_PRESETS = [0, 2, 3, 5, 6, 8, 10, 15, 30];
const STAKE_PRESETS = ['500', '1000', '2000', '5000', '10000', '50000'];

const DEFAULT_MULTI_OPTIONS: FifaOptionCategory[] = ['victoire', 'total', 'btts_plus'];

export default function StudioFifaCombineScreen({ navigation }: any) {
  const { currentTheme } = useThemeStore();
  const insets = useSafeAreaInsets();
  const {
    contentContainerStyle,
    modalSheetStyle,
    isSmallDevice,
    horizontalPadding,
    font,
  } = useResponsive();
  const isDark = Boolean(currentTheme?.isDark);
  const headerBg = getHeaderBgColor(currentTheme);
  const screenBg = getScreenBgColor(currentTheme);
  const statusBarStyle = getStatusBarStyleForTheme(currentTheme, headerBg);
  const topInset = getTopSafeInset(insets.top);

  const hasAccess = useAuthStore((s) => s.hasAccessToFeature('studio_match'));
  useSystemTopBar(headerBg, statusBarStyle, hasAccess);

  useEffect(() => {
    if (!hasAccess) {
      Alert.alert(
        'Accès restreint',
        "Vous n'avez pas l'autorisation d'accéder au Studio Combiné FIFA. Veuillez contacter votre administrateur.",
        [{ text: 'Compris', onPress: () => navigation.goBack() }]
      );
    }
  }, [hasAccess, navigation]);

  const { addCoupon } = useBetStore();
  const { clearCoupon, addEvent: addCouponStoreEvent, setStake: setCouponStoreStake, setTicketType } =
    useCouponStore();

  // Palette dynamique multi-thèmes
  const primary = currentTheme?.primary || '#2563EB';
  const primaryText = currentTheme?.colors?.primaryText || '#FFFFFF';
  const cardBg = currentTheme?.cardBackground || (isDark ? '#1E242B' : '#FFFFFF');
  const surfaceBg = isDark ? '#161B22' : '#F8FAFC';
  const borderCol = currentTheme?.border || (isDark ? '#2D3540' : '#E2E8F0');
  const textPrimary = currentTheme?.textPrimary || (isDark ? '#F8FAFC' : '#0F172A');
  const textSecondary = currentTheme?.textSecondary || (isDark ? '#94A3B8' : '#64748B');
  const primarySoftBg =
    currentTheme?.primarySoft || (isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(37, 99, 235, 0.09)');

  // 1. Mode & Options FIFA
  const [combineMode, setCombineMode] = useState<FifaCombineMode>('exact_score');
  const [enabledOptions, setEnabledOptions] = useState<FifaOptionCategory[]>(DEFAULT_MULTI_OPTIONS);
  const [periodPreference, setPeriodPreference] = useState<FifaPeriodPreference>('regular');
  const [exactScoreRange, setExactScoreRange] = useState<FifaExactScoreRange>('high_fifa');

  // 2. Nombre d'événements & Horaires / Intervalle
  const [totalEventsCount, setTotalEventsCount] = useState<number>(4);
  const [placedDate, setPlacedDate] = useState<string>(() => getCurrentDateString());
  const [placedTime, setPlacedTime] = useState<string>(() => getCurrentTimeString());
  const [startDate, setStartDate] = useState<string>(() => getCurrentDateString());
  const [startTime, setStartTime] = useState<string>(() => getCurrentTimeString());
  const [intervalMinutes, setIntervalMinutes] = useState<number>(6);
  const [intervalInput, setIntervalInput] = useState<string>('6');

  // 3. Liste des événements du combiné (indices 0 & 1 = personnalisables en priorité, 2..N-1 = hasard + éditables)
  const [events, setEvents] = useState<FifaCombineDraftEvent[]>(() => {
    const initDate = getCurrentDateString();
    const initTime = getCurrentTimeString();
    const used = new Set<string>();
    const usedPreds = new Set<string>();
    const initial: FifaCombineDraftEvent[] = [];
    for (let i = 0; i < 4; i++) {
      const preferredLeague = FIFA_LEAGUES_LIST[i % FIFA_LEAGUES_LIST.length];
      initial.push(
        generateRandomFifaDraftEvent({
          index: i,
          isManualPinned: i < 2,
          mode: 'exact_score',
          enabledOptions: DEFAULT_MULTI_OPTIONS,
          periodPreference: 'regular',
          exactScoreRange: 'high_fifa',
          matchDate: initDate,
          matchTime: initTime,
          usedMatchupKeys: used,
          usedPredictionKeys: usedPreds,
          preferredLeague,
        })
      );
    }
    return syncFifaDraftSchedule(initial, initDate, initTime, 6);
  });

  // État d'édition pour les 2 premiers événements (0 ou 1) et slot actif Domicile/Extérieur
  const [activePinnedIndex, setActivePinnedIndex] = useState<0 | 1>(0);
  const [activeTeamSlot, setActiveTeamSlot] = useState<'home' | 'away'>('home');

  // Modale d'édition rapide d'un événement auto-généré (#3 à #N)
  const [editingTailIndex, setEditingTailIndex] = useState<number | null>(null);
  const [tailTeamSlot, setTailTeamSlot] = useState<'home' | 'away'>('home');

  // 4. Identité, Mise & Cashout
  const [customTicketId, setCustomTicketId] = useState<string>('');
  const [isLiveBadge, setIsLiveBadge] = useState<boolean>(true);
  const [liveElapsedInput, setLiveElapsedInput] = useState<string>('02:15');
  const [stake, setStake] = useState<string>('1000');
  const [enableCashout, setEnableCashout] = useState<boolean>(true);
  const [customCashoutAmount, setCustomCashoutAmount] = useState<string>('');

  // Synchronise les horaires dès que startDate, startTime ou intervalMinutes changent
  const applyScheduleToAll = useCallback(
    (nextStartDate: string, nextStartTime: string, nextInterval: number) => {
      setEvents((prev) => syncFifaDraftSchedule(prev, nextStartDate, nextStartTime, nextInterval));
    },
    []
  );

  // Changer le nombre total d'événements (2 à 20) en préservant les 2 premiers intacts
  const handleSetTotalEvents = useCallback(
    (rawCount: number) => {
      const clamped = Math.max(2, Math.min(20, Math.round(rawCount)));
      setTotalEventsCount(clamped);
      setEvents((prev) => {
        const next = prev.slice(0, clamped);
        const used = new Set<string>(
          next.map((ev) => buildMatchupKey(ev.leagueId, ev.homeTeam.name, ev.awayTeam.name))
        );
        const usedPreds = new Set<string>(
          next.map((ev) => `${ev.exactHome}-${ev.exactAway}`)
        );
        while (next.length < clamped) {
          next.push(
            generateRandomFifaDraftEvent({
              index: next.length,
              isManualPinned: next.length < 2,
              mode: combineMode,
              enabledOptions,
              periodPreference,
              exactScoreRange,
              matchDate: startDate,
              matchTime: startTime,
              usedMatchupKeys: used,
              usedPredictionKeys: usedPreds,
            })
          );
        }
        return syncFifaDraftSchedule(next, startDate, startTime, intervalMinutes);
      });
    },
    [combineMode, enabledOptions, periodPreference, exactScoreRange, startDate, startTime, intervalMinutes]
  );

  // Régénérer uniquement les événements #3..#N au hasard (les 2 premiers restent intacts)
  const regenerateTailEvents = useCallback(
    (
      overrideMode?: FifaCombineMode,
      overrideOptions?: FifaOptionCategory[],
      overridePeriod?: FifaPeriodPreference,
      overrideRange?: FifaExactScoreRange
    ) => {
      const activeMode = overrideMode ?? combineMode;
      const activeOpts = overrideOptions ?? enabledOptions;
      const activePeriod = overridePeriod ?? periodPreference;
      const activeRange = overrideRange ?? exactScoreRange;

      setEvents((prev) => {
        const pinned = prev.slice(0, 2);
        const used = new Set<string>(
          pinned.map((ev) => buildMatchupKey(ev.leagueId, ev.homeTeam.name, ev.awayTeam.name))
        );
        const usedPreds = new Set<string>(
          pinned.map((ev) => `${ev.exactHome}-${ev.exactAway}`)
        );
        const tail: FifaCombineDraftEvent[] = [];
        for (let i = 2; i < totalEventsCount; i++) {
          tail.push(
            generateRandomFifaDraftEvent({
              index: i,
              isManualPinned: false,
              mode: activeMode,
              enabledOptions: activeOpts,
              periodPreference: activePeriod,
              exactScoreRange: activeRange,
              matchDate: startDate,
              matchTime: startTime,
              usedMatchupKeys: used,
              usedPredictionKeys: usedPreds,
            })
          );
        }
        return syncFifaDraftSchedule([...pinned, ...tail], startDate, startTime, intervalMinutes);
      });
    },
    [combineMode, enabledOptions, periodPreference, exactScoreRange, totalEventsCount, startDate, startTime, intervalMinutes]
  );

  // Basculer le mode (Score exact FIFA <-> Multi-Options FIFA)
  const handleSwitchMode = (nextMode: FifaCombineMode) => {
    if (nextMode === combineMode) return;
    setCombineMode(nextMode);

    setEvents((prev) => {
      const updated = prev.map((ev, idx) => {
        if (idx < 2) {
          // Adapter automatiquement la sélection des 2 premiers événements au nouveau mode tout en gardant leurs équipes & championnats
          const targetCat: FifaOptionCategory =
            nextMode === 'exact_score'
              ? 'exact_score'
              : enabledOptions[idx % enabledOptions.length] || 'victoire';
          const opts = getFifaOptionsForCategory(targetCat, ev.period, exactScoreRange);
          const pick = opts[idx % opts.length] || opts[0];
          return {
            ...ev,
            optionCategory: targetCat,
            prediction: pick.label,
            odd: pick.odd,
            exactHome: pick.scoreHome ?? ev.exactHome,
            exactAway: pick.scoreAway ?? ev.exactAway,
          };
        }
        return ev;
      });
      // Régénérer #3..#N selon le nouveau mode
      const pinned = updated.slice(0, 2);
      const used = new Set<string>(
        pinned.map((ev) => buildMatchupKey(ev.leagueId, ev.homeTeam.name, ev.awayTeam.name))
      );
      const usedPreds = new Set<string>(
        pinned.map((ev) => `${ev.exactHome}-${ev.exactAway}`)
      );
      const tail: FifaCombineDraftEvent[] = [];
      for (let i = 2; i < totalEventsCount; i++) {
        tail.push(
          generateRandomFifaDraftEvent({
            index: i,
            isManualPinned: false,
            mode: nextMode,
            enabledOptions,
            periodPreference,
            exactScoreRange,
            matchDate: startDate,
            matchTime: startTime,
            usedMatchupKeys: used,
            usedPredictionKeys: usedPreds,
          })
        );
      }
      return syncFifaDraftSchedule([...pinned, ...tail], startDate, startTime, intervalMinutes);
    });
  };

  // Activer / désactiver une option en mode Multi-Options
  const handleToggleOption = (cat: FifaOptionCategory) => {
    setEnabledOptions((prev) => {
      const exists = prev.includes(cat);
      if (exists && prev.length <= 1) {
        Alert.alert('Minimum requis', 'Sélectionnez au moins une option pour le combiné FIFA.');
        return prev;
      }
      const next = exists ? prev.filter((c) => c !== cat) : [...prev, cat];
      // Mettre à jour les événements auto-générés (#3..#N) pour refléter immédiatement les options choisies
      setTimeout(() => regenerateTailEvents('multi_options', next), 0);
      return next;
    });
  };

  // Mettre à jour un événement spécifique par index
  const updateEventAt = useCallback(
    (idx: number, updater: (ev: FifaCombineDraftEvent) => FifaCombineDraftEvent) => {
      setEvents((prev) => prev.map((ev, i) => (i === idx ? updater(ev) : ev)));
    },
    []
  );

  // Régénérer un seul événement au hasard (fonctionne pour #1, #2 ou #3..#N)
  const rerollSingleEvent = useCallback(
    (idx: number) => {
      setEvents((prev) => {
        const used = new Set<string>(
          prev
            .filter((_, i) => i !== idx)
            .map((ev) => buildMatchupKey(ev.leagueId, ev.homeTeam.name, ev.awayTeam.name))
        );
        const current = prev[idx];
        const fresh = generateRandomFifaDraftEvent({
          index: idx,
          isManualPinned: idx < 2,
          mode: combineMode,
          enabledOptions,
          periodPreference,
          exactScoreRange,
          matchDate: current?.matchDate || startDate,
          matchTime: current?.matchTime || startTime,
          usedMatchupKeys: used,
        });
        return prev.map((ev, i) => (i === idx ? fresh : ev));
      });
    },
    [combineMode, enabledOptions, periodPreference, exactScoreRange, startDate, startTime]
  );

  // Changer le championnat FIFA d'un événement (met aussi à jour 2 équipes valides de ce championnat si nécessaire)
  const handleSelectEventLeague = (idx: number, league: FifaLeague) => {
    const leagueTeams = getTeamsForFifaLeague(league);
    updateEventAt(idx, (ev) => {
      const hasHome = leagueTeams.some((t) => t.name.toLowerCase() === ev.homeTeam.name.toLowerCase());
      const hasAway = leagueTeams.some((t) => t.name.toLowerCase() === ev.awayTeam.name.toLowerCase());
      const nextHome = hasHome ? ev.homeTeam : leagueTeams[0];
      const awayCandidate =
        leagueTeams.find((t) => t.name.toLowerCase() !== nextHome.name.toLowerCase()) ||
        leagueTeams[1] ||
        leagueTeams[0];
      const nextAway = hasAway && ev.awayTeam.name.toLowerCase() !== nextHome.name.toLowerCase()
        ? ev.awayTeam
        : awayCandidate;
      return {
        ...ev,
        leagueId: league.id,
        leagueName: league.name,
        leagueLogo: getFifaLeagueLogo(league.flagType, league.id),
        leagueCategory: league.category,
        homeTeam: { name: nextHome.name, logo: nextHome.logo, shortName: nextHome.shortName },
        awayTeam: { name: nextAway.name, logo: nextAway.logo, shortName: nextAway.shortName },
      };
    });
  };

  // Attribuer une équipe à Domicile ou Extérieur
  const handleAssignEventTeam = (
    idx: number,
    team: FifaTeamData,
    slot: 'home' | 'away',
    setSlotFn: (s: 'home' | 'away') => void
  ) => {
    updateEventAt(idx, (ev) => {
      if (slot === 'home') {
        const nextAway =
          ev.awayTeam.name.toLowerCase() === team.name.toLowerCase() ? ev.homeTeam : ev.awayTeam;
        return {
          ...ev,
          homeTeam: { name: team.name, logo: team.logo, shortName: team.shortName },
          awayTeam: nextAway,
        };
      }
      const nextHome =
        ev.homeTeam.name.toLowerCase() === team.name.toLowerCase() ? ev.awayTeam : ev.homeTeam;
      return {
        ...ev,
        homeTeam: nextHome,
        awayTeam: { name: team.name, logo: team.logo, shortName: team.shortName },
      };
    });
    if (slot === 'home') setSlotFn('away');
  };

  // Inverser Domicile <-> Extérieur
  const handleSwapEventTeams = (idx: number) => {
    updateEventAt(idx, (ev) => ({
      ...ev,
      homeTeam: ev.awayTeam,
      awayTeam: ev.homeTeam,
    }));
  };

  // Changer la période d'un événement et adapter son libellé + cote
  const handleChangeEventPeriod = (idx: number, nextPeriod: FifaPeriodKey) => {
    updateEventAt(idx, (ev) => {
      if (ev.optionCategory === 'exact_score') {
        const nextH = nextPeriod !== 'regular' ? Math.min(ev.exactHome, 5) : ev.exactHome;
        const nextA = nextPeriod !== 'regular' ? Math.min(ev.exactAway, 5) : ev.exactAway;
        return {
          ...ev,
          period: nextPeriod,
          exactHome: nextH,
          exactAway: nextA,
          prediction: applyFifaPeriodSuffix(nextPeriod, `Score exact. ${nextH}-${nextA}`),
          odd: estimateFifaExactScoreOdd(nextH, nextA, nextPeriod),
        };
      }
      const opts = getFifaOptionsForCategory(ev.optionCategory, nextPeriod, exactScoreRange);
      const first = opts[0];
      return {
        ...ev,
        period: nextPeriod,
        prediction: first ? first.label : applyFifaPeriodSuffix(nextPeriod, ev.prediction),
        odd: first ? first.odd : ev.odd,
      };
    });
  };

  // Appliquer un score exact (H - A) sur un événement
  const handleApplyExactScoreOnEvent = (idx: number, h: number, a: number) => {
    const safeH = Math.max(0, Math.min(15, h));
    const safeA = Math.max(0, Math.min(15, a));
    updateEventAt(idx, (ev) => ({
      ...ev,
      optionCategory: 'exact_score',
      exactHome: safeH,
      exactAway: safeA,
      prediction: applyFifaPeriodSuffix(ev.period, `Score exact. ${safeH}-${safeA}`),
      odd: estimateFifaExactScoreOdd(safeH, safeA, ev.period),
    }));
  };

  // Décaler l'heure de début rapidement
  const handleQuickShiftStart = (deltaMinutes: number) => {
    const shifted = addMinutesToSchedule(startDate, startTime, deltaMinutes);
    setStartDate(shifted.dateStr);
    setStartTime(shifted.timeStr);
    applyScheduleToAll(shifted.dateStr, shifted.timeStr, intervalMinutes);
  };

  const handleResetToNow = () => {
    const d = getCurrentDateString();
    const t = getCurrentTimeString();
    setPlacedDate(d);
    setPlacedTime(t);
    setStartDate(d);
    setStartTime(t);
    applyScheduleToAll(d, t, intervalMinutes);
  };

  const handleIntervalChange = (mins: number) => {
    const clamped = Math.max(0, Math.min(180, Math.round(mins)));
    setIntervalMinutes(clamped);
    setIntervalInput(String(clamped));
    applyScheduleToAll(startDate, startTime, clamped);
  };

  // Calculs financiers en temps réel
  const totalOdds = useMemo(() => {
    if (events.length === 0) return 1;
    const raw = events.reduce((acc, ev) => {
      const val = parseFloat(String(ev.odd).replace(',', '.'));
      return acc * (isNaN(val) || val <= 0 ? 1 : val);
    }, 1);
    return raw >= 100 ? Math.round(raw * 100) / 100 : Math.round(raw * 1000) / 1000;
  }, [events]);

  const numericStake = parseFloat(stake.replace(',', '.')) || 0;
  const potentialPayout = Math.round(numericStake * totalOdds);

  const scheduleSummaryText = useMemo(() => {
    if (events.length === 0) return '';
    const first = events[0];
    const last = events[events.length - 1];
    return intervalMinutes === 0
      ? `Simultanés à ${first.matchTime} (${events.length} matchs)`
      : `${first.matchTime} → ${last.matchTime} (+${intervalMinutes} min × ${events.length} matchs)`;
  }, [events, intervalMinutes]);

  // Sauvegarder le Combiné FIFA dans l'Historique
  const handleSaveFifaCombine = () => {
    if (events.length < 2) {
      Alert.alert('Combiné invalide', 'Un combiné FIFA doit contenir au moins 2 événements.');
      return;
    }
    const invalidTeam = events.find(
      (ev) => !ev.homeTeam?.name || !ev.awayTeam?.name || ev.homeTeam.name === ev.awayTeam.name
    );
    if (invalidTeam) {
      Alert.alert(
        'Équipes invalides',
        `Vérifiez les équipes de l'événement #${invalidTeam.index + 1} (deux équipes différentes requises).`
      );
      return;
    }

    const newCoupon = buildFifaCombineBetSlip({
      events,
      stake: numericStake > 0 ? numericStake : 500,
      customTicketId,
      placedDate,
      placedTime,
      isLiveBadge,
      liveElapsedInput,
      enableCashout,
      customCashoutAmount,
    });

    addCoupon(newCoupon);

    Alert.alert(
      'Combiné FIFA Enregistré !',
      `Coupon Combiné FIFA № ${newCoupon.id}\n${newCoupon.eventsCount} matchs FIFA (intervalle ${intervalMinutes} min)\nCote totale : ${formatCleanOdds(
        newCoupon.totalOdds
      )}\nGains potentiels : ${Math.round(newCoupon.potentialPayout).toLocaleString('fr-FR')} ₣`,
      [
        {
          text: 'Voir le ticket',
          onPress: () => navigation.navigate('BetDetailTicket', { couponId: newCoupon.id }),
        },
        {
          text: 'Historique',
          onPress: () => navigation.navigate('Historique'),
        },
        { text: 'Rester ici', style: 'cancel' },
      ]
    );
  };

  // Envoyer le Combiné FIFA vers l'onglet Coupon actif
  const handleSendToActiveCoupon = () => {
    const slip = buildFifaCombineBetSlip({
      events,
      stake: numericStake > 0 ? numericStake : 500,
      customTicketId,
      placedDate,
      placedTime,
      isLiveBadge,
      liveElapsedInput,
      enableCashout,
      customCashoutAmount,
    });
    clearCoupon();
    slip.events.forEach((ev) => addCouponStoreEvent(ev));
    setCouponStoreStake(slip.stake);
    setTicketType('Combiné');
    navigation.navigate('MainTabs', { screen: 'CouponTab' });
  };

  // Rendu réutilisable de l'éditeur complet d'un événement FIFA (utilisé pour #1, #2 et modale #3..#N)
  const renderFifaEventEditor = (
    ev: FifaCombineDraftEvent,
    idx: number,
    slot: 'home' | 'away',
    setSlotFn: (s: 'home' | 'away') => void,
    isModalView: boolean = false
  ) => {
    const activeLeague = getFifaLeagueByIdOrName(ev.leagueId || ev.leagueName);
    const leagueTeams = getTeamsForFifaLeague(activeLeague);
    const categoryOptions = getFifaOptionsForCategory(ev.optionCategory, ev.period, exactScoreRange);
    const isExactMode = combineMode === 'exact_score' || ev.optionCategory === 'exact_score';

    return (
      <View>
        {/* Barre supérieure de l'éditeur */}
        <View style={styles.editorTopBar}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.eventNumberBadge, { backgroundColor: primary }]}>
                <Text style={[styles.eventNumberBadgeText, { color: primaryText }]}>
                  #{idx + 1}
                </Text>
              </View>
              <Text style={[styles.editorHeading, { color: textPrimary }]}>
                {idx < 2 ? `Événement ${idx + 1} (Votre choix)` : `Modifier Événement #${idx + 1}`}
              </Text>
            </View>
            <Text style={[styles.editorSub, { color: textSecondary }]}>
              FIFA uniquement • {ev.matchDate} à {ev.matchTime}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.rerollSmallBtn, { backgroundColor: primarySoftBg, borderColor: primary }]}
            onPress={() => rerollSingleEvent(idx)}
            activeOpacity={0.75}
          >
            <Ionicons name="shuffle" size={14} color={primary} />
            <Text style={[styles.rerollSmallBtnText, { color: primary }]}>Hasard</Text>
          </TouchableOpacity>
        </View>

        {/* 1. Championnat FIFA (strictement les championnats FIFA existants) */}
        <Text style={[styles.subLabel, { color: textPrimary }]}>1. Championnat FIFA</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
        >
          {FIFA_LEAGUES_LIST.map((fl) => {
            const isSel = ev.leagueId === fl.id || ev.leagueName === fl.name;
            const logo = getFifaLeagueLogo(fl.flagType, fl.id);
            return (
              <TouchableOpacity
                key={fl.id}
                style={[
                  styles.leagueChip,
                  { backgroundColor: surfaceBg, borderColor: borderCol },
                  isSel && { backgroundColor: primarySoftBg, borderColor: primary },
                ]}
                onPress={() => handleSelectEventLeague(idx, fl)}
                activeOpacity={0.75}
              >
                <Image source={{ uri: logo }} style={styles.leagueChipLogo} resizeMode="contain" />
                <View>
                  <Text
                    style={[
                      styles.leagueChipName,
                      { color: isSel ? primary : textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {fl.name}
                  </Text>
                  <Text style={[styles.leagueChipMeta, { color: textSecondary }]}>
                    {fl.category}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 2. Confrontation Domicile vs Extérieur */}
        <View style={styles.subLabelRow}>
          <Text style={[styles.subLabel, { color: textPrimary, marginBottom: 0 }]}>
            2. Équipes FIFA ({leagueTeams.length})
          </Text>
          <Text style={[styles.slotHint, { color: textSecondary }]}>
            Actif :{' '}
            <Text style={{ fontWeight: '800', color: slot === 'home' ? primary : '#EA580C' }}>
              {slot === 'home' ? 'Domicile (1)' : 'Extérieur (2)'}
            </Text>
          </Text>
        </View>

        <View style={styles.matchupRow}>
          <TouchableOpacity
            style={[
              styles.teamSlotCard,
              { backgroundColor: surfaceBg, borderColor: borderCol },
              slot === 'home' && { borderColor: primary, backgroundColor: primarySoftBg },
            ]}
            onPress={() => setSlotFn('home')}
            activeOpacity={0.8}
          >
            <View style={[styles.slotTag, { backgroundColor: primary }]}>
              <Text style={[styles.slotTagText, { color: primaryText }]}>1 • DOM</Text>
            </View>
            <TeamLogo
              teamName={ev.homeTeam.name}
              logoUrl={ev.homeTeam.logo}
              leagueName={ev.leagueName}
              size={34}
            />
            <Text style={[styles.slotTeamName, { color: textPrimary }]} numberOfLines={1}>
              {ev.homeTeam.name}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.swapBtn, { backgroundColor: primary }]}
            onPress={() => handleSwapEventTeams(idx)}
            activeOpacity={0.75}
          >
            <Ionicons name="swap-horizontal" size={16} color={primaryText} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.teamSlotCard,
              { backgroundColor: surfaceBg, borderColor: borderCol },
              slot === 'away' && { borderColor: '#EA580C', backgroundColor: 'rgba(234, 88, 12, 0.10)' },
            ]}
            onPress={() => setSlotFn('away')}
            activeOpacity={0.8}
          >
            <View style={[styles.slotTag, { backgroundColor: '#EA580C' }]}>
              <Text style={[styles.slotTagText, { color: '#FFFFFF' }]}>2 • EXT</Text>
            </View>
            <TeamLogo
              teamName={ev.awayTeam.name}
              logoUrl={ev.awayTeam.logo}
              leagueName={ev.leagueName}
              size={34}
            />
            <Text style={[styles.slotTeamName, { color: textPrimary }]} numberOfLines={1}>
              {ev.awayTeam.name}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Liste rapide des équipes FIFA du championnat */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingVertical: 6 }}
        >
          {leagueTeams.map((team) => {
            const isHome = ev.homeTeam.name.toLowerCase() === team.name.toLowerCase();
            const isAway = ev.awayTeam.name.toLowerCase() === team.name.toLowerCase();
            return (
              <TouchableOpacity
                key={team.id}
                style={[
                  styles.teamChip,
                  { backgroundColor: surfaceBg, borderColor: borderCol },
                  isHome && { borderColor: primary, backgroundColor: primarySoftBg },
                  isAway && { borderColor: '#EA580C', backgroundColor: 'rgba(234, 88, 12, 0.10)' },
                ]}
                onPress={() => handleAssignEventTeam(idx, team, slot, setSlotFn)}
                activeOpacity={0.75}
              >
                <TeamLogo
                  teamName={team.name}
                  logoUrl={team.logo}
                  leagueName={ev.leagueName}
                  size={20}
                />
                <Text
                  style={[
                    styles.teamChipText,
                    { color: isHome ? primary : isAway ? '#EA580C' : textPrimary },
                  ]}
                  numberOfLines={1}
                >
                  {team.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 3. Période de cet événement */}
        <Text style={[styles.subLabel, { color: textPrimary, marginTop: 6 }]}>3. Période</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
          {(
            [
              { id: 'regular', label: 'Temps régl.' },
              { id: 'first_half', label: '1ère mi-temps' },
              { id: 'second_half', label: '2ème mi-temps' },
            ] as const
          ).map((p) => {
            const active = ev.period === p.id;
            return (
              <TouchableOpacity
                key={p.id}
                style={[
                  styles.periodPill,
                  { backgroundColor: surfaceBg, borderColor: borderCol },
                  active && { backgroundColor: '#D98218', borderColor: '#D98218' },
                ]}
                onPress={() => handleChangeEventPeriod(idx, p.id)}
              >
                <Text
                  style={[
                    styles.periodPillText,
                    { color: active ? '#FFFFFF' : textSecondary },
                  ]}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 4. Option / Marché FIFA */}
        <Text style={[styles.subLabel, { color: textPrimary }]}>
          {combineMode === 'exact_score' ? '4. Score exact FIFA' : '4. Option & Pronostic FIFA'}
        </Text>

        {combineMode === 'multi_options' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingBottom: 8 }}
          >
            {FIFA_OPTION_CATEGORY_META.map((cat) => {
              const active = ev.optionCategory === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.optCatChip,
                    { backgroundColor: surfaceBg, borderColor: borderCol },
                    active && { backgroundColor: primary, borderColor: primary },
                  ]}
                  onPress={() => {
                    const opts = getFifaOptionsForCategory(cat.id, ev.period, exactScoreRange);
                    const first = opts[0];
                    updateEventAt(idx, (cur) => ({
                      ...cur,
                      optionCategory: cat.id,
                      prediction: first.label,
                      odd: first.odd,
                      exactHome: first.scoreHome ?? cur.exactHome,
                      exactAway: first.scoreAway ?? cur.exactAway,
                    }));
                  }}
                >
                  <Ionicons
                    name={cat.icon as any}
                    size={13}
                    color={active ? primaryText : textSecondary}
                  />
                  <Text
                    style={[
                      styles.optCatChipText,
                      { color: active ? primaryText : textPrimary },
                    ]}
                  >
                    {cat.shortLabel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Sélecteur Score Exact (quand mode Score Exact ou option Score exact choisie) */}
        {isExactMode ? (
          <View style={[styles.exactBox, { backgroundColor: surfaceBg, borderColor: borderCol }]}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingBottom: 8 }}
            >
              {categoryOptions.map((opt) => {
                const isSelected =
                  ev.exactHome === opt.scoreHome &&
                  ev.exactAway === opt.scoreAway &&
                  ev.prediction === opt.label;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.scorePresetChip,
                      { backgroundColor: cardBg, borderColor: borderCol },
                      isSelected && { borderColor: primary, backgroundColor: primarySoftBg },
                    ]}
                    onPress={() =>
                      handleApplyExactScoreOnEvent(idx, opt.scoreHome ?? 7, opt.scoreAway ?? 6)
                    }
                  >
                    <Text
                      style={[
                        styles.scorePresetScore,
                        { color: isSelected ? primary : textPrimary },
                      ]}
                    >
                      {opt.scoreHome}-{opt.scoreAway}
                    </Text>
                    <Text style={[styles.scorePresetOdd, { color: textSecondary }]}>
                      {opt.odd}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Stepper personnalisé Domicile - Extérieur */}
            <View style={styles.exactStepperRow}>
              <View style={styles.exactStepperCol}>
                <Text style={[styles.exactStepperTeam, { color: textSecondary }]} numberOfLines={1}>
                  {ev.homeTeam.name}
                </Text>
                <View style={[styles.exactStepperBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
                  <TouchableOpacity
                    style={styles.exactStepBtn}
                    onPress={() => handleApplyExactScoreOnEvent(idx, ev.exactHome - 1, ev.exactAway)}
                  >
                    <Ionicons name="remove" size={16} color={primary} />
                  </TouchableOpacity>
                  <Text style={[styles.exactStepVal, { color: textPrimary }]}>{ev.exactHome}</Text>
                  <TouchableOpacity
                    style={styles.exactStepBtn}
                    onPress={() => handleApplyExactScoreOnEvent(idx, ev.exactHome + 1, ev.exactAway)}
                  >
                    <Ionicons name="add" size={16} color={primary} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={[styles.exactDash, { color: textSecondary }]}>–</Text>

              <View style={styles.exactStepperCol}>
                <Text style={[styles.exactStepperTeam, { color: textSecondary }]} numberOfLines={1}>
                  {ev.awayTeam.name}
                </Text>
                <View style={[styles.exactStepperBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
                  <TouchableOpacity
                    style={styles.exactStepBtn}
                    onPress={() => handleApplyExactScoreOnEvent(idx, ev.exactHome, ev.exactAway - 1)}
                  >
                    <Ionicons name="remove" size={16} color="#EA580C" />
                  </TouchableOpacity>
                  <Text style={[styles.exactStepVal, { color: textPrimary }]}>{ev.exactAway}</Text>
                  <TouchableOpacity
                    style={styles.exactStepBtn}
                    onPress={() => handleApplyExactScoreOnEvent(idx, ev.exactHome, ev.exactAway + 1)}
                  >
                    <Ionicons name="add" size={16} color="#EA580C" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        ) : (
          /* Puces rapides de la catégorie choisie (Victoire, Total, Chaque équipe va marquer +, etc.) */
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingBottom: 8 }}
          >
            {categoryOptions.map((opt) => {
              const isSel = ev.prediction === opt.label && ev.odd === opt.odd;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[
                    styles.predChip,
                    { backgroundColor: surfaceBg, borderColor: borderCol },
                    isSel && { borderColor: primary, backgroundColor: primarySoftBg },
                  ]}
                  onPress={() =>
                    updateEventAt(idx, (cur) => ({
                      ...cur,
                      prediction: opt.label,
                      odd: opt.odd,
                    }))
                  }
                >
                  <Text
                    style={[
                      styles.predChipLabel,
                      { color: isSel ? primary : textPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  <View
                    style={[
                      styles.predChipOddBox,
                      { backgroundColor: isSel ? primary : borderCol },
                    ]}
                  >
                    <Text
                      style={[
                        styles.predChipOddText,
                        { color: isSel ? primaryText : textPrimary },
                      ]}
                    >
                      {opt.odd}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Édition directe du Pronostic, de la Cote et de l'Heure */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <View style={{ flex: 2 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>Intitulé du pronostic</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary },
              ]}
              value={ev.prediction}
              onChangeText={(txt) =>
                updateEventAt(idx, (cur) => ({ ...cur, prediction: txt }))
              }
              placeholder="Ex: Score exact. 7-6"
              placeholderTextColor={textSecondary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>Cote</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: surfaceBg,
                  borderColor: borderCol,
                  color: primary,
                  fontWeight: '800',
                  textAlign: 'center',
                },
              ]}
              value={ev.odd}
              onChangeText={(txt) =>
                updateEventAt(idx, (cur) => ({ ...cur, odd: txt }))
              }
              keyboardType="numeric"
              placeholder="14.0"
              placeholderTextColor={textSecondary}
            />
          </View>
        </View>

        {/* Horaire individuel & Score 2 mi-temps optionnel */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>Date match</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary },
              ]}
              value={ev.matchDate}
              onChangeText={(txt) =>
                updateEventAt(idx, (cur) => ({ ...cur, matchDate: txt }))
              }
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>Heure match</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary },
              ]}
              value={ev.matchTime}
              onChangeText={(txt) =>
                updateEventAt(idx, (cur) => ({ ...cur, matchTime: txt }))
              }
            />
          </View>
          {!isModalView && (
            <View style={{ alignItems: 'center', paddingBottom: 2 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>Score 2 MT</Text>
              <Switch
                value={Boolean(ev.hasCustomTwoHalvesScore)}
                onValueChange={(val) =>
                  updateEventAt(idx, (cur) => ({
                    ...cur,
                    hasCustomTwoHalvesScore: val,
                    ht1Home: cur.ht1Home ?? String(Math.floor(cur.exactHome / 2)),
                    ht1Away: cur.ht1Away ?? String(Math.floor(cur.exactAway / 2)),
                    ht2Home: cur.ht2Home ?? String(cur.exactHome - Math.floor(cur.exactHome / 2)),
                    ht2Away: cur.ht2Away ?? String(cur.exactAway - Math.floor(cur.exactAway / 2)),
                  }))
                }
                thumbColor="#FFFFFF"
                trackColor={{ false: borderCol, true: primary }}
              />
            </View>
          )}
        </View>

        {ev.hasCustomTwoHalvesScore && (
          <View
            style={[
              styles.twoHalvesBox,
              { backgroundColor: surfaceBg, borderColor: borderCol },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary, textAlign: 'center' }]}>
                1ère MT (Dom : Ext)
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <TextInput
                  style={[styles.halfInput, { backgroundColor: cardBg, borderColor: borderCol, color: textPrimary }]}
                  value={ev.ht1Home || '0'}
                  onChangeText={(t) =>
                    updateEventAt(idx, (cur) => ({ ...cur, ht1Home: t.replace(/[^0-9]/g, '').slice(0, 2) }))
                  }
                  keyboardType="numeric"
                />
                <Text style={{ color: textPrimary, fontWeight: '800' }}>:</Text>
                <TextInput
                  style={[styles.halfInput, { backgroundColor: cardBg, borderColor: borderCol, color: textPrimary }]}
                  value={ev.ht1Away || '0'}
                  onChangeText={(t) =>
                    updateEventAt(idx, (cur) => ({ ...cur, ht1Away: t.replace(/[^0-9]/g, '').slice(0, 2) }))
                  }
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary, textAlign: 'center' }]}>
                2ème MT (Dom : Ext)
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <TextInput
                  style={[styles.halfInput, { backgroundColor: cardBg, borderColor: borderCol, color: textPrimary }]}
                  value={ev.ht2Home || '0'}
                  onChangeText={(t) =>
                    updateEventAt(idx, (cur) => ({ ...cur, ht2Home: t.replace(/[^0-9]/g, '').slice(0, 2) }))
                  }
                  keyboardType="numeric"
                />
                <Text style={{ color: textPrimary, fontWeight: '800' }}>:</Text>
                <TextInput
                  style={[styles.halfInput, { backgroundColor: cardBg, borderColor: borderCol, color: textPrimary }]}
                  value={ev.ht2Away || '0'}
                  onChangeText={(t) =>
                    updateEventAt(idx, (cur) => ({ ...cur, ht2Away: t.replace(/[^0-9]/g, '').slice(0, 2) }))
                  }
                  keyboardType="numeric"
                />
              </View>
            </View>
          </View>
        )}
      </View>
    );
  };

  if (!hasAccess) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#0F172A',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
          paddingTop: 24 + topInset,
        }}
      >
        <StatusBar barStyle="light-content" {...({ translucent: true, backgroundColor: 'transparent' } as any)} />
        <Ionicons name="lock-closed" size={56} color="#EF4444" />
        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 16, textAlign: 'center' }}>
          Accès restreint
        </Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ backgroundColor: '#EF4444', paddingVertical: 12, paddingHorizontal: 28, borderRadius: 10, marginTop: 20 }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>Retour</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const activePinnedEvent = events[activePinnedIndex] || events[0];
  const tailEvents = events.slice(2);
  const editingTailEvent = editingTailIndex !== null ? events[editingTailIndex] : null;

  return (
    <View style={[styles.container, { backgroundColor: screenBg }]}>
      <StatusBar
        animated
        barStyle={statusBarStyle}
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />

      {/* HEADER */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: headerBg,
            borderBottomColor: borderCol,
            paddingTop: 10 + topInset,
          },
        ]}
      >
        <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }, contentContainerStyle]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <BackArrowIcon size={24} color={textPrimary} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center', flex: 1, paddingHorizontal: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.headerTitle, { color: textPrimary, fontSize: font(16) }]} numberOfLines={1}>
                Combiné FIFA Pro
              </Text>
              <View style={[styles.fifaHeaderBadge, { backgroundColor: primary }]}>
                <Text style={[styles.fifaHeaderBadgeText, { color: primaryText }]}>FIFA</Text>
              </View>
            </View>
            <Text style={[styles.headerSub, { color: textSecondary, fontSize: font(11) }]} numberOfLines={1}>
              Scores Exacts & Multi-Options FIFA Uniquement
            </Text>
          </View>
          <View style={{ width: 28 }} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          contentContainerStyle,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: 110 + (insets.bottom > 0 ? insets.bottom : Platform.OS === 'android' ? 14 : 0),
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
      >
        {/* SECTION 1 : MODE & OPTIONS DU COMBINÉ FIFA */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.sectionTitle, { color: primary }]}>1. TYPE DE COMBINÉ FIFA</Text>
          <View style={[styles.modeRow, isSmallDevice && { gap: 6 }]}>
            <TouchableOpacity
              style={[
                styles.modeCard,
                { backgroundColor: surfaceBg, borderColor: borderCol },
                combineMode === 'exact_score' && { borderColor: primary, backgroundColor: primarySoftBg },
              ]}
              onPress={() => handleSwitchMode('exact_score')}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="scoreboard-outline"
                size={22}
                color={combineMode === 'exact_score' ? primary : textSecondary}
              />
              <Text
                style={[
                  styles.modeTitle,
                  { color: combineMode === 'exact_score' ? primary : textPrimary },
                ]}
              >
                Score Exact (FIFA)
              </Text>
              <Text style={[styles.modeSub, { color: textSecondary }]}>
                Combiné 100% scores exacts FIFA
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeCard,
                { backgroundColor: surfaceBg, borderColor: borderCol },
                combineMode === 'multi_options' && { borderColor: primary, backgroundColor: primarySoftBg },
              ]}
              onPress={() => handleSwitchMode('multi_options')}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="layers-triple-outline"
                size={22}
                color={combineMode === 'multi_options' ? primary : textSecondary}
              />
              <Text
                style={[
                  styles.modeTitle,
                  { color: combineMode === 'multi_options' ? primary : textPrimary },
                ]}
              >
                Multi-Options FIFA
              </Text>
              <Text style={[styles.modeSub, { color: textSecondary }]}>
                Victoire, Total, Chaque éq. +, Score...
              </Text>
            </TouchableOpacity>
          </View>

          {combineMode === 'exact_score' ? (
            <View style={{ marginTop: 10 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>
                Style de scores exacts (pour les matchs au hasard #3 à #{totalEventsCount})
              </Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                {(
                  [
                    { id: 'high_fifa', label: 'FIFA Élevés (4-8)' },
                    { id: 'medium_fifa', label: 'Modérés (1-4)' },
                    { id: 'all_fifa', label: 'Tous scores' },
                  ] as const
                ).map((r) => {
                  const active = exactScoreRange === r.id;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[
                        styles.smallChoicePill,
                        { backgroundColor: surfaceBg, borderColor: borderCol, flex: 1 },
                        active && { backgroundColor: primary, borderColor: primary },
                      ]}
                      onPress={() => {
                        setExactScoreRange(r.id);
                        regenerateTailEvents('exact_score', enabledOptions, periodPreference, r.id);
                      }}
                    >
                      <Text
                        style={[
                          styles.smallChoiceText,
                          { color: active ? primaryText : textPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : (
            <View style={{ marginTop: 10 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>
                Options à combiner (sélectionnez vos options FIFA)
              </Text>
              <View style={styles.optionsWrap}>
                {FIFA_OPTION_CATEGORY_META.map((opt) => {
                  const isOn = enabledOptions.includes(opt.id);
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.toggleOptionPill,
                        { backgroundColor: surfaceBg, borderColor: borderCol },
                        isOn && { backgroundColor: primarySoftBg, borderColor: primary },
                      ]}
                      onPress={() => handleToggleOption(opt.id)}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name={isOn ? 'checkbox' : 'square-outline'}
                        size={16}
                        color={isOn ? primary : textSecondary}
                      />
                      <Text
                        style={[
                          styles.toggleOptionText,
                          { color: isOn ? primary : textPrimary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Période globale pour la génération aléatoire */}
          <View style={{ marginTop: 10 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>
              Période pour les événements au hasard (#3 à #{totalEventsCount})
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
              {(
                [
                  { id: 'regular', label: 'Temps régl.' },
                  { id: 'first_half', label: '1ère MT' },
                  { id: 'second_half', label: '2ème MT' },
                  { id: 'mixed', label: 'Mixte' },
                ] as const
              ).map((p) => {
                const active = periodPreference === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={[
                      styles.smallChoicePill,
                      { backgroundColor: surfaceBg, borderColor: borderCol, flex: 1 },
                      active && { backgroundColor: '#D98218', borderColor: '#D98218' },
                    ]}
                    onPress={() => {
                      setPeriodPreference(p.id);
                      regenerateTailEvents(combineMode, enabledOptions, p.id, exactScoreRange);
                    }}
                  >
                    <Text
                      style={[
                        styles.smallChoiceText,
                        { color: active ? '#FFFFFF' : textPrimary },
                      ]}
                      numberOfLines={1}
                    >
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* SECTION 2 : NOMBRE D'ÉVÉNEMENTS & INTERVALLE DE TEMPS */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: primary, marginBottom: 0 }]}>
              2. NOMBRE DE MATCHS & INTERVALLE
            </Text>
            <View style={[styles.countSummaryPill, { backgroundColor: primarySoftBg }]}>
              <Text style={[styles.countSummaryText, { color: primary }]}>
                {totalEventsCount > 2
                  ? `2 choix + ${totalEventsCount - 2} hasard`
                  : '2 choix manuels'}
              </Text>
            </View>
          </View>

          {/* Sélecteur nombre d'événements (2 à 20) */}
          <View style={styles.countControlRow}>
            <TouchableOpacity
              style={[styles.stepperSquareBtn, { backgroundColor: surfaceBg, borderColor: borderCol }]}
              onPress={() => handleSetTotalEvents(totalEventsCount - 1)}
            >
              <Ionicons name="remove" size={18} color={textPrimary} />
            </TouchableOpacity>
            <View style={{ alignItems: 'center', minWidth: 90 }}>
              <Text style={[styles.countBigVal, { color: textPrimary }]}>{totalEventsCount}</Text>
              <Text style={[styles.countBigSub, { color: textSecondary }]}>événements FIFA</Text>
            </View>
            <TouchableOpacity
              style={[styles.stepperSquareBtn, { backgroundColor: surfaceBg, borderColor: borderCol }]}
              onPress={() => handleSetTotalEvents(totalEventsCount + 1)}
            >
              <Ionicons name="add" size={18} color={textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingVertical: 6 }}
          >
            {EVENT_COUNT_PRESETS.map((n) => {
              const active = totalEventsCount === n;
              return (
                <TouchableOpacity
                  key={n}
                  style={[
                    styles.presetNumChip,
                    { backgroundColor: surfaceBg, borderColor: borderCol },
                    active && { backgroundColor: primary, borderColor: primary },
                  ]}
                  onPress={() => handleSetTotalEvents(n)}
                >
                  <Text
                    style={[
                      styles.presetNumText,
                      { color: active ? primaryText : textPrimary },
                    ]}
                  >
                    {n}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Horaires & Intervalle */}
          <View style={[styles.dividerLine, { backgroundColor: borderCol }]} />

          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.subLabel, { color: textPrimary, marginBottom: 0 }]}>
              Programmation & Intervalle entre matchs
            </Text>
            <TouchableOpacity
              style={[styles.nowBtn, { backgroundColor: primarySoftBg }]}
              onPress={handleResetToNow}
            >
              <Ionicons name="time-outline" size={13} color={primary} />
              <Text style={[styles.nowBtnText, { color: primary }]}>Maintenant</Text>
            </TouchableOpacity>
          </View>

          {/* Date & Heure de mise du ticket */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>Date mise coupon</Text>
              <TextInput
                style={[styles.input, { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary }]}
                value={placedDate}
                onChangeText={setPlacedDate}
                placeholder="JJ.MM.AAAA"
                placeholderTextColor={textSecondary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>Heure mise coupon</Text>
              <TextInput
                style={[styles.input, { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary }]}
                value={placedTime}
                onChangeText={setPlacedTime}
                placeholder="HH:mm"
                placeholderTextColor={textSecondary}
              />
            </View>
          </View>

          {/* Date & Heure de début du 1er événement */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>Date 1er événement</Text>
              <TextInput
                style={[styles.input, { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary }]}
                value={startDate}
                onChangeText={(txt) => {
                  setStartDate(txt);
                  if (/^\d{2}\.\d{2}\.\d{4}$/.test(txt.trim())) {
                    applyScheduleToAll(txt.trim(), startTime, intervalMinutes);
                  }
                }}
                placeholder="JJ.MM.AAAA"
                placeholderTextColor={textSecondary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>Heure 1er événement</Text>
              <TextInput
                style={[styles.input, { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary }]}
                value={startTime}
                onChangeText={(txt) => {
                  setStartTime(txt);
                  if (/^\d{1,2}:\d{2}$/.test(txt.trim())) {
                    applyScheduleToAll(startDate, txt.trim(), intervalMinutes);
                  }
                }}
                placeholder="HH:mm"
                placeholderTextColor={textSecondary}
              />
            </View>
          </View>

          {/* Boutons rapides de décalage horaire */}
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            {[
              { label: '-10 min', delta: -10 },
              { label: '-5 min', delta: -5 },
              { label: '+5 min', delta: 5 },
              { label: '+15 min', delta: 15 },
            ].map((s) => (
              <TouchableOpacity
                key={s.label}
                style={[styles.shiftChip, { backgroundColor: surfaceBg, borderColor: borderCol }]}
                onPress={() => handleQuickShiftStart(s.delta)}
              >
                <Text style={[styles.shiftChipText, { color: textSecondary }]}>{s.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Intervalle de temps entre les événements (minutes) */}
          <Text style={[styles.fieldLabel, { color: textSecondary, marginTop: 10 }]}>
            Intervalle de temps entre chaque événement (en minutes)
          </Text>
          <View style={styles.intervalRow}>
            <TouchableOpacity
              style={[styles.stepperSquareBtn, { backgroundColor: surfaceBg, borderColor: borderCol }]}
              onPress={() => handleIntervalChange(intervalMinutes - 1)}
            >
              <Ionicons name="remove" size={16} color={textPrimary} />
            </TouchableOpacity>
            <TextInput
              style={[
                styles.input,
                {
                  flex: 1,
                  backgroundColor: surfaceBg,
                  borderColor: borderCol,
                  color: primary,
                  fontWeight: '800',
                  textAlign: 'center',
                },
              ]}
              value={intervalInput}
              onChangeText={(txt) => {
                const clean = txt.replace(/[^0-9]/g, '').slice(0, 3);
                setIntervalInput(clean);
                const parsed = parseInt(clean, 10);
                if (!isNaN(parsed)) {
                  const clamped = Math.max(0, Math.min(180, parsed));
                  setIntervalMinutes(clamped);
                  applyScheduleToAll(startDate, startTime, clamped);
                }
              }}
              keyboardType="numeric"
              placeholder="6"
              placeholderTextColor={textSecondary}
            />
            <Text style={[styles.intervalUnitText, { color: textSecondary }]}>min</Text>
            <TouchableOpacity
              style={[styles.stepperSquareBtn, { backgroundColor: surfaceBg, borderColor: borderCol }]}
              onPress={() => handleIntervalChange(intervalMinutes + 1)}
            >
              <Ionicons name="add" size={16} color={textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingVertical: 6 }}
          >
            {INTERVAL_PRESETS.map((m) => {
              const active = intervalMinutes === m;
              return (
                <TouchableOpacity
                  key={m}
                  style={[
                    styles.intervalPresetChip,
                    { backgroundColor: surfaceBg, borderColor: borderCol },
                    active && { backgroundColor: primary, borderColor: primary },
                  ]}
                  onPress={() => handleIntervalChange(m)}
                >
                  <Text
                    style={[
                      styles.intervalPresetText,
                      { color: active ? primaryText : textPrimary },
                    ]}
                  >
                    {m === 0 ? 'Simultané (0m)' : `+${m} min`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={[styles.schedulePreviewBox, { backgroundColor: primarySoftBg }]}>
            <Ionicons name="calendar-outline" size={15} color={primary} />
            <Text style={[styles.schedulePreviewText, { color: primary }]}>
              {scheduleSummaryText}
            </Text>
          </View>
        </View>

        {/* SECTION 3 : LES DEUX PREMIERS ÉVÉNEMENTS (PERSONNALISABLES) */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.sectionTitle, { color: primary }]}>
            3. VOS DEUX PREMIERS ÉVÉNEMENTS (FIFA)
          </Text>
          <Text style={[styles.helperSubText, { color: textSecondary }]}>
            Configurez vous-même l'Événement #1 et l'Événement #2. Cliquez sur l'un des deux ci-dessous pour le modifier.
          </Text>

          {/* Cartes sélecteurs rapides Événement 1 & Événement 2 */}
          <View style={styles.pinnedTabsRow}>
            {[0, 1].map((idx) => {
              const ev = events[idx];
              if (!ev) return null;
              const isActive = activePinnedIndex === idx;
              return (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.pinnedSummaryCard,
                    { backgroundColor: surfaceBg, borderColor: borderCol },
                    isActive && { borderColor: primary, backgroundColor: primarySoftBg, borderWidth: 1.5 },
                  ]}
                  onPress={() => {
                    setActivePinnedIndex(idx as 0 | 1);
                    setActiveTeamSlot('home');
                  }}
                  activeOpacity={0.8}
                >
                  <View style={styles.pinnedCardTop}>
                    <View style={[styles.miniIdxBadge, { backgroundColor: isActive ? primary : borderCol }]}>
                      <Text style={{ fontSize: 10, fontWeight: '900', color: isActive ? primaryText : textPrimary }}>
                        #{idx + 1}
                      </Text>
                    </View>
                    <Text style={[styles.pinnedTimeText, { color: textSecondary }]}>
                      {ev.matchTime}
                    </Text>
                    <Text style={[styles.pinnedOddText, { color: primary }]}>
                      @{ev.odd}
                    </Text>
                  </View>
                  <Text style={[styles.pinnedTeamsText, { color: textPrimary }]} numberOfLines={1}>
                    {ev.homeTeam.name} - {ev.awayTeam.name}
                  </Text>
                  <Text style={[styles.pinnedPredText, { color: textSecondary }]} numberOfLines={1}>
                    {ev.prediction}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Éditeur complet de l'événement épinglé actif (#1 ou #2) */}
          {activePinnedEvent && (
            <View style={[styles.pinnedEditorWrap, { borderColor: borderCol }]}>
              {renderFifaEventEditor(
                activePinnedEvent,
                activePinnedIndex,
                activeTeamSlot,
                setActiveTeamSlot,
                false
              )}
              <TouchableOpacity
                style={[styles.switchPinnedBtn, { backgroundColor: primarySoftBg, borderColor: primary }]}
                onPress={() => {
                  setActivePinnedIndex(activePinnedIndex === 0 ? 1 : 0);
                  setActiveTeamSlot('home');
                }}
              >
                <Text style={[styles.switchPinnedBtnText, { color: primary }]}>
                  {activePinnedIndex === 0
                    ? "Passer à l'Événement #2 →"
                    : "← Revenir à l'Événement #1"}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* SECTION 4 : ÉVÉNEMENTS GÉNÉRÉS AU HASARD (#3 à #N) */}
        {tailEvents.length > 0 && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
            <View style={styles.sectionHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: primary, marginBottom: 2 }]}>
                  4. ÉVÉNEMENTS AU HASARD (#3 à #{events.length})
                </Text>
                <Text style={[styles.helperSubText, { color: textSecondary, marginBottom: 0 }]}>
                  Générés sur les championnats FIFA selon vos options (modifiables individuellement)
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.regenAllBtn, { backgroundColor: primary }]}
                onPress={() => regenerateTailEvents()}
                activeOpacity={0.8}
              >
                <Ionicons name="shuffle" size={14} color={primaryText} />
                <Text style={[styles.regenAllBtnText, { color: primaryText }]}>Tout régénérer</Text>
              </TouchableOpacity>
            </View>

            <View style={{ marginTop: 10, gap: 8 }}>
              {tailEvents.map((ev, offset) => {
                const realIdx = offset + 2;
                return (
                  <View
                    key={ev.id}
                    style={[
                      styles.tailEventCard,
                      { backgroundColor: surfaceBg, borderColor: borderCol },
                    ]}
                  >
                    <View style={styles.tailEventHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <View style={[styles.miniIdxBadge, { backgroundColor: primarySoftBg }]}>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: primary }}>
                            #{realIdx + 1}
                          </Text>
                        </View>
                        <Text style={[styles.tailLeagueText, { color: textSecondary }]} numberOfLines={1}>
                          FIFA. {ev.leagueName}
                        </Text>
                      </View>
                      <Text style={[styles.tailTimeBadge, { color: textSecondary }]}>
                        {ev.matchDate} ({ev.matchTime})
                      </Text>
                    </View>

                    <View style={styles.tailTeamsRow}>
                      <View style={styles.tailTeamItem}>
                        <TeamLogo
                          teamName={ev.homeTeam.name}
                          logoUrl={ev.homeTeam.logo}
                          leagueName={ev.leagueName}
                          size={22}
                        />
                        <Text style={[styles.tailTeamName, { color: textPrimary }]} numberOfLines={1}>
                          {ev.homeTeam.name}
                        </Text>
                      </View>
                      <Text style={[styles.tailVsText, { color: textSecondary }]}>vs</Text>
                      <View style={[styles.tailTeamItem, { justifyContent: 'flex-end' }]}>
                        <Text
                          style={[styles.tailTeamName, { color: textPrimary, textAlign: 'right' }]}
                          numberOfLines={1}
                        >
                          {ev.awayTeam.name}
                        </Text>
                        <TeamLogo
                          teamName={ev.awayTeam.name}
                          logoUrl={ev.awayTeam.logo}
                          leagueName={ev.leagueName}
                          size={22}
                        />
                      </View>
                    </View>

                    <View style={styles.tailFooterRow}>
                      <View style={[styles.tailPredPill, { backgroundColor: cardBg, borderColor: borderCol }]}>
                        <Text style={[styles.tailPredText, { color: textPrimary }]} numberOfLines={1}>
                          {ev.prediction}
                        </Text>
                        <Text style={[styles.tailOddText, { color: primary }]}>{ev.odd}</Text>
                      </View>
                      <TouchableOpacity
                        style={[styles.tailActionBtn, { backgroundColor: primarySoftBg }]}
                        onPress={() => rerollSingleEvent(realIdx)}
                        accessibilityLabel="Régénérer ce match"
                      >
                        <Ionicons name="shuffle" size={15} color={primary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.tailActionBtn, { backgroundColor: cardBg, borderColor: borderCol, borderWidth: 1 }]}
                        onPress={() => {
                          setTailTeamSlot('home');
                          setEditingTailIndex(realIdx);
                        }}
                        accessibilityLabel="Modifier ce match"
                      >
                        <Ionicons name="create-outline" size={15} color={textPrimary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* SECTION 5 : IDENTITÉ, MISE & SAUVEGARDE */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.sectionTitle, { color: primary }]}>
            {tailEvents.length > 0 ? '5.' : '4.'} TICKET, MISE & VALIDATION
          </Text>

          <Text style={[styles.fieldLabel, { color: textSecondary }]}>
            ID personnalisé optionnel (11 chiffres, vide = auto)
          </Text>
          <TextInput
            style={[styles.input, { backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary }]}
            value={customTicketId}
            onChangeText={setCustomTicketId}
            keyboardType="numeric"
            placeholder="Ex: 95574662089"
            placeholderTextColor={textSecondary}
          />

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              onPress={() => setIsLiveBadge(!isLiveBadge)}
            >
              <Ionicons
                name={isLiveBadge ? 'checkbox' : 'square-outline'}
                size={20}
                color={isLiveBadge ? primary : textSecondary}
              />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: textPrimary }}>
                <Text style={{ color: '#EF4444' }}>• </Text>Badge En Direct FIFA
              </Text>
            </TouchableOpacity>
            {isLiveBadge && (
              <TextInput
                style={[
                  styles.input,
                  {
                    width: 90,
                    textAlign: 'center',
                    backgroundColor: surfaceBg,
                    borderColor: borderCol,
                    color: textPrimary,
                  },
                ]}
                value={liveElapsedInput}
                onChangeText={setLiveElapsedInput}
                placeholder="02:15"
                placeholderTextColor={textSecondary}
              />
            )}
          </View>

          {/* Mise */}
          <Text style={[styles.fieldLabel, { color: textSecondary, marginTop: 12 }]}>
            Mise virtuelle (₣)
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: surfaceBg,
                borderColor: borderCol,
                color: textPrimary,
                fontSize: 16,
                fontWeight: '800',
              },
            ]}
            value={stake}
            onChangeText={setStake}
            keyboardType="numeric"
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, paddingVertical: 6 }}
          >
            {STAKE_PRESETS.map((val) => {
              const active = stake === val;
              return (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.stakePresetChip,
                    { backgroundColor: surfaceBg, borderColor: borderCol },
                    active && { backgroundColor: primary, borderColor: primary },
                  ]}
                  onPress={() => setStake(val)}
                >
                  <Text
                    style={[
                      styles.stakePresetText,
                      { color: active ? primaryText : textPrimary },
                    ]}
                  >
                    {Number(val).toLocaleString('fr-FR')} ₣
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Cashout */}
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}
            onPress={() => setEnableCashout(!enableCashout)}
          >
            <Ionicons
              name={enableCashout ? 'checkbox' : 'square-outline'}
              size={20}
              color={enableCashout ? primary : textSecondary}
            />
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: textPrimary }}>
              Activer la vente immédiate (cashout)
            </Text>
          </TouchableOpacity>

          {enableCashout && (
            <TextInput
              style={[
                styles.input,
                { marginTop: 6, backgroundColor: surfaceBg, borderColor: borderCol, color: textPrimary },
              ]}
              value={customCashoutAmount}
              onChangeText={setCustomCashoutAmount}
              keyboardType="numeric"
              placeholder={`Montant cashout optionnel (défaut: ${Math.round(numericStake * 0.94)} ₣)`}
              placeholderTextColor={textSecondary}
            />
          )}

          {/* Encart Résumé Combiné FIFA */}
          <View style={[styles.summaryBox, { backgroundColor: surfaceBg, borderColor: borderCol }]}>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: textSecondary }]}>Type :</Text>
              <Text style={[styles.summaryVal, { color: textPrimary }]}>
                Combiné FIFA ({combineMode === 'exact_score' ? 'Scores Exacts' : 'Multi-Options'})
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: textSecondary }]}>Événements :</Text>
              <Text style={[styles.summaryVal, { color: textPrimary }]}>
                {events.length} matchs FIFA
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: textSecondary }]}>Horaires :</Text>
              <Text style={[styles.summaryVal, { color: textPrimary }]}>{scheduleSummaryText}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: textSecondary }]}>Cote totale :</Text>
              <Text style={[styles.summaryVal, { color: primary, fontWeight: '900', fontSize: 15 }]}>
                {formatCleanOdds(totalOdds)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: textSecondary }]}>Gains potentiels :</Text>
              <Text style={[styles.summaryVal, { color: '#16A34A', fontWeight: '900', fontSize: 15 }]}>
                {potentialPayout.toLocaleString('fr-FR')} ₣
              </Text>
            </View>
          </View>

          {/* Boutons d'action */}
          <TouchableOpacity
            style={[styles.primarySaveBtn, { backgroundColor: primary }]}
            onPress={handleSaveFifaCombine}
            activeOpacity={0.85}
          >
            <Ionicons name="checkmark-circle" size={19} color={primaryText} />
            <Text style={[styles.primarySaveBtnText, { color: primaryText }]}>
              Sauvegarder le combiné FIFA
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryCouponBtn, { backgroundColor: primarySoftBg, borderColor: primary }]}
            onPress={handleSendToActiveCoupon}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="ticket-confirmation-outline" size={18} color={primary} />
            <Text style={[styles.secondaryCouponBtnText, { color: primary }]}>
              Charger dans l'onglet Coupon
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* MODALE D'ÉDITION D'UN ÉVÉNEMENT AUTO-GÉNÉRÉ (#3 à #N) */}
      {editingTailIndex !== null && editingTailEvent && (
        <Modal
          visible={true}
          transparent
          animationType="slide"
          onRequestClose={() => setEditingTailIndex(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalSheet, modalSheetStyle, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <View style={[styles.modalHeader, { borderBottomColor: borderCol }]}>
                <Text style={[styles.modalTitle, { color: textPrimary }]}>
                  Événement FIFA #{editingTailIndex + 1}
                </Text>
                <TouchableOpacity onPress={() => setEditingTailIndex(null)}>
                  <Ionicons name="close" size={24} color={textSecondary} />
                </TouchableOpacity>
              </View>
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 14, paddingBottom: 26 }}
                keyboardShouldPersistTaps="always"
              >
                {renderFifaEventEditor(
                  editingTailEvent,
                  editingTailIndex,
                  tailTeamSlot,
                  setTailTeamSlot,
                  true
                )}
                <TouchableOpacity
                  style={[styles.primarySaveBtn, { backgroundColor: primary, marginTop: 14 }]}
                  onPress={() => setEditingTailIndex(null)}
                >
                  <Text style={[styles.primarySaveBtnText, { color: primaryText }]}>
                    Valider les modifications
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  fifaHeaderBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  fifaHeaderBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  scrollContent: {
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  card: {
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  helperSubText: {
    fontSize: 11,
    marginBottom: 10,
    lineHeight: 15,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeCard: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  modeTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 5,
    textAlign: 'center',
  },
  modeSub: {
    fontSize: 10.5,
    marginTop: 2,
    textAlign: 'center',
  },
  optionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  toggleOptionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  toggleOptionText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  smallChoicePill: {
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallChoiceText: {
    fontSize: 11,
    fontWeight: '700',
  },
  countSummaryPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  countSummaryText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  countControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginTop: 10,
    marginBottom: 6,
  },
  stepperSquareBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBigVal: {
    fontSize: 24,
    fontWeight: '900',
  },
  countBigSub: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  presetNumChip: {
    minWidth: 36,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  presetNumText: {
    fontSize: 12,
    fontWeight: '800',
  },
  dividerLine: {
    height: 1,
    marginVertical: 12,
  },
  subLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    marginBottom: 4,
  },
  subLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 6,
  },
  slotHint: {
    fontSize: 11,
  },
  nowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  nowBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
  },
  shiftChip: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  shiftChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  intervalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  intervalUnitText: {
    fontSize: 12,
    fontWeight: '700',
  },
  intervalPresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  intervalPresetText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  schedulePreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 6,
  },
  schedulePreviewText: {
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  pinnedTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  pinnedSummaryCard: {
    flex: 1,
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
  },
  pinnedCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  miniIdxBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  pinnedTimeText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  pinnedOddText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  pinnedTeamsText: {
    fontSize: 12,
    fontWeight: '800',
  },
  pinnedPredText: {
    fontSize: 10.5,
    marginTop: 2,
  },
  pinnedEditorWrap: {
    borderTopWidth: 1,
    paddingTop: 10,
  },
  editorTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  eventNumberBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  eventNumberBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  editorHeading: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  editorSub: {
    fontSize: 10.5,
    marginTop: 2,
  },
  rerollSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  rerollSmallBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  leagueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: 230,
  },
  leagueChipLogo: {
    width: 22,
    height: 22,
  },
  leagueChipName: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  leagueChipMeta: {
    fontSize: 9.5,
    fontWeight: '600',
  },
  matchupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  teamSlotCard: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1.5,
    padding: 8,
    alignItems: 'center',
    gap: 5,
  },
  slotTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  slotTagText: {
    fontSize: 9,
    fontWeight: '900',
  },
  slotTeamName: {
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  swapBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  teamChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    maxWidth: 130,
  },
  periodPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  periodPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  optCatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  optCatChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  exactBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 8,
  },
  scorePresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    minWidth: 52,
  },
  scorePresetScore: {
    fontSize: 13,
    fontWeight: '900',
  },
  scorePresetOdd: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },
  exactStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  exactStepperCol: {
    flex: 1,
    alignItems: 'center',
  },
  exactStepperTeam: {
    fontSize: 10.5,
    fontWeight: '700',
    marginBottom: 4,
  },
  exactStepperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  exactStepBtn: {
    padding: 6,
  },
  exactStepVal: {
    fontSize: 17,
    fontWeight: '900',
  },
  exactDash: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 14,
  },
  predChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 10,
    paddingRight: 5,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  predChipLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  predChipOddBox: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  predChipOddText: {
    fontSize: 11,
    fontWeight: '800',
  },
  twoHalvesBox: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  halfInput: {
    width: 40,
    height: 34,
    borderRadius: 6,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
  },
  switchPinnedBtn: {
    marginTop: 12,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
  },
  switchPinnedBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  regenAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  regenAllBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  tailEventCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 9,
  },
  tailEventHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 6,
  },
  tailLeagueText: {
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  tailTimeBadge: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  tailTeamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 7,
  },
  tailTeamItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tailTeamName: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  tailVsText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tailFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tailPredPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    gap: 6,
  },
  tailPredText: {
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  tailOddText: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  tailActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stakePresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  stakePresetText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  summaryBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    marginTop: 12,
    gap: 5,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  summaryVal: {
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  primarySaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 11,
    marginTop: 12,
  },
  primarySaveBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryCouponBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    marginTop: 8,
  },
  secondaryCouponBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '88%',
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
});
