import React, { useEffect } from 'react';
import { Image, Platform, StatusBar, Text, TouchableOpacity, View } from 'react-native';
import {
  SafeAreaInsetsContext,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  Ionicons,
  MaterialCommunityIcons,
  MaterialIcons,
  FontAwesome,
  Feather,
} from '@expo/vector-icons';
import AppNavigator from './src/navigation/AppNavigator';
import { setupCleanLogging } from './src/utils/logger';
import { apiFootballService } from './src/services/apiFootballService';
import { footballLogoRegistry } from './src/services/footballLogoRegistry';
import { useThemeStore } from './src/store/themeStore';
import {
  getHeaderBgColor,
  getScreenBgColor,
  getStatusBarStyleForTheme,
} from './src/theme/themes';
import {
  isIOSStandalonePwa,
  isIOSWeb,
  persistThemeTopBarColor,
  probeCssEnvSafeInsets,
  syncIOSStandaloneViewportHeight,
  syncWebTopSafeArea,
  useSystemUiStore,
} from './src/utils/systemTopBar';

setupCleanLogging();

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: unknown) {
    const msg = error instanceof Error ? error.message : String(error || 'Erreur inconnue');
    return { hasError: true, errorMsg: msg };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: '#0F172A',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 8 }}>
            Une erreur d'affichage est survenue
          </Text>
          <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', marginBottom: 18 }}>
            {this.state.errorMsg}
          </Text>
          <TouchableOpacity
            onPress={() => {
              this.setState({ hasError: false, errorMsg: '' });
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                window.location.reload();
              }
            }}
            style={{
              backgroundColor: '#16A34A',
              paddingHorizontal: 18,
              paddingVertical: 11,
              borderRadius: 10,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>
              Recharger l'application
            </Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

/**
 * Normalise strictement les safe-area insets sur Web (iOS Safari / PWA & Android / Desktop) :
 * 1. Empêche le bug de `NativeSafeAreaProvider.web` qui calcule `windowInsets.top - rect.top` :
 *    lorsque le clavier virtuel iOS ou un défilement visuel décale `rect.top` en négatif (ex: -350px),
 *    `providerInsets.top` explosait à ~400px et poussait tout l'en-tête au milieu de l'écran.
 * 2. Empêche le déficit `(rect.bottom - window.innerHeight)` (~59pt en PWA iOS black-translucent)
 *    d'être ajouté sur `insets.bottom` lorsque `#root` occupe la vraie hauteur écran.
 */
const MAX_WEB_TOP_INSET = 68;
const MAX_WEB_BOTTOM_INSET = 44;
const MAX_WEB_SIDE_INSET = 68;

function WebSafeAreaNormalizer({ children }: { children: React.ReactNode }) {
  const providerInsets = useSafeAreaInsets();
  const [cssInsets, setCssInsets] = React.useState(() => probeCssEnvSafeInsets());

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    let timer1: ReturnType<typeof setTimeout> | null = null;
    let timer2: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      setCssInsets(probeCssEnvSafeInsets());
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
      timer1 = setTimeout(() => setCssInsets(probeCssEnvSafeInsets()), 80);
      timer2 = setTimeout(() => setCssInsets(probeCssEnvSafeInsets()), 260);
    };
    refresh();
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('focusout', refresh, true);
    window.visualViewport?.addEventListener('resize', refresh);
    return () => {
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
      document.removeEventListener('focusout', refresh, true);
      window.visualViewport?.removeEventListener('resize', refresh);
    };
  }, []);

  const normalizedInsets = React.useMemo(() => {
    if (Platform.OS !== 'web') {
      return providerInsets;
    }

    const safeProviderTop =
      providerInsets.top >= 0 && providerInsets.top <= MAX_WEB_TOP_INSET
        ? providerInsets.top
        : 0;
    const safeCssTop = Math.min(Math.max(0, cssInsets.top), MAX_WEB_TOP_INSET);
    // Sur iOS/Web, la vérité matérielle provient de CSS env(safe-area-inset-top) (insensible à rect.top < 0)
    const nextTop = safeCssTop > 0 ? safeCssTop : safeProviderTop;

    const safeCssBottom = Math.min(Math.max(0, cssInsets.bottom), MAX_WEB_BOTTOM_INSET);
    const safeProviderBottom =
      providerInsets.bottom >= 0 && providerInsets.bottom <= MAX_WEB_BOTTOM_INSET
        ? providerInsets.bottom
        : 0;
    const isStandalone = isIOSStandalonePwa();
    const nextBottom =
      isIOSWeb() && isStandalone
        ? (safeCssBottom > 0 ? safeCssBottom : safeProviderBottom)
        : Math.min(Math.max(safeCssBottom, safeProviderBottom), MAX_WEB_BOTTOM_INSET);

    const safeCssLeft = Math.min(Math.max(0, cssInsets.left), MAX_WEB_SIDE_INSET);
    const safeCssRight = Math.min(Math.max(0, cssInsets.right), MAX_WEB_SIDE_INSET);
    const safeProviderLeft =
      providerInsets.left >= 0 && providerInsets.left <= MAX_WEB_SIDE_INSET
        ? providerInsets.left
        : 0;
    const safeProviderRight =
      providerInsets.right >= 0 && providerInsets.right <= MAX_WEB_SIDE_INSET
        ? providerInsets.right
        : 0;
    const nextLeft = safeCssLeft > 0 ? safeCssLeft : safeProviderLeft;
    const nextRight = safeCssRight > 0 ? safeCssRight : safeProviderRight;

    if (
      nextTop === providerInsets.top &&
      nextBottom === providerInsets.bottom &&
      nextLeft === providerInsets.left &&
      nextRight === providerInsets.right
    ) {
      return providerInsets;
    }
    return {
      top: nextTop,
      bottom: nextBottom,
      left: nextLeft,
      right: nextRight,
    };
  }, [providerInsets, cssInsets]);

  return (
    <SafeAreaInsetsContext.Provider value={normalizedInsets}>
      {children}
    </SafeAreaInsetsContext.Provider>
  );
}

export default function App() {
  const { currentTheme } = useThemeStore();
  const topBarEntries = useSystemUiStore((state) => state.entries);
  const activeEntry = topBarEntries.length > 0 ? topBarEntries[topBarEntries.length - 1] : null;
  const headerBg = getHeaderBgColor(currentTheme);
  const screenBg = getScreenBgColor(currentTheme);
  const barStyle = getStatusBarStyleForTheme(currentTheme, headerBg);
  const activeTopBg = activeEntry?.color || headerBg;
  const activeBarStyle = activeEntry?.barStyle || barStyle;

  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
    ...MaterialCommunityIcons.font,
    ...MaterialIcons.font,
    ...FontAwesome.font,
    ...Feather.font,
  });

  const useIsomorphicLayoutEffect =
    typeof window !== 'undefined' ? React.useLayoutEffect : useEffect;

  useIsomorphicLayoutEffect(() => {
    persistThemeTopBarColor(headerBg, barStyle === 'light-content');
  }, [headerBg, barStyle]);

  useIsomorphicLayoutEffect(() => {
    syncWebTopSafeArea(activeTopBg, activeBarStyle === 'light-content');
  }, [activeTopBg, activeBarStyle]);

  useIsomorphicLayoutEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    let rafId: number | null = null;
    let resetTimer1: ReturnType<typeof setTimeout> | null = null;
    let resetTimer2: ReturnType<typeof setTimeout> | null = null;

    const isAnyEditableFocused = () => {
      const active = document.activeElement as HTMLElement | null;
      if (!active) return false;
      return (
        active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.isContentEditable
      );
    };

    const resetRootScroll = () => {
      if (isAnyEditableFocused()) return;
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      if (document.documentElement && document.documentElement.scrollTop !== 0) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body && document.body.scrollTop !== 0) {
        document.body.scrollTop = 0;
      }
    };

    const syncViewport = () => {
      syncIOSStandaloneViewportHeight();
      resetRootScroll();
      if (rafId != null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(() => {
          syncIOSStandaloneViewportHeight();
          resetRootScroll();
        });
      }
    };

    const handleFocusOut = () => {
      if (resetTimer1) clearTimeout(resetTimer1);
      if (resetTimer2) clearTimeout(resetTimer2);
      resetTimer1 = setTimeout(syncViewport, 60);
      resetTimer2 = setTimeout(syncViewport, 280);
    };

    const handleWindowScroll = () => {
      resetRootScroll();
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.addEventListener('pageshow', syncViewport);
    window.addEventListener('scroll', handleWindowScroll, { passive: true });
    document.addEventListener('visibilitychange', syncViewport);
    document.addEventListener('focusout', handleFocusOut, true);
    window.visualViewport?.addEventListener('resize', syncViewport);
    window.visualViewport?.addEventListener('scroll', handleWindowScroll);
    return () => {
      if (rafId != null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (resetTimer1) clearTimeout(resetTimer1);
      if (resetTimer2) clearTimeout(resetTimer2);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.removeEventListener('pageshow', syncViewport);
      window.removeEventListener('scroll', handleWindowScroll);
      document.removeEventListener('visibilitychange', syncViewport);
      document.removeEventListener('focusout', handleFocusOut, true);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('scroll', handleWindowScroll);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      // Garantir viewport-fit=cover + absence de zoom auto iOS Safari sur tous les iPhones (dev & prod)
      let viewportMeta = document.querySelector('meta[name="viewport"]');
      if (!viewportMeta) {
        viewportMeta = document.createElement('meta');
        viewportMeta.setAttribute('name', 'viewport');
        document.head.appendChild(viewportMeta);
      }
      const desiredViewport =
        'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, shrink-to-fit=no, viewport-fit=cover';
      if (viewportMeta.getAttribute('content') !== desiredViewport) {
        viewportMeta.setAttribute('content', desiredViewport);
      }

      const fontId = 'google-font-roboto';
      if (!document.getElementById(fontId)) {
        const link = document.createElement('link');
        link.id = fontId;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap';
        document.head.appendChild(link);
      }

      // Injection globale de @font-face pour toutes les polices d'icônes sur le Web
      const iconFontFaceId = 'global-vector-icon-fonts';
      if (!document.getElementById(iconFontFaceId)) {
        const style = document.createElement('style');
        style.id = iconFontFaceId;
        style.innerHTML = `
          @font-face {
            font-family: 'ionicons';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf') format('truetype');
            font-display: swap;
          }
          @font-face {
            font-family: 'Ionicons';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf') format('truetype');
            font-display: swap;
          }
          @font-face {
            font-family: 'material-community';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf') format('truetype');
            font-display: swap;
          }
          @font-face {
            font-family: 'Material Design Icons';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf') format('truetype');
            font-display: swap;
          }
          @font-face {
            font-family: 'material';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/MaterialIcons.ttf') format('truetype');
            font-display: swap;
          }
          @font-face {
            font-family: 'Material Icons';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/MaterialIcons.ttf') format('truetype');
            font-display: swap;
          }
          @font-face {
            font-family: 'FontAwesome';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/FontAwesome.ttf') format('truetype');
            font-display: swap;
          }
          @font-face {
            font-family: 'feather';
            src: url('https://cdn.jsdelivr.net/npm/@expo/vector-icons@15.0.2/build/vendor/react-native-vector-icons/Fonts/Feather.ttf') format('truetype');
            font-display: swap;
          }
        `;
        document.head.appendChild(style);
      }

      const styleId = 'global-full-viewport-style';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.innerHTML = `
          *, *::before, *::after {
            box-sizing: border-box;
          }
          html, body, #root {
            width: 100% !important;
            height: var(--app-full-height, 100%) !important;
            height: var(--app-full-height, 100dvh) !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            overflow-x: hidden !important;
            -webkit-text-size-adjust: 100% !important;
            text-size-adjust: 100% !important;
          }
          html[data-ios-pwa-full="1"],
          html[data-ios-pwa-full="1"] body,
          html[data-ios-pwa-full="1"] #root {
            height: var(--app-full-height, 100vh) !important;
            min-height: var(--app-full-height, 100vh) !important;
          }
          html[data-ios-pwa-full="1"] #root {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
          }
          input, textarea {
            -webkit-user-select: text !important;
            user-select: text !important;
            touch-action: manipulation;
          }
        `;
        document.head.appendChild(style);
      }

      // Protection globale contre le vol de focus (ex: ModalFocusTrap / ScrollView de react-native-web)
      // qui faisait disparaître le clavier virtuel dès l'ouverture ou pendant la frappe d'un champ de score.
      const w = window as any;
      if (!w.__inputFocusGuardInstalled && typeof HTMLElement !== 'undefined') {
        w.__inputFocusGuardInstalled = true;
        w.__lastInputFocusAt = 0;
        w.__userTappedOutsideInput = false;
        w.__lastOutsideTapAt = 0;
        w.__lastExplicitKeyBlurAt = 0;

        const isEditableOrKeepFocus = (target: EventTarget | null): boolean => {
          const el = target as HTMLElement | null;
          if (!el || typeof el !== 'object') return false;
          if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable) {
            return true;
          }
          if (typeof el.closest === 'function') {
            return Boolean(el.closest('input, textarea, [contenteditable="true"], [data-keep-input-focus="true"]'));
          }
          return false;
        };

        document.addEventListener(
          'focusin',
          (e) => {
            if (isEditableOrKeepFocus(e.target)) {
              w.__lastInputFocusAt = Date.now();
              w.__userTappedOutsideInput = false;
            }
          },
          true
        );

        const markPointerTarget = (e: Event) => {
          if (isEditableOrKeepFocus(e.target)) {
            w.__userTappedOutsideInput = false;
          } else {
            w.__userTappedOutsideInput = true;
            w.__lastOutsideTapAt = Date.now();
          }
        };
        document.addEventListener('pointerdown', markPointerTarget, true);
        document.addEventListener('touchstart', markPointerTarget, { capture: true, passive: true });

        document.addEventListener(
          'keydown',
          (e) => {
            if (e.key === 'Enter' || e.key === 'Escape') {
              w.__lastExplicitKeyBlurAt = Date.now();
            }
          },
          true
        );

        const origFocus = HTMLElement.prototype.focus;
        HTMLElement.prototype.focus = function (options?: FocusOptions) {
          const active = document.activeElement as HTMLElement | null;
          if (
            active &&
            (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable) &&
            this !== active &&
            this.tagName !== 'INPUT' &&
            this.tagName !== 'TEXTAREA' &&
            !this.isContentEditable
          ) {
            // Ignorer tout appel programmatique .focus() vers un div/bracket pendant qu'un champ de saisie est actif
            return;
          }
          return origFocus.call(this, options);
        };

        const origBlur = HTMLElement.prototype.blur;
        HTMLElement.prototype.blur = function () {
          const isInput =
            this.tagName === 'INPUT' || this.tagName === 'TEXTAREA' || this.isContentEditable;
          const active = document.activeElement as HTMLElement | null;
          if (isInput && active === this && this.dataset?.keepKeyboardOpen === 'true') {
            const now = Date.now();
            const tappedOutsideRecently =
              w.__userTappedOutsideInput && now - (w.__lastOutsideTapAt || 0) < 700;
            const keyBlurRecently = now - (w.__lastExplicitKeyBlurAt || 0) < 300;
            if (!tappedOutsideRecently && !keyBlurRecently) {
              // Bloquer les .blur() programmatiques déclenchés par ScrollView / Responder / Resize
              return;
            }
          }
          return origBlur.call(this);
        };
      }
    }
  }, []);

  // Hydratation silencieuse du cache local API-Football (logos officiels & championnats, 0 appel réseau)
  useEffect(() => {
    if (typeof Image?.prefetch === 'function') {
      footballLogoRegistry.setPrefetchHandler((url) => Image.prefetch(url));
    }
    apiFootballService.hydrateCache().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider style={{ flex: 1, width: '100%', height: '100%', backgroundColor: activeTopBg }}>
      <StatusBar
        animated
        barStyle={activeBarStyle}
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />
      <WebSafeAreaNormalizer>
        <AppErrorBoundary>
          <AppNavigator />
        </AppErrorBoundary>
      </WebSafeAreaNormalizer>
    </SafeAreaProvider>
  );
}
