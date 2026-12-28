import React, { createContext, useContext, useMemo, useRef } from 'react';
import { Dimensions, PixelRatio, useWindowDimensions, ViewStyle } from 'react-native';
import { useSafeAreaInsets, EdgeInsets } from 'react-native-safe-area-context';
import { getTopSafeInset, getBottomSafeInset } from './systemTopBar';

/**
 * Résolution de référence mobile standard (iPhone 12/13/14 = 390x844, base compacte 375x812)
 */
export const BASE_WIDTH = 375;
export const BASE_HEIGHT = 812;

export type IPhoneScreenTier = 'narrow' | 'compact' | 'standard' | 'proMax' | 'tablet';

export interface ResponsiveViewportOverride {
  width: number;
  height: number;
  isDesktopFramed: boolean;
}

const ResponsiveViewportContext = createContext<ResponsiveViewportOverride | null>(null);

export const ResponsiveViewportProvider: React.FC<{
  value: ResponsiveViewportOverride;
  children: React.ReactNode;
}> = ({ value, children }) =>
  React.createElement(ResponsiveViewportContext.Provider, { value }, children);

export const getWindowDimensions = () => Dimensions.get('window');

export const scale = (size: number): number => {
  const { width, height } = getWindowDimensions();
  const effectiveW = width >= 1024 && width > height ? Math.min(480, width) : width;
  const shortDimension = effectiveW < 540 ? effectiveW : Math.min(effectiveW, height);
  return (Math.min(shortDimension, 480) / BASE_WIDTH) * size;
};

export const verticalScale = (size: number): number => {
  const { width, height } = getWindowDimensions();
  const longDimension = Math.min(Math.max(width, height), 956);
  return (longDimension / BASE_HEIGHT) * size;
};

export const moderateScale = (size: number, factor = 0.5): number => {
  return size + (scale(size) - size) * factor;
};

export const moderateVerticalScale = (size: number, factor = 0.5): number => {
  return size + (verticalScale(size) - size) * factor;
};

export const responsiveFont = (fontSize: number, factor = 0.4): number => {
  const scaled = moderateScale(fontSize, factor);
  const minSize = fontSize * 0.84;
  const maxSize = fontSize * 1.16;
  const clamped = Math.min(Math.max(scaled, minSize), maxSize);
  return Math.round(PixelRatio.roundToNearestPixel(clamped));
};

export const normalize = (size: number): number => responsiveFont(size);
export const normalizeFont = (size: number): number => responsiveFont(size);

export const getIsTablet = (): boolean => {
  const { width, height } = getWindowDimensions();
  const minDim = Math.min(width, height);
  return minDim >= 600 || width >= 768;
};

export const getIsLandscape = (): boolean => {
  const { width, height } = getWindowDimensions();
  return width > height;
};

export const isWebOrTablet = getIsTablet();
export const SCREEN_WIDTH = getWindowDimensions().width;
export const SCREEN_HEIGHT = getWindowDimensions().height;

export const SCREEN = {
  get width() {
    return getWindowDimensions().width;
  },
  get height() {
    return getWindowDimensions().height;
  },
  get isSmallDevice() {
    return Math.min(getWindowDimensions().width, getWindowDimensions().height) < 360;
  },
  get isTablet() {
    return getIsTablet();
  },
  get isLandscape() {
    return getIsLandscape();
  },
};

/**
 * Classification précise de la taille d'écran iPhone (SE 320 -> 16 Pro Max 440 -> iPad)
 */
export function classifyIPhoneTier(width: number, isTablet: boolean): IPhoneScreenTier {
  if (isTablet) return 'tablet';
  if (width < 360) return 'narrow'; // iPhone SE 1st gen (320)
  if (width <= 375) return 'compact'; // iPhone SE 2/3, 8, mini, X, XS, 11 Pro (375)
  if (width < 428) return 'standard'; // iPhone 12/13/14 (390), 14 Pro/15/16 (393), 16 Pro (402), XR/11 (414)
  return 'proMax'; // iPhone 12/13 Pro Max / 14 Plus (428), 14/15 Pro Max / 16 Plus (430), 16 Pro Max (440)
}

/**
 * HOOK REACT RESPONSIVE UNIFIÉ (`useResponsive`)
 * Calibré pour tous les écrans iPhone (SE 320x568 / 375x667, mini 375x812,
 * 12–16 390–402x844–874, Plus/Pro Max 414–440x896–956), Android, iPad et Desktop.
 */
export interface ResponsiveContext {
  width: number;
  height: number;
  realHeight: number;
  windowWidth: number;
  windowHeight: number;
  isDesktopFramed: boolean;
  isPortrait: boolean;
  isLandscape: boolean;
  iphoneTier: IPhoneScreenTier;
  isSmallDevice: boolean; // width < 360 (iPhone SE 1st gen 320px)
  isNarrowPhone: boolean; // alias explicite width < 360
  isCompactPhone: boolean; // width <= 375 (iPhone SE 1/2/3, 8, mini, X/11 Pro)
  isShortPhone: boolean; // height <= 700 (iPhone SE 1/2/3, 8 : 568–667px)
  isStandardPhone: boolean; // 376px - 427px (iPhone 12–16, 16 Pro, XR/11)
  isLargePhone: boolean; // >= 428px & < 600px (Plus / Pro Max : 428–440px)
  isProMaxPhone: boolean; // alias explicite Plus / Pro Max
  hasDynamicIsland: boolean; // insets.top >= 50 (iPhone 14 Pro / 15 / 16)
  hasHomeIndicator: boolean; // insets.bottom >= 20 (tous iPhone Face ID)
  isTablet: boolean;
  isDesktop: boolean;
  horizontalPadding: number;
  topSafeInset: number;
  bottomSafeInset: number;
  bottomTabBarHeight: number;
  horizontalSafeInset: number;
  scale: (size: number) => number;
  verticalScale: (size: number) => number;
  moderateScale: (size: number, factor?: number) => number;
  font: (size: number, factor?: number) => number;
  /** Sélection ergonomique selon la catégorie d'iPhone (compact / standard / Pro Max) */
  rv: <T>(compact: T, standard: T, large?: T) => T;
  insets: EdgeInsets;
  contentContainerStyle: ViewStyle;
  modalSheetStyle: ViewStyle;
  modalDialogStyle: ViewStyle;
}

export const useResponsive = (): ResponsiveContext => {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const viewportOverride = useContext(ResponsiveViewportContext);

  let insets: EdgeInsets;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    insets = useSafeAreaInsets();
  } catch {
    insets = { top: 0, bottom: 0, left: 0, right: 0 };
  }

  const isDesktopFramed =
    viewportOverride?.isDesktopFramed ?? (windowWidth >= 1024 && windowWidth > windowHeight);
  const effectiveWidth =
    viewportOverride?.width ?? (isDesktopFramed ? Math.min(480, windowWidth - 32) : windowWidth);
  const rawEffectiveHeight = viewportOverride?.height ?? windowHeight;

  const isLandscape = effectiveWidth > rawEffectiveHeight && effectiveWidth >= 500;

  // Conserve la vraie hauteur de l'iPhone (ex: 568, 667, 812, 844, 852, 874, 926, 932, 956)
  // tout en évitant qu'une ouverture temporaire du clavier virtuel ne fasse sauter les calculs de mise en page.
  const portraitMaxHeightRef = useRef<number>(rawEffectiveHeight);
  const lastOrientationWidthRef = useRef<number>(effectiveWidth);
  if (Math.abs(effectiveWidth - lastOrientationWidthRef.current) > 20) {
    // Changement d'orientation ou redimensionnement de fenêtre réel -> réinitialiser la hauteur de référence
    lastOrientationWidthRef.current = effectiveWidth;
    portraitMaxHeightRef.current = rawEffectiveHeight;
  } else if (!isLandscape && rawEffectiveHeight > portraitMaxHeightRef.current) {
    portraitMaxHeightRef.current = rawEffectiveHeight;
  } else if (!isLandscape && rawEffectiveHeight < portraitMaxHeightRef.current * 0.55) {
    // Très forte réduction (redimensionnement fenêtre desktop)
    portraitMaxHeightRef.current = rawEffectiveHeight;
  }

  const stableHeight =
    effectiveWidth < 600 && !isLandscape
      ? Math.max(500, Math.min(portraitMaxHeightRef.current || rawEffectiveHeight, 1100))
      : rawEffectiveHeight;

  return useMemo(() => {
    const isPortrait = !isLandscape;
    const minDim = isLandscape ? Math.min(effectiveWidth, stableHeight) : effectiveWidth;
    const maxDim = Math.max(effectiveWidth, stableHeight);

    const isSmallDevice = effectiveWidth < 360;
    const isNarrowPhone = effectiveWidth < 360;
    const isCompactPhone = effectiveWidth <= 375;
    const isShortPhone = isPortrait && stableHeight <= 700;
    const isStandardPhone = effectiveWidth > 375 && effectiveWidth < 428;
    const isLargePhone = effectiveWidth >= 428 && effectiveWidth < 600;
    const isProMaxPhone = isLargePhone;
    const isTablet = !isDesktopFramed && (minDim >= 600 || effectiveWidth >= 700);
    const isDesktop = windowWidth >= 1024;
    const iphoneTier = classifyIPhoneTier(effectiveWidth, isTablet);

    const topSafeInset = getTopSafeInset(insets.top);
    const bottomSafeInset = getBottomSafeInset(insets.bottom);
    const bottomTabBarHeight = 56 + bottomSafeInset;
    const horizontalSafeInset = Math.max(insets.left || 0, insets.right || 0);
    const hasDynamicIsland = insets.top >= 50;
    const hasHomeIndicator = insets.bottom >= 20;

    // Échelle proportionnelle douce entre 320px (iPhone SE1) et 440px (iPhone 16 Pro Max)
    const scaleReferenceWidth = Math.max(320, Math.min(effectiveWidth, 450));

    const dynamicScale = (size: number) => {
      return (scaleReferenceWidth / BASE_WIDTH) * size;
    };

    const dynamicVerticalScale = (size: number) => {
      const base = Math.min(Math.max(maxDim, 568), 956);
      return (base / BASE_HEIGHT) * size;
    };

    const dynamicModerateScale = (size: number, factor = 0.45) => {
      const s = dynamicScale(size);
      const result = size + (s - size) * factor;
      return Math.min(Math.max(result, size * 0.86), size * 1.14);
    };

    const dynamicFont = (size: number, factor = 0.32) => {
      const scaled = dynamicModerateScale(size, factor);
      const min = size * 0.86;
      const max = isTablet ? size * 1.14 : isProMaxPhone ? size * 1.07 : size * 1.08;
      const clamped = Math.min(Math.max(scaled, min), max);
      return Math.round(PixelRatio.roundToNearestPixel(clamped));
    };

    const rv = <T,>(compact: T, standard: T, large?: T): T => {
      if (isNarrowPhone || isCompactPhone) return compact;
      if ((isProMaxPhone || isTablet) && large !== undefined) return large;
      return standard;
    };

    const horizontalPadding = isNarrowPhone
      ? 8
      : isCompactPhone
        ? 10
        : isProMaxPhone
          ? 14
          : isTablet
            ? 16
            : 12;

    const contentContainerStyle: ViewStyle = {
      maxWidth: isDesktopFramed ? '100%' : isDesktop ? 760 : isTablet ? 640 : '100%',
      width: '100%',
      alignSelf: 'center',
    };

    const modalSheetStyle: ViewStyle = {
      width: '100%',
      maxWidth: isDesktopFramed ? 480 : isTablet || isDesktop ? 560 : '100%',
      alignSelf: 'center',
    };

    const modalDialogStyle: ViewStyle = {
      width: isNarrowPhone ? '92%' : isCompactPhone ? '88%' : '84%',
      maxWidth: isDesktopFramed ? 420 : isProMaxPhone ? 390 : 360,
      alignSelf: 'center',
    };

    return {
      width: effectiveWidth,
      height: stableHeight,
      realHeight: rawEffectiveHeight,
      windowWidth,
      windowHeight,
      isDesktopFramed,
      isPortrait,
      isLandscape,
      iphoneTier,
      isSmallDevice,
      isNarrowPhone,
      isCompactPhone,
      isShortPhone,
      isStandardPhone,
      isLargePhone,
      isProMaxPhone,
      hasDynamicIsland,
      hasHomeIndicator,
      isTablet,
      isDesktop,
      horizontalPadding,
      topSafeInset,
      bottomSafeInset,
      bottomTabBarHeight,
      horizontalSafeInset,
      scale: dynamicScale,
      verticalScale: dynamicVerticalScale,
      moderateScale: dynamicModerateScale,
      font: dynamicFont,
      rv,
      insets,
      contentContainerStyle,
      modalSheetStyle,
      modalDialogStyle,
    };
  }, [
    effectiveWidth,
    stableHeight,
    rawEffectiveHeight,
    windowWidth,
    windowHeight,
    isDesktopFramed,
    isLandscape,
    insets.top,
    insets.bottom,
    insets.left,
    insets.right,
  ]);
};

export default {
  scale,
  verticalScale,
  moderateScale,
  moderateVerticalScale,
  responsiveFont,
  normalize,
  normalizeFont,
  classifyIPhoneTier,
  isWebOrTablet,
  SCREEN,
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  useResponsive,
  ResponsiveViewportProvider,
};
