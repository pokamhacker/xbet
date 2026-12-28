import { useContext, useEffect, useId, useLayoutEffect, useState } from 'react';
import { Platform, StatusBar } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { create } from 'zustand';

export type SystemBarStyle = 'light-content' | 'dark-content';

export const TOP_BAR_BG_STORAGE_KEY = 'app_top_bar_bg_v1';
export const TOP_BAR_DARK_STORAGE_KEY = 'app_top_bar_dark_v1';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface TopBarEntry {
  id: string;
  color: string;
  barStyle?: SystemBarStyle;
}

interface SystemUiState {
  entries: TopBarEntry[];
  setTopBar: (id: string, color: string, barStyle?: SystemBarStyle) => void;
  clearTopBar: (id: string) => void;
}

export const useSystemUiStore = create<SystemUiState>((set) => ({
  entries: [],
  setTopBar: (id: string, color: string, barStyle?: SystemBarStyle) =>
    set((state) => {
      const existingIndex = state.entries.findIndex((item) => item.id === id);
      if (existingIndex >= 0) {
        const existing = state.entries[existingIndex];
        if (existing.color === color && existing.barStyle === barStyle) {
          return state;
        }
        const nextEntries = [...state.entries];
        nextEntries[existingIndex] = { id, color, barStyle };
        return { entries: nextEntries };
      }
      return { entries: [...state.entries, { id, color, barStyle }] };
    }),
  clearTopBar: (id: string) =>
    set((state) => {
      if (!state.entries.some((item) => item.id === id)) {
        return state;
      }
      return { entries: state.entries.filter((item) => item.id !== id) };
    }),
}));

let lastAppliedWebColor: string | null = null;
let lastAppliedWebDark: boolean | null = null;

/**
 * Enregistre la couleur d'en-tête du thème pour le script pré-peinture HTML (PWA / Safari iOS).
 */
export function persistThemeTopBarColor(
  headerColor: string,
  isDarkHeader: boolean
): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(TOP_BAR_BG_STORAGE_KEY, headerColor);
    window.localStorage?.setItem(TOP_BAR_DARK_STORAGE_KEY, isDarkHeader ? '1' : '0');
  } catch {
    // Ignore storage errors in private browsing mode
  }
}

/**
 * Met à jour immédiatement la couche système iOS/Android/Safari/PWA :
 * - Remplace `<meta name="theme-color">` dans `<head>` pour forcer WebKit (iOS Safari) à repeindre
 *   la zone autour de la Dynamic Island et de la barre d'état.
 * - Applique la couleur sur `html`, `body` et `#root` + `colorScheme`.
 * - Met à jour `StatusBar` natif de React Native de façon impérative.
 */
export function syncWebTopSafeArea(
  activeHeaderColor?: string | null,
  isDarkHeader: boolean = false
): void {
  if (!activeHeaderColor || typeof activeHeaderColor !== 'string') return;
  const normalizedColor = activeHeaderColor.trim();
  if (!normalizedColor) return;

  const barStyle: SystemBarStyle = isDarkHeader ? 'light-content' : 'dark-content';

  if (Platform.OS !== 'web') {
    try {
      const statusBarApi = StatusBar as any;
      statusBarApi.setBarStyle?.(barStyle, true);
      if (Platform.OS === 'android') {
        statusBarApi.setTranslucent?.(true);
        statusBarApi.setBackgroundColor?.('transparent', true);
      }
    } catch {
      // Ignore native StatusBar imperative guard errors
    }
    return;
  }

  if (typeof document === 'undefined') return;

  if (
    lastAppliedWebColor === normalizedColor &&
    lastAppliedWebDark === isDarkHeader
  ) {
    return;
  }
  lastAppliedWebColor = normalizedColor;
  lastAppliedWebDark = isDarkHeader;

  document.documentElement.style.backgroundColor = normalizedColor;
  document.documentElement.style.colorScheme = isDarkHeader ? 'dark' : 'light';
  document.documentElement.style.setProperty('--app-top-safe-bg', normalizedColor);

  if (document.body) {
    document.body.style.backgroundColor = normalizedColor;
    // Supprimer toute ancienne couche #ios-statusbar-top-guard (qui avait pointer-events: none)
    const staleGuard = document.getElementById('ios-statusbar-top-guard');
    if (staleGuard) {
      staleGuard.remove();
    }

    // Sur iOS Web (Safari / PWA), maintenir une ancre fixe hit-testable (pointer-events: auto, 16px max dans safe-area-top)
    // afin que WebKit LocalFrameView::fixedContainerEdges détecte un bord fixe opaque et supprime le scroll-pocket flouté.
    if (isIOSWeb()) {
      document.documentElement.setAttribute('data-ios-web', '1');
      let anchorEl = document.getElementById('ios-top-pocket-suppressor');
      if (!anchorEl) {
        anchorEl = document.createElement('div');
        anchorEl.id = 'ios-top-pocket-suppressor';
        anchorEl.setAttribute('aria-hidden', 'true');
        anchorEl.style.position = 'fixed';
        anchorEl.style.top = '0';
        anchorEl.style.left = '0';
        anchorEl.style.right = '0';
        anchorEl.style.width = '100%';
        anchorEl.style.height = 'min(env(safe-area-inset-top, 0px), 16px)';
        anchorEl.style.zIndex = '500';
        anchorEl.style.pointerEvents = 'auto';
        anchorEl.style.opacity = '1';
        const rootNode = document.getElementById('root');
        if (rootNode && rootNode.parentNode === document.body) {
          document.body.insertBefore(anchorEl, rootNode.nextSibling);
        } else {
          document.body.appendChild(anchorEl);
        }
      }
      anchorEl.style.backgroundColor = normalizedColor;
    }
  }
  const rootEl = document.getElementById('root');
  if (rootEl) {
    rootEl.style.backgroundColor = normalizedColor;
  }

  // Remplacement explicite de <meta name="theme-color"> pour déclencher
  // `insertedIntoAncestor` / `themeColorDidChange` dans WebKit iOS Safari 15–26.
  const head = document.head;
  if (head) {
    const existingMetas = head.querySelectorAll('meta[name="theme-color"]');
    let hasMatchingSingleMeta =
      existingMetas.length === 1 &&
      existingMetas[0].getAttribute('content') === normalizedColor;

    if (!hasMatchingSingleMeta) {
      existingMetas.forEach((node) => node.parentNode?.removeChild(node));
      const freshMeta = document.createElement('meta');
      freshMeta.setAttribute('name', 'theme-color');
      freshMeta.setAttribute('content', normalizedColor);
      head.appendChild(freshMeta);
    }

    let statusBarMeta = head.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (!statusBarMeta) {
      statusBarMeta = document.createElement('meta');
      statusBarMeta.setAttribute('name', 'apple-mobile-web-app-status-bar-style');
      head.appendChild(statusBarMeta);
    }
    if (statusBarMeta.getAttribute('content') !== 'black-translucent') {
      statusBarMeta.setAttribute('content', 'black-translucent');
    }
  }
}

export interface CssSafeInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * Détecte tout navigateur / PWA WebKit sur iPhone ou iPad (Safari + Standalone PWA).
 */
export function isIOSWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Détecte iOS 26+ / Safari 26+ (y compris en PWA Standalone où Apple gèle `OS 18_6`
 * et retire `Version/26` du User-Agent) par détection de fonctionnalités CSS 26.0.
 */
let cachedIsIOS26Web: boolean | null = null;
export function isIOS26OrLaterWeb(): boolean {
  if (cachedIsIOS26Web !== null) return cachedIsIOS26Web;
  if (!isIOSWeb()) {
    cachedIsIOS26Web = false;
    return false;
  }
  const cssApi = (window as any).CSS;
  if (cssApi && typeof cssApi.supports === 'function') {
    if (
      cssApi.supports('anchor-name', '--a') ||
      cssApi.supports('color', 'contrast-color(white)') ||
      cssApi.supports('animation-timeline', 'scroll()')
    ) {
      cachedIsIOS26Web = true;
      return true;
    }
  }
  const ua = navigator.userAgent || '';
  const vMatch = ua.match(/Version\/(\d+)/i);
  if (vMatch && parseInt(vMatch[1], 10) >= 26) {
    cachedIsIOS26Web = true;
    return true;
  }
  const osMatch = ua.match(/OS\s+(\d+)[_\.]/i);
  if (osMatch && parseInt(osMatch[1], 10) >= 26) {
    cachedIsIOS26Web = true;
    return true;
  }
  cachedIsIOS26Web = false;
  return false;
}

/**
 * Marge de dégagement supplémentaire sous `env(safe-area-inset-top)` sur iOS 26+ (Safari & PWA)
 * pour garantir que les titres et icônes de tous les headers se situent 100% en dessous
 * de la queue du flou progressif système Liquid Glass (~26-28pt sous safe-area-inset-top).
 * La zone au-dessus étant remplie par le `headerBg` uni, le flou devient totalement invisible.
 */
const IOS26_PROGRESSIVE_BLUR_CLEARANCE_PT = 22;
const MAX_WEB_HARDWARE_TOP_INSET_PT = 68;

export function getIOS26TopBlurClearance(rawInsetsTop?: number): number {
  if (Platform.OS !== 'web') return 0;
  if (typeof rawInsetsTop !== 'number' || rawInsetsTop <= 0) return 0;
  if (!isIOS26OrLaterWeb()) return 0;
  return IOS26_PROGRESSIVE_BLUR_CLEARANCE_PT;
}

/**
 * Détecte une PWA iOS installée sur l'écran d'accueil (`standalone`).
 */
export function isIOSStandalonePwa(): boolean {
  if (!isIOSWeb()) {
    return false;
  }
  const isStandalone =
    (window.navigator as any).standalone === true ||
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches === true;
  return Boolean(isStandalone);
}

/**
 * Mesure les valeurs CSS réelles `env(safe-area-inset-*)` sans l'écart
 * `(window.innerHeight - rect.bottom)` ajouté par NativeSafeAreaProvider.web.
 */
export function probeCssEnvSafeInsets(): CssSafeInsets {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !document.body) {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.left = '0';
  probe.style.top = '0';
  probe.style.width = '0';
  probe.style.height = '0';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
  probe.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
  probe.style.paddingRight = 'env(safe-area-inset-right, 0px)';
  document.body.appendChild(probe);
  try {
    const cs = window.getComputedStyle(probe);
    return {
      top: Math.max(0, parseInt(cs.paddingTop || '0', 10) || 0),
      bottom: Math.max(0, parseInt(cs.paddingBottom || '0', 10) || 0),
      left: Math.max(0, parseInt(cs.paddingLeft || '0', 10) || 0),
      right: Math.max(0, parseInt(cs.paddingRight || '0', 10) || 0),
    };
  } finally {
    probe.remove();
  }
}

/**
 * Corrige le bug WebKit iOS PWA (`apple-mobile-web-app-status-bar-style="black-translucent"`)
 * où `window.innerHeight` / `height: 100%` perdent la hauteur de la status bar en bas (~59pt),
 * créant une bande vide sous la barre de navigation inférieure.
 */
export function syncIOSStandaloneViewportHeight(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  const docEl = document.documentElement;
  if (!isIOSStandalonePwa() || !window.screen) {
    docEl.removeAttribute('data-ios-pwa-full');
    docEl.style.removeProperty('--app-full-height');
    return false;
  }

  const innerW = window.innerWidth || docEl.clientWidth || 0;
  const innerH = window.innerHeight || docEl.clientHeight || 0;
  const isLandscape = innerW > innerH;
  const screenW = isLandscape
    ? Math.max(window.screen.width, window.screen.height)
    : Math.min(window.screen.width, window.screen.height);
  const screenH = isLandscape
    ? Math.min(window.screen.width, window.screen.height)
    : Math.max(window.screen.width, window.screen.height);

  const isFullWidth = screenW > 0 && Math.abs(innerW - screenW) <= 2;
  const wasApplied = docEl.getAttribute('data-ios-pwa-full') === '1';
  const rootRectH = !wasApplied
    ? document.getElementById('root')?.getBoundingClientRect().height || screenH
    : screenH;
  const measuredH = Math.min(innerH || screenH, (!wasApplied ? docEl.clientHeight : screenH) || screenH, rootRectH);
  const deficit = screenH - measuredH;

  if (isFullWidth && screenH > 0 && deficit > 0 && deficit <= 96) {
    docEl.setAttribute('data-ios-pwa-full', '1');
    docEl.style.setProperty('--app-full-height', `${screenH}px`);
    return true;
  }

  if (wasApplied && isFullWidth && innerH > 0 && innerH < screenH && screenH - innerH <= 96) {
    docEl.style.setProperty('--app-full-height', `${screenH}px`);
    return true;
  }

  docEl.removeAttribute('data-ios-pwa-full');
  docEl.style.removeProperty('--app-full-height');
  return false;
}

/**
 * Calcule le padding top sécurisé pour que le header s'étende jusqu'à top: 0
 * tout en plaçant le contenu (titres, icônes, soldes) nettement sous la barre de statut,
 * la Dynamic Island et la zone de flou progressif Liquid Glass d'iOS 26+.
 */
export function getTopSafeInset(insetsTop?: number): number {
  if (typeof insetsTop === 'number' && insetsTop > 0) {
    const safeTop =
      Platform.OS === 'web'
        ? Math.min(Math.ceil(insetsTop), MAX_WEB_HARDWARE_TOP_INSET_PT)
        : Math.ceil(insetsTop);
    return safeTop + getIOS26TopBlurClearance(safeTop);
  }
  if (Platform.OS === 'android') {
    return Math.ceil(StatusBar.currentHeight || 0);
  }
  return 0;
}

/**
 * Calcule le padding bottom sécurisé unifié pour TOUS les modèles d'iPhone & Android :
 * - iPhone Face ID (X / 11 / 12 / 13 / 14 / 15 / 16 / Pro / Pro Max) : utilise insets.bottom réel (~34pt portrait, ~21pt paysage)
 * - iPhone à bouton Home (SE 1/2/3, iPhone 8) : insets.bottom === 0 -> 0pt (pas de bande vide inutile de 20pt)
 * - Android : conserve au moins 12pt pour la barre de gestes/navigation
 */
export function getBottomSafeInset(insetsBottom?: number): number {
  const raw = typeof insetsBottom === 'number' && insetsBottom > 0 ? Math.ceil(insetsBottom) : 0;
  if (Platform.OS === 'android') {
    return Math.max(raw, 12);
  }
  return raw;
}

/**
 * Calcule le padding top des bannières de match avec ImageBackground
 * (FifaLiveMatch, MatchMarkets, MatchStatistics).
 */
export function getHeaderMatchSafePad(insetsTop?: number): number {
  if (typeof insetsTop === 'number' && insetsTop > 0) {
    const safeTop =
      Platform.OS === 'web'
        ? Math.min(Math.ceil(insetsTop), MAX_WEB_HARDWARE_TOP_INSET_PT)
        : Math.ceil(insetsTop);
    return safeTop + getIOS26TopBlurClearance(safeTop);
  }
  if (Platform.OS === 'android') {
    return Math.ceil(StatusBar.currentHeight || 28);
  }
  return 16;
}

function areAllAncestorsFocused(nav: any): boolean {
  let cur = nav;
  while (cur) {
    if (typeof cur.isFocused === 'function' && !cur.isFocused()) {
      return false;
    }
    cur = typeof cur.getParent === 'function' ? cur.getParent() : null;
  }
  return true;
}

/**
 * Hook officiel de synchronisation temps réel de la zone système supérieure (Dynamic Island,
 * StatusBar iOS/Android, PWA, Safari theme-color) avec la couleur/image du header de l'écran actif.
 */
export function useSyncTopSafeAreaColor(
  activeHeaderColor?: string | null,
  isDarkHeader: boolean = false,
  enabled: boolean = true
): void {
  const ownerId = useId();
  const navigation = useContext(NavigationContext);
  const setTopBar = useSystemUiStore((state) => state.setTopBar);
  const clearTopBar = useSystemUiStore((state) => state.clearTopBar);

  const [isFocused, setIsFocused] = useState<boolean>(() =>
    areAllAncestorsFocused(navigation)
  );

  useIsomorphicLayoutEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') {
      setIsFocused(true);
      return;
    }

    const syncFocus = () => {
      setIsFocused(areAllAncestorsFocused(navigation));
    };
    syncFocus();

    const unsubs: Array<() => void> = [];
    let cur: any = navigation;
    while (cur && typeof cur.addListener === 'function') {
      unsubs.push(cur.addListener('focus', syncFocus));
      unsubs.push(cur.addListener('blur', syncFocus));
      cur = typeof cur.getParent === 'function' ? cur.getParent() : null;
    }

    return () => {
      unsubs.forEach((unsub) => {
        try {
          unsub();
        } catch {
          // ignore cleanup
        }
      });
    };
  }, [navigation]);

  const barStyle: SystemBarStyle = isDarkHeader ? 'light-content' : 'dark-content';

  useIsomorphicLayoutEffect(() => {
    if (enabled && isFocused && activeHeaderColor) {
      setTopBar(ownerId, activeHeaderColor, barStyle);
      syncWebTopSafeArea(activeHeaderColor, isDarkHeader);
    } else {
      clearTopBar(ownerId);
    }
  }, [
    enabled,
    isFocused,
    activeHeaderColor,
    isDarkHeader,
    barStyle,
    ownerId,
    setTopBar,
    clearTopBar,
  ]);

  useIsomorphicLayoutEffect(() => {
    return () => {
      clearTopBar(ownerId);
    };
  }, [ownerId, clearTopBar]);
}

/**
 * Calcule la couleur opaque exacte résultant de la superposition d'un voile sombre modal
 * `rgba(0, 0, 0, alpha)` sur une couleur d'en-tête hexadécimale (ex. `#FFFFFF` + 0.44 -> `#8F8F8F`).
 * Permet d'éliminer totalement le brouillard blanc en haut des modales sur iOS 26.
 */
export function blendHexWithBackdrop(
  baseHex: string = '#FFFFFF',
  backdropAlpha: number = 0.44
): string {
  const cleaned = String(baseHex || '#FFFFFF').trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.length === 6
        ? cleaned
        : 'FFFFFF';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) {
    return '#8F8F8F';
  }
  const factor = Math.max(0, Math.min(1, 1 - backdropAlpha));
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n * factor)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Synchronise la barre système iOS (`theme-color`, `html`, `body`, `#ios-top-pocket-suppressor`)
 * avec la couleur exacte du voile sombre d'une modale ouverte, supprimant tout halo blanc flouté
 * en haut de l'écran pendant l'affichage des modales (Enregistrer, Charger, Choisir une action, etc.).
 */
export function useSyncModalTopSafeArea(
  visible: boolean,
  baseHeaderColor?: string | null,
  backdropAlpha: number = 0.44
): void {
  const dimmedColor = blendHexWithBackdrop(baseHeaderColor || '#FFFFFF', backdropAlpha);
  useSyncTopSafeAreaColor(dimmedColor, true, visible);
}

/**
 * Alias rétro-compatible vers `useSyncTopSafeAreaColor`.
 */
export function useSystemTopBar(
  color?: string | null,
  barStyle?: SystemBarStyle,
  enabled: boolean = true
): void {
  useSyncTopSafeAreaColor(color, barStyle === 'light-content', enabled);
}
