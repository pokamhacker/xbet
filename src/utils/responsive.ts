import React, { createContext, useContext, useMemo } from 'react';
import { Dimensions, PixelRatio, useWindowDimensions, ViewStyle } from 'react-native';
import { useSafeAreaInsets, EdgeInsets } from 'react-native-safe-area-context';

/**
 * Résolution de référence mobile standard (ex: iPhone 11 / X / 12 mini / Galaxy S)
 */
export const BASE_WIDTH = 375;
export const BASE_HEIGHT = 812;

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

/**
 * Calcul dynamique des dimensions actuelles de la fenêtre
 */
export const getWindowDimensions = () => Dimensions.get('window');

/**
 * Mise à l'échelle horizontale (Largeur, paddings/margins horizontaux)
 */
export const scale = (size: number): number => {
  const { width, height } = getWindowDimensions();
  const effectiveW = width >= 1024 && width > height ? Math.min(480, width) : width;
  const shortDimension = effectiveW < 540 ? effectiveW : Math.min(effectiveW, height);
  return (Math.min(shortDimension, 480) / BASE_WIDTH) * size;
};

/**
 * Mise à l'échelle verticale (Hauteurs, espacements verticaux)
 */
export const verticalScale = (size: number): number => {
  const { width, height } = getWindowDimensions();
  const longDimension = Math.min(Math.max(width, height), 920);
  return (longDimension / BASE_HEIGHT) * size;
};

/**
 * Mise à l'échelle modérée (Idéale pour les polices, paddings, boutons et icônes)
 * factor = 0.5 par défaut : amortit le grossissement sur grand écran
 */
export const moderateScale = (size: number, factor = 0.5): number => {
  return size + (scale(size) - size) * factor;
};

/**
 * Mise à l'échelle modérée verticale
 */
export const moderateVerticalScale = (size: number, factor = 0.5): number => {
  return size + (verticalScale(size) - size) * factor;
};

/**
 * Normalisation de la taille de police avec bornes de sécurité (min/max)
 * pour éviter les textes microscopiques sur petits mobiles ou démesurés sur tablettes/desktop.
 */
export const responsiveFont = (fontSize: number, factor = 0.4): number => {
  const scaled = moderateScale(fontSize, factor);
  const minSize = fontSize * 0.82;
  const maxSize = fontSize * 1.18;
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
 * HOOK REACT RESPONSIVE UNIFIÉ (`useResponsive`)
 * Se recalcule automatiquement lors des changements d'orientation, resize de fenêtre et safe areas,
 * en tenant compte de la largeur RÉELLE du viewport applicatif (y compris cadre desktop 480px).
 */
export interface ResponsiveContext {
  width: number;
  height: number;
  windowWidth: number;
  windowHeight: number;
  isDesktopFramed: boolean;
  isPortrait: boolean;
  isLandscape: boolean;
  isSmallDevice: boolean; // < 360px (iPhone SE 1st gen, petits Android)
  isStandardPhone: boolean; // 360px - 429px (iPhone 11, 12, 13, 14, Galaxy)
  isLargePhone: boolean; // 430px - 599px (iPhone Pro Max, Galaxy Ultra)
  isTablet: boolean; // >= 600px / 768px (iPad, Galaxy Tab, hors cadre desktop 480px)
  isDesktop: boolean; // windowWidth >= 1024px
  horizontalPadding: number;
  scale: (size: number) => number;
  verticalScale: (size: number) => number;
  moderateScale: (size: number, factor?: number) => number;
  font: (size: number, factor?: number) => number;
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
  const effectiveWidth = viewportOverride?.width ?? (isDesktopFramed ? Math.min(480, windowWidth - 32) : windowWidth);
  const rawEffectiveHeight = viewportOverride?.height ?? windowHeight;

  // Sur mobile portrait (< 600px), stabiliser la hauteur pour éviter les re-renders en cascade à l'ouverture du clavier virtuel
  const isLandscape = effectiveWidth > rawEffectiveHeight && effectiveWidth >= 500;
  const stableHeight = effectiveWidth < 600 && !isLandscape ? BASE_HEIGHT : rawEffectiveHeight;

  return useMemo(() => {
    const isPortrait = !isLandscape;
    const minDim = isLandscape ? Math.min(effectiveWidth, stableHeight) : effectiveWidth;
    const maxDim = Math.max(effectiveWidth, stableHeight);

    const isSmallDevice = effectiveWidth < 360;
    const isStandardPhone = effectiveWidth >= 360 && effectiveWidth < 430;
    const isLargePhone = effectiveWidth >= 430 && effectiveWidth < 600;
    const isTablet = !isDesktopFramed && (minDim >= 600 || effectiveWidth >= 700);
    const isDesktop = windowWidth >= 1024;

    // Borner la largeur utilisée pour l'échelle proportionnelle entre 320px et 460px
    // afin que les icônes et polices restent toujours équilibrés (jamais géants sur tablette/desktop)
    const scaleReferenceWidth = Math.max(320, Math.min(effectiveWidth, 460));

    const dynamicScale = (size: number) => {
      return (scaleReferenceWidth / BASE_WIDTH) * size;
    };

    const dynamicVerticalScale = (size: number) => {
      const base = Math.min(Math.max(maxDim, 640), 920);
      return (base / BASE_HEIGHT) * size;
    };

    const dynamicModerateScale = (size: number, factor = 0.5) => {
      const s = dynamicScale(size);
      const result = size + (s - size) * factor;
      return Math.min(Math.max(result, size * 0.85), size * 1.18);
    };

    const dynamicFont = (size: number, factor = 0.35) => {
      const scaled = dynamicModerateScale(size, factor);
      const min = size * 0.85;
      const max = isTablet ? size * 1.16 : size * 1.12;
      const clamped = Math.min(Math.max(scaled, min), max);
      return Math.round(PixelRatio.roundToNearestPixel(clamped));
    };

    const horizontalPadding = isSmallDevice ? 8 : isTablet ? 16 : 12;

    // Pour tablettes et écrans larges : centrer le contenu pour un confort de lecture optimal
    const contentContainerStyle: ViewStyle = {
      maxWidth: isDesktopFramed ? '100%' : isDesktop ? 760 : isTablet ? 640 : '100%',
      width: '100%',
      alignSelf: 'center',
    };

    // Contrainte responsive pour toutes les feuilles modales (bottom sheets) même dans un Modal plein écran Web
    const modalSheetStyle: ViewStyle = {
      width: '100%',
      maxWidth: isDesktopFramed ? 480 : isTablet || isDesktop ? 560 : '100%',
      alignSelf: 'center',
    };

    // Contrainte responsive pour toutes les boîtes de dialogue centrées
    const modalDialogStyle: ViewStyle = {
      width: isSmallDevice ? '94%' : '90%',
      maxWidth: isDesktopFramed ? 420 : 460,
      alignSelf: 'center',
    };

    return {
      width: effectiveWidth,
      height: stableHeight,
      windowWidth,
      windowHeight,
      isDesktopFramed,
      isPortrait,
      isLandscape,
      isSmallDevice,
      isStandardPhone,
      isLargePhone,
      isTablet,
      isDesktop,
      horizontalPadding,
      scale: dynamicScale,
      verticalScale: dynamicVerticalScale,
      moderateScale: dynamicModerateScale,
      font: dynamicFont,
      insets,
      contentContainerStyle,
      modalSheetStyle,
      modalDialogStyle,
    };
  }, [
    effectiveWidth,
    stableHeight,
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
  isWebOrTablet,
  SCREEN,
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  useResponsive,
  ResponsiveViewportProvider,
};
