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
 * Empêche NativeSafeAreaProvider.web d'ajouter le déficit `(rect.bottom - window.innerHeight)`
 * (~59pt en PWA iOS black-translucent) sur `insets.bottom` lorsque `#root` occupe la vraie hauteur écran.
 */
function WebSafeAreaNormalizer({ children }: { children: React.ReactNode }) {
  const providerInsets = useSafeAreaInsets();
  const [cssInsets, setCssInsets] = React.useState(() => probeCssEnvSafeInsets());

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      setCssInsets(probeCssEnvSafeInsets());
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setCssInsets(probeCssEnvSafeInsets()), 80);
    };
    refresh();
    window.addEventListener('resize', refresh);
    window.addEventListener('orientationchange', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('resize', refresh);
      window.removeEventListener('orientationchange', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);

  const normalizedInsets = React.useMemo(() => {
    if (Platform.OS !== 'web' || !isIOSStandalonePwa()) {
      return providerInsets;
    }
    const nextTop = Math.max(providerInsets.top, cssInsets.top);
    const nextBottom =
      providerInsets.bottom > cssInsets.bottom ? cssInsets.bottom : providerInsets.bottom;
    const nextLeft = Math.max(providerInsets.left, cssInsets.left);
    const nextRight = Math.max(providerInsets.right, cssInsets.right);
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
    const syncViewport = () => {
      syncIOSStandaloneViewportHeight();
      if (rafId != null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(() => syncIOSStandaloneViewportHeight());
      }
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.addEventListener('pageshow', syncViewport);
    document.addEventListener('visibilitychange', syncViewport);
    return () => {
      if (rafId != null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.removeEventListener('pageshow', syncViewport);
      document.removeEventListener('visibilitychange', syncViewport);
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const fontId = 'google-font-roboto';
      if (!document.getElementById(fontId)) {
        const link = document.createElement('link');
        link.id = fontId;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap';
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
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            overflow-x: hidden !important;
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
          #ios-statusbar-top-guard {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            right: 0 !important;
            width: 100% !important;
            height: env(safe-area-inset-top, 0px) !important;
            background-color: var(--app-top-safe-bg, #1B2430) !important;
            z-index: 2147483647 !important;
            pointer-events: none !important;
            opacity: 1 !important;
            -webkit-backdrop-filter: none !important;
            backdrop-filter: none !important;
            filter: none !important;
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
