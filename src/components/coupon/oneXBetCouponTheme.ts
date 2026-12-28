import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AppTheme } from '../../theme/themes';

export const ONEXBET_MIN_STAKE = 90;
export const ONEXBET_MAX_STAKE = 1740000;
export const ONEXBET_QUICK_STAKES = [90, 1000, 2500] as const;

/**
 * Police dialog iOS/1xBet priorisant SF Pro (-apple-system) sur iOS & Safari/Web
 * pour reproduire exactement la typographie de la capture "Enregistrer".
 */
export const ONEXBET_DIALOG_FONT_FAMILY = Platform.select({
  ios: 'System',
  android: 'Roboto',
  default: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', 'Roboto', sans-serif",
});

/**
 * Police unifiée 1xBet fidèle aux vidéos de référence (Roboto / SF Pro + chiffres tabulaires).
 */
export const ONEXBET_FONT_FAMILY = Platform.select({
  ios: 'System',
  android: 'Roboto',
  default: "'Roboto', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', sans-serif",
});

/**
 * Styles typographiques exacts pour tous les nombres de l'interface Coupon 1xBet,
 * calibrés sur les vidéos et captures de référence (taille, police, graisse, tabular-nums).
 */
export const ONEXBET_NUM_STYLES = {
  /** Solde sur l'écran vide : "Votre solde : 2 084 150 ₣" (Regular 400, 12.5px) */
  emptyBalance: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12.5,
    fontWeight: '400' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.1,
  },
  /** Date & heure sur carte match : "16.01.2027 (17:15)" (Regular 400, 12.5px) */
  matchDate: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12.5,
    fontWeight: '400' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.1,
  },
  /** Cote sur carte match : "16", "3.37", "2.103", "72" (Bold 700, 14.5px) */
  matchOdd: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.2,
  },
  /** Compteur d'événements dans le tiroir : "4" (Bold 700, 14.5px) */
  sheetEventCount: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.15,
  },
  /** Cote totale dans le tiroir : "3240", "223.385" (Bold 700, 14.5px) */
  sheetTotalOdds: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.2,
  },
  /** Solde dans le tiroir déplié : "2 084 150 ₣" (Bold 700, 14.5px) */
  sheetBalance: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.15,
  },
  /** Montant de la mise dans le stepper : "500 ₣" (Medium 500, 16.5px — fidèle vidéo 00:03/00:10) */
  stakeInput: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 16.5,
    fontWeight: '500' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.1,
  },
  /** Bornes min/max sous la mise : "90 ₣ - 1 740 000 ₣" (Regular 400, 11.5px) */
  stakeLimits: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 11.5,
    fontWeight: '400' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: 0,
  },
  /** Gains potentiels dans le tiroir : "111 692.85 ₣" (Bold 700, 14px) */
  sheetPotentialPayout: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.15,
  },
  /** Montants sur les 3 boutons bleus rapides : "90 ₣", "1 000 ₣", "2 500 ₣" (Medium 500, 14.5px) */
  quickBetAmount: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 14.5,
    fontWeight: '500' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: 0,
  },
  /** Numéro de coupon sur succès : "N° 92516831517" (Regular 400, 11.5px) */
  successTicketNumber: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 11.5,
    fontWeight: '400' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: 0,
  },
  /** Valeurs chiffrées du récapitulatif succès : "223.385", "500 ₣", "111 692.85 ₣" (Bold 700, 15.5px) */
  successMetricValue: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 15.5,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
    letterSpacing: -0.2,
  },
} as const;

/**
 * Détecte strictement si le thème actif appartient à la marque 1xBet
 * ('1xbet', '1xbet-dark', '1xbet-black').
 * Permet d'isoler intégralement le design Coupon 1xBet sans impacter Melbet,
 * WinWin, BetWinner, PariPesa ou MegaPari.
 */
export function isOneXBetTheme(
  theme?: Partial<AppTheme> | null,
  brandFallback?: string | null
): boolean {
  const rawName = String(theme?.name || theme?.key || '').trim().toLowerCase();
  if (rawName) {
    return rawName.startsWith('1xbet');
  }
  return String(brandFallback || '').trim().toLowerCase().startsWith('1xbet');
}

export interface OneXBetCouponPalette {
  isDark: boolean;
  isBlack: boolean;
  screenBg: string;
  headerBg: string;
  headerTitle: string;
  headerIcon: string;
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  recessedBg: string;
  sheetHeaderBg: string;
  sheetBodyBg: string;
  sheetHandle: string;
  dialogBg: string;
  dialogBtnBg: string;
  dialogBtnText: string;
  actionSheetIcon: string;
  disabledBtnBg: string;
  disabledBtnText: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primaryBlue: string;
  primaryBlueDark: string;
  softBlueBg: string;
  softBlueText: string;
  accentGreen: string;
  accentGreenPressed: string;
  accentRed: string;
  iconCircleBg: string;
  iconBlue: string;
  settingsBtnBg: string;
  divider: string;
  backdrop: string;
  toastBg: string;
  toastText: string;
}

/**
 * Palette pixel-perfect 1xBet Coupon (Clair de référence + déclinaisons Sombre & Noir).
 */
export function getOneXBetCouponPalette(
  theme?: Partial<AppTheme> | null
): OneXBetCouponPalette {
  const name = String(theme?.name || theme?.key || '1xbet').toLowerCase();
  const isDark = Boolean(theme?.isDark) || name.includes('dark') || name.includes('black');
  const isBlack = name.includes('black');

  if (isBlack) {
    return {
      isDark: true,
      isBlack: true,
      screenBg: '#000000',
      headerBg: '#05080D',
      headerTitle: '#B9CBE0',
      headerIcon: '#7E96B0',
      cardBg: '#0C1219',
      cardBorder: '#1A2431',
      cardShadow: '#000000',
      recessedBg: '#141D28',
      sheetHeaderBg: '#0D141D',
      sheetBodyBg: '#080C12',
      sheetHandle: '#334457',
      dialogBg: '#101822',
      dialogBtnBg: '#1A2B3F',
      dialogBtnText: '#6EA8E5',
      actionSheetIcon: '#8CA3BC',
      disabledBtnBg: '#182230',
      disabledBtnText: '#5B7087',
      textPrimary: '#F8FAFC',
      textSecondary: '#90A3B8',
      textMuted: '#6A7E94',
      primaryBlue: '#4C8BD0',
      primaryBlueDark: '#3A74B5',
      softBlueBg: '#16273B',
      softBlueText: '#6EA8E5',
      accentGreen: '#49B85C',
      accentGreenPressed: '#3DA24E',
      accentRed: '#EF4444',
      iconCircleBg: '#152130',
      iconBlue: '#5695D8',
      settingsBtnBg: '#172333',
      divider: 'rgba(255, 255, 255, 0.08)',
      backdrop: 'rgba(0, 0, 0, 0.72)',
      toastBg: '#172333',
      toastText: '#FFFFFF',
    };
  }

  if (isDark) {
    // 1xBet Sombre — Calibré pixel par pixel sur theme_sombre.mp4
    return {
      isDark: true,
      isBlack: false,
      screenBg: '#16212E',
      headerBg: '#1E2C3E',
      headerTitle: '#8CA4BD',
      headerIcon: '#7C95AE',
      cardBg: '#223244',
      cardBorder: '#2A3C50',
      cardShadow: '#000000',
      recessedBg: '#192534',
      sheetHeaderBg: '#1C2939',
      sheetBodyBg: '#213042',
      sheetHandle: '#3C5066',
      dialogBg: '#243447',
      dialogBtnBg: '#2D425A',
      dialogBtnText: '#5CA0E6',
      actionSheetIcon: '#7C95AE',
      disabledBtnBg: '#2B3B4E',
      disabledBtnText: '#5B7087',
      textPrimary: '#FFFFFF',
      textSecondary: '#7C95AE',
      textMuted: '#6D839B',
      primaryBlue: '#4E8ED1',
      primaryBlueDark: '#3E7BB9',
      softBlueBg: '#283B50',
      softBlueText: '#7F9CBA',
      accentGreen: '#48B85C',
      accentGreenPressed: '#3DA24E',
      accentRed: '#E5484D',
      iconCircleBg: '#192534',
      iconBlue: '#4E8ED1',
      settingsBtnBg: '#25364A',
      divider: 'rgba(255, 255, 255, 0.07)',
      backdrop: 'rgba(4, 10, 18, 0.56)',
      toastBg: '#131D2B',
      toastText: '#FFFFFF',
    };
  }

  // 1xBet Clair — Calibré pixel par pixel sur les captures et la vidéo de référence
  return {
    isDark: false,
    isBlack: false,
    screenBg: '#E9EEF4',
    headerBg: '#FFFFFF',
    headerTitle: '#4E7293',
    headerIcon: '#4E7293',
    cardBg: '#FFFFFF',
    cardBorder: '#E3EAF2',
    cardShadow: '#0B2D4E',
    recessedBg: '#EFF2F7',
    sheetHeaderBg: '#F4F7FB',
    sheetBodyBg: '#FFFFFF',
    sheetHandle: '#CFD8E3',
    dialogBg: '#FFFFFF',
    dialogBtnBg: '#D1E6F9',
    dialogBtnText: '#507B9D',
    actionSheetIcon: '#4D7496',
    disabledBtnBg: '#DCE2EA',
    disabledBtnText: '#A4B0BD',
    textPrimary: '#0B2C4D',
    textSecondary: '#6A8198',
    textMuted: '#7D92A7',
    primaryBlue: '#4A83C5',
    primaryBlueDark: '#3A70B2',
    softBlueBg: '#E1EEF9',
    softBlueText: '#4A83C5',
    accentGreen: '#49B65B',
    accentGreenPressed: '#3CA24D',
    accentRed: '#E53935',
    iconCircleBg: '#EEF2F7',
    iconBlue: '#4880C2',
    settingsBtnBg: '#FFFFFF',
    divider: '#EEF2F7',
    backdrop: 'rgba(0, 0, 0, 0.40)',
    toastBg: '#0B2C4D',
    toastText: '#FFFFFF',
  };
}

/**
 * Formate un montant au format exact 1xBet : espaces pour les milliers, point pour les décimales.
 * Ex: 2084150 -> "2 084 150 ₣", 111692.85 -> "111 692.85 ₣"
 */
export function formatOneXBetAmount(
  value: number,
  options?: { includeCurrency?: boolean; currencySymbol?: string }
): string {
  const includeCurrency = options?.includeCurrency ?? true;
  const symbol = options?.currencySymbol ?? '₣';
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return includeCurrency ? `0 ${symbol}` : '0';
  }
  const rounded = Math.round(num * 100) / 100;
  const [intPart, decPart] = rounded.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  let formatted = formattedInt;
  if (decPart && decPart !== '00') {
    const trimmed = decPart.replace(/0+$/, '');
    formatted = `${formattedInt}.${trimmed}`;
  }
  return includeCurrency ? `${formatted} ${symbol}` : formatted;
}

/**
 * Helpers haptiques sécurisés (iOS & Android, no-op silencieux sur Web).
 */
export function triggerLightHaptic(): void {
  if (Platform.OS === 'web') return;
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {
    // noop
  }
}

export function triggerMediumHaptic(): void {
  if (Platform.OS === 'web') return;
  try {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  } catch {
    // noop
  }
}

export function triggerSuccessHaptic(): void {
  if (Platform.OS === 'web') return;
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } catch {
    // noop
  }
}

export function triggerWarningHaptic(): void {
  if (Platform.OS === 'web') return;
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  } catch {
    // noop
  }
}
