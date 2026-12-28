import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { MatchEvent } from '../../types/bet';
import { useThemeStore } from '../../store/themeStore';
import { getHeaderBgColor } from '../../theme/themes';
import { useSyncModalTopSafeArea } from '../../utils/systemTopBar';
import { useResponsive } from '../../utils/responsive';
import { useTranslation } from '../../store/languageStore';
import { OddsChangePolicy, DAILY_ACCUMULATOR_EVENTS, computeTicketOdds } from '../../store/couponStore';
import { formatCleanOdds } from '../../utils/oddsFormatter';
import { TeamLogo } from '../common/TeamLogo';
import { SoccerBallCouponIcon } from '../common/CouponIcons';
import {
  getOneXBetCouponPalette,
  formatOneXBetAmount,
  ONEXBET_FONT_FAMILY,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from './oneXBetCouponTheme';

// ============================================================================
// 1. PARAMÈTRES DE CHANGEMENT DE COTE (Engrenage dans BetBottomSheet 1xBet)
// ============================================================================
interface OddsPolicyBottomSheetProps {
  visible: boolean;
  policy: OddsChangePolicy;
  onSelect: (policy: OddsChangePolicy) => void;
  onClose: () => void;
}

export const OddsPolicyBottomSheet: React.FC<OddsPolicyBottomSheetProps> = ({
  visible,
  policy,
  onSelect,
  onClose,
}) => {
  const { currentTheme } = useThemeStore();
  const { t } = useTranslation();
  const { modalSheetStyle, bottomSafeInset } = useResponsive();
  const palette = getOneXBetCouponPalette(currentTheme);
  useSyncModalTopSafeArea(visible, getHeaderBgColor(currentTheme), currentTheme?.isDark ? 0.56 : 0.44);

  const options: Array<{ id: OddsChangePolicy; title: string; subtitle: string }> = [
    {
      id: 'ask',
      title: t('coupon.policyAskTitle'),
      subtitle: t('coupon.policyAskDesc'),
    },
    {
      id: 'up',
      title: t('coupon.policyUpTitle'),
      subtitle: t('coupon.policyUpDesc'),
    },
    {
      id: 'any',
      title: t('coupon.policyAnyTitle'),
      subtitle: t('coupon.policyAnyDesc'),
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[styles.backdrop, { backgroundColor: palette.backdrop }]} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            modalSheetStyle,
            { backgroundColor: palette.sheetBodyBg, paddingBottom: Math.max(20, bottomSafeInset + 14) },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: palette.sheetHandle }]} />
          </View>
          <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
            {t('coupon.policyTitle')}
          </Text>

          <View style={{ gap: 8 }}>
            {options.map((opt) => {
              const selected = policy === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerLightHaptic();
                    onSelect(opt.id);
                    onClose();
                  }}
                  style={[
                    styles.policyCard,
                    {
                      backgroundColor: selected ? palette.softBlueBg : palette.recessedBg,
                      borderColor: selected ? palette.primaryBlue : 'transparent',
                    },
                  ]}
                >
                  <View style={{ flex: 1, marginRight: 12 }}>
                    <Text
                      style={[
                        styles.policyCardTitle,
                        { color: selected ? palette.primaryBlue : palette.textPrimary },
                      ]}
                    >
                      {opt.title}
                    </Text>
                    <Text style={[styles.policyCardSub, { color: palette.textSecondary }]}>
                      {opt.subtitle}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      { borderColor: selected ? palette.primaryBlue : palette.textMuted },
                    ]}
                  >
                    {selected && (
                      <View style={[styles.radioInner, { backgroundColor: palette.primaryBlue }]} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ============================================================================
// 2. ADVANCEBET INFO MODAL (Bouton Advancebet ? dans BetBottomSheet 1xBet)
// ============================================================================
interface AdvancebetInfoModalProps {
  visible: boolean;
  availableAmount: number;
  pendingCount: number;
  onClose: () => void;
}

export const AdvancebetInfoModal: React.FC<AdvancebetInfoModalProps> = ({
  visible,
  availableAmount,
  pendingCount,
  onClose,
}) => {
  const { currentTheme } = useThemeStore();
  const { t } = useTranslation();
  const palette = getOneXBetCouponPalette(currentTheme);
  useSyncModalTopSafeArea(visible, getHeaderBgColor(currentTheme), currentTheme?.isDark ? 0.56 : 0.44);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[styles.centerBackdrop, { backgroundColor: palette.backdrop }]} onPress={onClose}>
        <Pressable
          style={[styles.dialogCard, { backgroundColor: palette.dialogBg }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.dialogTitle, { color: palette.textPrimary }]}>
            {t('coupon.advancebet')}
          </Text>
          <Text style={[styles.dialogBody, { color: palette.textSecondary }]}>
            {t('coupon.advancebetDesc')}
          </Text>

          <View style={[styles.advanceSummaryBox, { backgroundColor: palette.recessedBg }]}>
            <View style={styles.advanceRow}>
              <Text style={[styles.advanceLabel, { color: palette.textSecondary }]}>
                {t('status.pending')}
              </Text>
              <Text style={[styles.advanceValue, { color: palette.textPrimary }]}>
                {pendingCount}
              </Text>
            </View>
            <View style={[styles.advanceRow, { marginTop: 8 }]}>
              <Text style={[styles.advanceLabel, { color: palette.textSecondary }]}>
                {t('coupon.advancebet')}
              </Text>
              <Text
                style={[
                  styles.advanceValue,
                  { color: availableAmount > 0 ? palette.accentGreen : palette.textPrimary },
                ]}
              >
                {availableAmount > 0 ? formatOneXBetAmount(availableAmount) : '0 ₣'}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.primaryFullBtn, { backgroundColor: palette.primaryBlue }]}
            activeOpacity={0.82}
            onPress={() => {
              triggerLightHaptic();
              onClose();
            }}
          >
            <Text style={styles.primaryFullBtnText}>{t('common.ok')}</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ============================================================================
// 3. COMBINÉ DU JOUR BOTTOM SHEET (Carte 3 de l'état vide 1xBet)
// ============================================================================
interface DailyComboBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onLoadCombo: (events: MatchEvent[]) => void;
}

export const DailyComboBottomSheet: React.FC<DailyComboBottomSheetProps> = ({
  visible,
  onClose,
  onLoadCombo,
}) => {
  const { currentTheme } = useThemeStore();
  const { t } = useTranslation();
  const { modalSheetStyle, bottomSafeInset, height: viewportHeight } = useResponsive();
  const palette = getOneXBetCouponPalette(currentTheme);
  useSyncModalTopSafeArea(visible, getHeaderBgColor(currentTheme), currentTheme?.isDark ? 0.56 : 0.44);

  const comboEvents = DAILY_ACCUMULATOR_EVENTS;
  const totalOdds = useMemo(() => computeTicketOdds(comboEvents, 'Combiné'), [comboEvents]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[styles.backdrop, { backgroundColor: palette.backdrop }]} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            modalSheetStyle,
            {
              backgroundColor: palette.sheetBodyBg,
              maxHeight: Math.round(viewportHeight * 0.84),
              paddingBottom: Math.max(20, bottomSafeInset + 12),
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: palette.sheetHandle }]} />
          </View>

          <View style={styles.sheetHeaderSplit}>
            <View>
              <Text style={[styles.sheetTitleLeft, { color: palette.textPrimary }]}>
                {t('coupon.dailyComboTitle')}
              </Text>
              <Text style={[styles.sheetSubtitleLeft, { color: palette.textSecondary }]}>
                {`${comboEvents.length} ${t('common.events')} · Boost +10%`}
              </Text>
            </View>
            <View style={[styles.oddsChipBadge, { backgroundColor: palette.softBlueBg }]}>
              <Text style={[styles.oddsChipText, { color: palette.primaryBlue }]}>
                {formatCleanOdds(totalOdds)}
              </Text>
            </View>
          </View>

          <ScrollView style={{ maxHeight: Math.round(viewportHeight * 0.46) }} showsVerticalScrollIndicator={false}>
            {comboEvents.map((ev) => (
              <View
                key={ev.id}
                style={[styles.comboMatchRow, { backgroundColor: palette.recessedBg }]}
              >
                <View style={styles.comboDateLine}>
                  <SoccerBallCouponIcon size={13} color={palette.headerIcon} />
                  <Text style={[styles.comboDateText, { color: palette.textSecondary }]}>
                    {ev.date}
                  </Text>
                </View>

                <View style={styles.comboTeamsLine}>
                  <View style={styles.comboTeamPair}>
                    <TeamLogo teamName={ev.homeTeam.name} logoUrl={ev.homeTeam.logo} size={22} />
                    <Text style={[styles.comboTeamName, { color: palette.textPrimary }]} numberOfLines={1}>
                      {ev.homeTeam.name}
                    </Text>
                  </View>
                  <Text style={[styles.comboVs, { color: palette.textMuted }]}>VS</Text>
                  <View style={styles.comboTeamPair}>
                    <TeamLogo teamName={ev.awayTeam.name} logoUrl={ev.awayTeam.logo} size={22} />
                    <Text style={[styles.comboTeamName, { color: palette.textPrimary }]} numberOfLines={1}>
                      {ev.awayTeam.name}
                    </Text>
                  </View>
                </View>

                <View style={styles.comboMarketFooter}>
                  <Text style={[styles.comboMarketText, { color: palette.textSecondary }]} numberOfLines={1}>
                    {ev.prediction}
                  </Text>
                  <Text style={[styles.comboOddText, { color: palette.textPrimary }]}>
                    {formatCleanOdds(ev.odd)}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              triggerSuccessHaptic();
              onLoadCombo(comboEvents);
              onClose();
            }}
            style={[styles.greenFullBtn, { backgroundColor: palette.accentGreen, marginTop: 14 }]}
          >
            <Text style={styles.primaryFullBtnText}>
              {`${t('coupon.loadCombo')} (${formatCleanOdds(totalOdds)})`}
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ============================================================================
// 4. RECHERCHE D'ÉVÉNEMENT BOTTOM SHEET (Carte 2 de l'état vide 1xBet)
// ============================================================================
interface SearchFixturePreset {
  id: string;
  league: string;
  date: string;
  homeName: string;
  homeLogo: string;
  awayName: string;
  awayLogo: string;
  odds: { v1: number; x: number; v2: number };
}

const SEARCHABLE_FIXTURES: SearchFixturePreset[] = [
  {
    id: 'srch-1',
    league: 'France. Ligue 1',
    date: '16.01.2027 (17:15)',
    homeName: 'Angers SCO',
    homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7868.png',
    awayName: 'Paris Saint-Germain',
    awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
    odds: { v1: 16, x: 7.4, v2: 1.18 },
  },
  {
    id: 'srch-2',
    league: 'Europe. Ligue des Champions',
    date: '20.01.2027 (21:00)',
    homeName: 'Como',
    homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2572.png',
    awayName: 'Paris Saint-Germain',
    awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
    odds: { v1: 3.37, x: 3.65, v2: 2.08 },
  },
  {
    id: 'srch-3',
    league: 'Angleterre. Premier League',
    date: '16.12.2026 (20:30)',
    homeName: 'Crystal Palace',
    homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/384.png',
    awayName: 'Sunderland',
    awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/366.png',
    odds: { v1: 2.103, x: 3.45, v2: 3.55 },
  },
  {
    id: 'srch-4',
    league: 'Angleterre. Premier League',
    date: '16.12.2026 (21:00)',
    homeName: 'Liverpool',
    homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
    awayName: 'Bournemouth',
    awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/349.png',
    odds: { v1: 1.97, x: 3.72, v2: 3.65 },
  },
  {
    id: 'srch-5',
    league: 'Europe. Ligue des Champions',
    date: '21.01.2027 (21:00)',
    homeName: 'Real Madrid',
    homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
    awayName: 'Bayern Munich',
    awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
    odds: { v1: 2.18, x: 3.5, v2: 3.22 },
  },
  {
    id: 'srch-6',
    league: 'Espagne. La Liga',
    date: '22.01.2027 (20:45)',
    homeName: 'Barcelona',
    homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
    awayName: 'Atlético Madrid',
    awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png',
    odds: { v1: 1.88, x: 3.6, v2: 4.1 },
  },
  {
    id: 'srch-7',
    league: 'Angleterre. Premier League',
    date: '23.01.2027 (18:30)',
    homeName: 'Arsenal',
    homeLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
    awayName: 'Manchester City',
    awayLogo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
    odds: { v1: 2.45, x: 3.35, v2: 2.85 },
  },
];

interface EventSearchBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onAddEvent: (ev: MatchEvent) => void;
  activeEventIds: string[];
}

export const EventSearchBottomSheet: React.FC<EventSearchBottomSheetProps> = ({
  visible,
  onClose,
  onAddEvent,
  activeEventIds,
}) => {
  const { currentTheme } = useThemeStore();
  const { t } = useTranslation();
  const { modalSheetStyle, bottomSafeInset, height: viewportHeight } = useResponsive();
  const palette = getOneXBetCouponPalette(currentTheme);
  useSyncModalTopSafeArea(visible, getHeaderBgColor(currentTheme), currentTheme?.isDark ? 0.56 : 0.44);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SEARCHABLE_FIXTURES;
    return SEARCHABLE_FIXTURES.filter(
      (f) =>
        f.homeName.toLowerCase().includes(q) ||
        f.awayName.toLowerCase().includes(q) ||
        f.league.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelectPick = (f: SearchFixturePreset, pick: 'V1' | 'X' | 'V2', odd: number) => {
    triggerLightHaptic();
    onAddEvent({
      id: `${f.id}-${pick}`,
      sport: 'Football',
      league: f.league,
      date: f.date,
      homeTeam: { name: f.homeName, logo: f.homeLogo },
      awayTeam: { name: f.awayName, logo: f.awayLogo },
      prediction: `Temps réglementaire, 1X2: ${pick}`,
      odd,
      status: 'Accepté',
      gameCategory: 'sports',
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={[styles.backdrop, { backgroundColor: palette.backdrop }]} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              modalSheetStyle,
              {
                backgroundColor: palette.sheetBodyBg,
                maxHeight: Math.round(viewportHeight * 0.86),
                paddingBottom: Math.max(18, bottomSafeInset + 12),
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.handleWrap}>
              <View style={[styles.handle, { backgroundColor: palette.sheetHandle }]} />
            </View>

            <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
              {t('coupon.eventSearchTitle')}
            </Text>

            {/* Barre de recherche */}
            <View style={[styles.searchInputRow, { backgroundColor: palette.recessedBg }]}>
              <Ionicons name="search" size={18} color={palette.primaryBlue} style={{ marginRight: 8 }} />
              <TextInput
                style={[
                  styles.searchInput,
                  { color: palette.textPrimary },
                  Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                ]}
                placeholder={t('coupon.searchPlaceholder')}
                placeholderTextColor={palette.textMuted}
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={18} color={palette.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView style={{ maxHeight: Math.round(viewportHeight * 0.48) }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {filtered.length === 0 ? (
                <View style={styles.emptySearchBox}>
                  <Text style={[styles.emptySearchText, { color: palette.textSecondary }]}>
                    {`${t('coupon.noEventsFound')} « ${query} »`}
                  </Text>
                </View>
              ) : (
                filtered.map((f) => (
                  <View
                    key={f.id}
                    style={[styles.searchFixtureCard, { backgroundColor: palette.recessedBg }]}
                  >
                    <View style={styles.comboDateLine}>
                      <SoccerBallCouponIcon size={13} color={palette.headerIcon} />
                      <Text style={[styles.comboDateText, { color: palette.textSecondary }]}>
                        {f.league} · {f.date}
                      </Text>
                    </View>

                    <View style={styles.comboTeamsLine}>
                      <View style={styles.comboTeamPair}>
                        <TeamLogo teamName={f.homeName} logoUrl={f.homeLogo} size={22} />
                        <Text style={[styles.comboTeamName, { color: palette.textPrimary }]} numberOfLines={1}>
                          {f.homeName}
                        </Text>
                      </View>
                      <Text style={[styles.comboVs, { color: palette.textMuted }]}>VS</Text>
                      <View style={styles.comboTeamPair}>
                        <TeamLogo teamName={f.awayName} logoUrl={f.awayLogo} size={22} />
                        <Text style={[styles.comboTeamName, { color: palette.textPrimary }]} numberOfLines={1}>
                          {f.awayName}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.oddsPicksRow}>
                      {([
                        { pick: 'V1' as const, odd: f.odds.v1 },
                        { pick: 'X' as const, odd: f.odds.x },
                        { pick: 'V2' as const, odd: f.odds.v2 },
                      ]).map(({ pick, odd }) => {
                        const isPicked = activeEventIds.includes(`${f.id}-${pick}`);
                        return (
                          <TouchableOpacity
                            key={pick}
                            activeOpacity={0.78}
                            onPress={() => handleSelectPick(f, pick, odd)}
                            style={[
                              styles.oddPickBtn,
                              {
                                backgroundColor: isPicked
                                  ? palette.primaryBlue
                                  : palette.cardBg,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.oddPickLabel,
                                { color: isPicked ? 'rgba(255,255,255,0.85)' : palette.textSecondary },
                              ]}
                            >
                              {pick}
                            </Text>
                            <Text
                              style={[
                                styles.oddPickValue,
                                { color: isPicked ? '#FFFFFF' : palette.textPrimary },
                              ]}
                            >
                              {formatCleanOdds(odd)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                triggerLightHaptic();
                onClose();
              }}
              style={[styles.primaryFullBtn, { backgroundColor: palette.primaryBlue, marginTop: 12 }]}
            >
              <Text style={styles.primaryFullBtnText}>
                {activeEventIds.length > 0
                  ? `${t('coupon.title')} (${activeEventIds.length})`
                  : t('common.close')}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ============================================================================
// 5. MODIFIER LE SOLDE / RECHARGER LE COMPTE BOTTOM SHEET (1xBet : Ajouter / Réduire / Fixer)
// ============================================================================
interface DepositBottomSheetProps {
  visible: boolean;
  currentBalance: number;
  onClose: () => void;
  onDeposit: (amount: number) => void;
  onWithdraw?: (amount: number) => void;
  onSetBalance?: (amount: number) => void;
}

export const DepositBottomSheet: React.FC<DepositBottomSheetProps> = ({
  visible,
  currentBalance,
  onClose,
  onDeposit,
  onWithdraw,
  onSetBalance,
}) => {
  const { currentTheme } = useThemeStore();
  const { t } = useTranslation();
  const { modalSheetStyle, bottomSafeInset } = useResponsive();
  const palette = getOneXBetCouponPalette(currentTheme);
  useSyncModalTopSafeArea(visible, getHeaderBgColor(currentTheme), currentTheme?.isDark ? 0.56 : 0.44);

  const [mode, setMode] = useState<'add' | 'subtract' | 'set'>('add');
  const [amountStr, setAmountStr] = useState('50000');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setMode('add');
      setAmountStr('50000');
      setError(null);
      setIsSubmitting(false);
    }
  }, [visible]);

  const safeCurrent = Math.max(0, Number(currentBalance) || 0);
  const parsedVal = (() => {
    const cleaned = amountStr.replace(',', '.').replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    const n = parseFloat(normalized);
    return Number.isFinite(n) ? n : NaN;
  })();

  const previewBalance = (() => {
    if (!Number.isFinite(parsedVal) || (mode === 'set' ? parsedVal < 0 : parsedVal <= 0)) {
      return safeCurrent;
    }
    if (mode === 'add') return Math.round((safeCurrent + parsedVal) * 100) / 100;
    if (mode === 'subtract') return Math.round(Math.max(0, safeCurrent - parsedVal) * 100) / 100;
    return Math.round(Math.max(0, parsedVal) * 100) / 100;
  })();

  const handleSwitchMode = (nextMode: 'add' | 'subtract' | 'set') => {
    triggerLightHaptic();
    setMode(nextMode);
    setError(null);
    if (nextMode === 'set') {
      setAmountStr(String(Math.round(safeCurrent * 100) / 100));
    } else if (nextMode === 'subtract') {
      setAmountStr(safeCurrent >= 10000 ? '10000' : String(Math.floor(safeCurrent)));
    } else {
      setAmountStr('50000');
    }
  };

  const handleConfirm = () => {
    if (mode === 'set') {
      if (!Number.isFinite(parsedVal) || parsedVal < 0) {
        setError('Veuillez saisir un solde valide (≥ 0 ₣).');
        return;
      }
    } else if (!Number.isFinite(parsedVal) || parsedVal <= 0) {
      setError('Veuillez saisir un montant supérieur à 0 ₣.');
      return;
    } else if (mode === 'subtract' && safeCurrent <= 0) {
      setError('Votre solde est déjà à 0 ₣.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    triggerSuccessHaptic();
    const cleanVal = Math.round(parsedVal * 100) / 100;
    setTimeout(() => {
      if (mode === 'add') {
        onDeposit(cleanVal);
      } else if (mode === 'subtract') {
        const deduct = Math.min(cleanVal, safeCurrent);
        if (onWithdraw) onWithdraw(deduct);
        else if (onSetBalance) onSetBalance(Math.max(0, safeCurrent - deduct));
      } else {
        if (onSetBalance) onSetBalance(cleanVal);
        else if (cleanVal >= safeCurrent) onDeposit(cleanVal - safeCurrent);
        else if (onWithdraw) onWithdraw(safeCurrent - cleanVal);
      }
      setIsSubmitting(false);
      onClose();
    }, 180);
  };

  const activeColor =
    mode === 'add'
      ? palette.accentGreen
      : mode === 'subtract'
        ? palette.accentRed
        : palette.primaryBlue;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={[styles.backdrop, { backgroundColor: palette.backdrop }]} onPress={onClose}>
          <Pressable
            style={[
              styles.sheet,
              modalSheetStyle,
              {
                backgroundColor: palette.sheetBodyBg,
                paddingBottom: Math.max(20, bottomSafeInset + 14),
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.handleWrap}>
              <View style={[styles.handle, { backgroundColor: palette.sheetHandle }]} />
            </View>

            <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
              Modifier le solde
            </Text>

            {/* Sélecteur Ajouter / Réduire / Fixer */}
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: palette.recessedBg,
                borderRadius: 11,
                padding: 3.5,
                gap: 6,
                marginTop: 8,
                marginBottom: 10,
              }}
            >
              {[
                { key: 'add' as const, label: '+ Ajouter', color: palette.accentGreen },
                { key: 'subtract' as const, label: '− Réduire', color: palette.accentRed },
                { key: 'set' as const, label: '= Fixer', color: palette.primaryBlue },
              ].map((tab) => {
                const isAct = mode === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    activeOpacity={0.8}
                    onPress={() => handleSwitchMode(tab.key)}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 8.5,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isAct ? tab.color : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '700',
                        color: isAct ? '#FFFFFF' : palette.textPrimary,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.depositBalanceHint, { color: palette.textSecondary }]}>
              {`${t('common.balance')} : `}
              <Text style={{ color: palette.textPrimary, fontWeight: '700' }}>
                {formatOneXBetAmount(safeCurrent)}
              </Text>
              {'  →  '}
              <Text style={{ color: activeColor, fontWeight: '700' }}>
                {formatOneXBetAmount(previewBalance)}
              </Text>
            </Text>

            <View style={styles.depositQuickRow}>
              {[5000, 25000, 50000, 100000].map((preset) => {
                const active = amountStr === String(preset);
                return (
                  <TouchableOpacity
                    key={preset}
                    activeOpacity={0.78}
                    onPress={() => {
                      triggerLightHaptic();
                      setAmountStr(String(preset));
                      setError(null);
                    }}
                    style={[
                      styles.depositQuickPill,
                      {
                        backgroundColor: active ? activeColor : palette.softBlueBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.depositQuickText,
                        { color: active ? '#FFFFFF' : palette.softBlueText },
                      ]}
                    >
                      {mode === 'add' ? '+' : mode === 'subtract' ? '−' : ''}
                      {formatOneXBetAmount(preset, { includeCurrency: false })}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {mode === 'subtract' && safeCurrent > 0 && (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerLightHaptic();
                    setAmountStr(String(Math.floor(safeCurrent / 2)));
                    setError(null);
                  }}
                  style={[
                    styles.depositQuickPill,
                    { backgroundColor: palette.recessedBg, flex: 1 },
                  ]}
                >
                  <Text style={[styles.depositQuickText, { color: palette.accentRed }]}>
                    −50 %
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.78}
                  onPress={() => {
                    triggerLightHaptic();
                    setAmountStr(String(Math.round(safeCurrent * 100) / 100));
                    setError(null);
                  }}
                  style={[
                    styles.depositQuickPill,
                    { backgroundColor: palette.recessedBg, flex: 1 },
                  ]}
                >
                  <Text style={[styles.depositQuickText, { color: palette.accentRed }]}>
                    Tout retirer (0 ₣)
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <View
              style={[
                styles.depositInputBox,
                {
                  backgroundColor: palette.recessedBg,
                  borderColor: error ? palette.accentRed : activeColor,
                  borderWidth: 1.2,
                },
              ]}
            >
              <TextInput
                style={[
                  styles.depositInput,
                  { color: palette.textPrimary },
                  Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                ]}
                keyboardType="decimal-pad"
                value={amountStr}
                onChangeText={(txt) => {
                  setAmountStr(txt.replace(/[^0-9.,]/g, ''));
                  setError(null);
                }}
                placeholder="Montant en ₣"
                placeholderTextColor={palette.textMuted}
                returnKeyType="done"
                onSubmitEditing={handleConfirm}
              />
              <Text style={[styles.depositCurrency, { color: palette.textSecondary }]}>₣</Text>
            </View>

            {error ? (
              <Text style={[styles.errorLine, { color: palette.accentRed }]}>{error}</Text>
            ) : null}

            <View style={styles.depositFooterRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onClose}
                style={[styles.secondaryHalfBtn, { backgroundColor: palette.softBlueBg }]}
              >
                <Text style={[styles.secondaryHalfText, { color: palette.softBlueText }]}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isSubmitting}
                onPress={handleConfirm}
                style={[styles.primaryHalfBtn, { backgroundColor: activeColor }]}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryFullBtnText}>
                    {mode === 'add'
                      ? 'Ajouter'
                      : mode === 'subtract'
                        ? 'Réduire'
                        : 'Appliquer'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ============================================================================
// 6. CONFIRMATION DE CHANGEMENT DE COTE (Si politique === 'ask')
// ============================================================================
interface OddsChangedConfirmModalProps {
  visible: boolean;
  previousOdds: string;
  currentOdds: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const OddsChangedConfirmModal: React.FC<OddsChangedConfirmModalProps> = ({
  visible,
  previousOdds,
  currentOdds,
  onCancel,
  onConfirm,
}) => {
  const { currentTheme } = useThemeStore();
  const { t } = useTranslation();
  const palette = getOneXBetCouponPalette(currentTheme);
  useSyncModalTopSafeArea(visible, getHeaderBgColor(currentTheme), currentTheme?.isDark ? 0.56 : 0.44);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <Pressable style={[styles.centerBackdrop, { backgroundColor: palette.backdrop }]} onPress={onCancel}>
        <Pressable
          style={[styles.dialogCard, { backgroundColor: palette.dialogBg }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.alertBadgeCircle, { backgroundColor: palette.softBlueBg }]}>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 8V13M12 16.5H12.01"
                stroke={palette.primaryBlue}
                strokeWidth={2.4}
                strokeLinecap="round"
              />
            </Svg>
          </View>
          <Text style={[styles.dialogTitle, { color: palette.textPrimary }]}>
            {t('coupon.oddsChangedTitle')}
          </Text>
          <Text style={[styles.dialogBody, { color: palette.textSecondary }]}>
            {t('coupon.oddsChangedMessage', { oldOdds: previousOdds, newOdds: currentOdds })}
          </Text>

          <View style={styles.depositFooterRow}>
            <TouchableOpacity
              style={[styles.secondaryHalfBtn, { backgroundColor: palette.dialogBtnBg }]}
              activeOpacity={0.8}
              onPress={onCancel}
            >
              <Text style={[styles.secondaryHalfText, { color: palette.dialogBtnText }]}>
                {t('common.cancel')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryHalfBtn, { backgroundColor: palette.accentGreen }]}
              activeOpacity={0.85}
              onPress={onConfirm}
            >
              <Text style={styles.primaryFullBtnText}>{t('coupon.acceptAndBet')}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  centerBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 12,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 14,
    letterSpacing: -0.2,
  },
  sheetHeaderSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetTitleLeft: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sheetSubtitleLeft: {
    fontSize: 12.5,
    marginTop: 2,
  },
  oddsChipBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  oddsChipText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  policyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  policyCardTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  policyCardSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 336,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
  },
  alertBadgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  dialogBody: {
    fontSize: 13.5,
    lineHeight: 19.5,
    textAlign: 'center',
    marginBottom: 16,
  },
  advanceSummaryBox: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  advanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  advanceLabel: {
    fontSize: 13.5,
  },
  advanceValue: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  primaryFullBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greenFullBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryFullBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
  },
  comboMatchRow: {
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  comboDateLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  comboDateText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
    marginLeft: 6,
  },
  comboTeamsLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  comboTeamPair: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  comboTeamName: {
    fontSize: 13.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  comboVs: {
    fontSize: 11.5,
    fontWeight: '700',
    marginHorizontal: 8,
  },
  comboMarketFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  comboMarketText: {
    fontSize: 12.5,
    flex: 1,
    marginRight: 8,
  },
  comboOddText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  emptySearchBox: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptySearchText: {
    fontSize: 14,
  },
  searchFixtureCard: {
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  oddsPicksRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  oddPickBtn: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  oddPickLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  oddPickValue: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  depositBalanceHint: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    marginBottom: 14,
  },
  depositQuickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  depositQuickPill: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  depositQuickText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  depositInputBox: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1.3,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  depositInput: {
    flex: 1,
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 16.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  depositCurrency: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 6,
  },
  errorLine: {
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  depositFooterRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  secondaryHalfBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryHalfText: {
    fontSize: 15,
    fontWeight: '600',
  },
  primaryHalfBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
