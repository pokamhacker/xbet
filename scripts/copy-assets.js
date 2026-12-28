const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

function copyDirectory(src, dest) {
  if (fs.existsSync(src)) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    fs.cpSync(src, dest, {
      recursive: true,
      force: true,
      filter: (source) => {
        const ext = path.extname(source).toLowerCase();
        return !['.apk', '.zip', '.rar', '.tar', '.gz'].includes(ext);
      },
    });
    console.log(`Copied ${src} -> ${dest}`);
  }
}

// 1. Synchroniser le dossier complet assets/ dans dist/assets/
const assetsSrc = path.join(rootDir, 'assets');
const assetsDest = path.join(distDir, 'assets');
copyDirectory(assetsSrc, assetsDest);

// 2. Synchroniser bot-kamikaze/ dans dist/bot-kamikaze/
const botKamikazeSrc = path.join(rootDir, 'bot-kamikaze');
const botKamikazeDest = path.join(distDir, 'bot-kamikaze');
copyDirectory(botKamikazeSrc, botKamikazeDest);

// 3. Synchroniser bot-royal-feast/ dans dist/bot-royal-feast/
const botRoyalFeastSrc = path.join(rootDir, 'bot-royal-feast');
const botRoyalFeastDest = path.join(distDir, 'bot-royal-feast');
copyDirectory(botRoyalFeastSrc, botRoyalFeastDest);

// 4. Synchroniser les assets des jeux de src/ dans dist/src/
const srcGames = path.join(rootDir, 'src', 'games');
const destGames = path.join(distDir, 'src', 'games');
copyDirectory(srcGames, destGames);

// 5. Copier les médias racines (.png, .jpg, .jpeg, .mp4, .svg) dans dist/
const mediaExts = new Set(['.png', '.jpg', '.jpeg', '.mp4', '.gif', '.webp', '.svg', '.wav', '.mp3']);
const rootFiles = fs.readdirSync(rootDir);
for (const file of rootFiles) {
  const fullPath = path.join(rootDir, file);
  if (fs.statSync(fullPath).isFile()) {
    const ext = path.extname(file).toLowerCase();
    if (mediaExts.has(ext)) {
      fs.copyFileSync(fullPath, path.join(distDir, file));
    }
  }
}
console.log('Root media files copied to dist/');

// 6. Configurer vercel.json dans dist/ (statique pré-construit, zéro rebuild npm côté Vercel)
const vercelConfig = {
  version: 2,
  buildCommand: '',
  outputDirectory: '.',
  cleanUrls: true,
  rewrites: [
    {
      source: '/(.*)',
      destination: '/index.html',
    },
  ],
};
fs.writeFileSync(path.join(distDir, 'vercel.json'), JSON.stringify(vercelConfig, null, 2), 'utf8');
console.log('dist/vercel.json configured successfully.');

// 7. Copier l'icône de l'application pour Apple Web App (apple-touch-icon.png)
const iconSrc = path.join(rootDir, 'assets', 'icon.png');
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(distDir, 'apple-touch-icon.png'));
  fs.copyFileSync(iconSrc, path.join(distDir, 'apple-touch-icon-precomposed.png'));
  fs.copyFileSync(iconSrc, path.join(distDir, 'icon.png'));
  console.log('Apple touch icons created in dist/');
}

// 8. Générer manifest.json pour PWA / iOS Standalone
const manifestConfig = {
  short_name: "1xBet",
  name: "1xBet",
  description: "1xBet Bookmaker Studio",
  icons: [
    {
      src: "/apple-touch-icon.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "any maskable"
    },
    {
      src: "/apple-touch-icon.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any maskable"
    }
  ],
  start_url: "/",
  background_color: "#000000",
  display: "standalone",
  orientation: "portrait"
};
fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifestConfig, null, 2), 'utf8');
console.log('dist/manifest.json generated.');

// 9. Injecter les méta-tags iOS PWA Standalone et les polices dans dist/index.html
const indexHtmlPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexHtmlPath)) {
  let html = fs.readFileSync(indexHtmlPath, 'utf8');

  // Ajuster le viewport pour le support plein écran iPhone (Safe Area, Dynamic Island / Notch)
  html = html.replace(
    /<meta\s+name="viewport"[^>]*>/i,
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, shrink-to-fit=no, viewport-fit=cover" />'
  );

  // Mettre à jour le titre
  html = html.replace(/<title>.*?<\/title>/i, '<title>1xBet</title>');

  // Supprimer les anciens méta-tags Apple / theme-color générés par Expo pour éviter les doublons
  html = html.replace(/<meta\s+name="(?:theme-color|apple-mobile-web-app-[^"]+|mobile-web-app-capable)"[^>]*>\s*/gi, '');

  // Balises PWA Apple et Web App Standalone (plein écran edge-to-edge sans barre ni flou blanc iOS)
  const pwaMetaTags = `
    <!-- iOS PWA Standalone Meta Tags (Plein écran bord à bord sans barre/flou blanc en haut) -->
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="1xBet" />
    <meta name="application-name" content="1xBet" />
    <meta name="theme-color" content="#1B2430" />
    <script>
      (function () {
        try {
          var bg = localStorage.getItem('app_top_bar_bg_v1') || '#1B2430';
          var isDark = localStorage.getItem('app_top_bar_dark_v1') !== '0';
          var meta = document.querySelector('meta[name="theme-color"]');
          if (meta) meta.setAttribute('content', bg);
          var docEl = document.documentElement;
          docEl.style.backgroundColor = bg;
          docEl.style.colorScheme = isDark ? 'dark' : 'light';
          docEl.style.setProperty('--app-top-safe-bg', bg);

          // Fix WebKit iOS PWA black-translucent viewport height deficit (~59pt at bottom) before first paint
          var ua = navigator.userAgent || '';
          var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
          if (isIOS) {
            docEl.setAttribute('data-ios-web', '1');
          }
          var isStandalone = window.navigator.standalone === true ||
            (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches));
          if (isIOS && isStandalone && window.screen) {
            var iw = window.innerWidth || docEl.clientWidth || 0;
            var ih = window.innerHeight || docEl.clientHeight || 0;
            var isLand = iw > ih;
            var sw = isLand ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
            var sh = isLand ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
            var deficit = sh - Math.min(ih || sh, docEl.clientHeight || sh);
            if (sw > 0 && Math.abs(iw - sw) <= 2 && deficit > 0 && deficit <= 96) {
              docEl.setAttribute('data-ios-pwa-full', '1');
              docEl.style.setProperty('--app-full-height', sh + 'px');
            }
          }
        } catch (e) {}
      })();
    </script>
    <meta name="format-detection" content="telephone=no" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="apple-touch-icon" sizes="192x192" href="/apple-touch-icon.png" />
    <style id="native-touch-feel">
      *, *::before, *::after {
        box-sizing: border-box;
      }
      html, body, #root {
        width: 100%;
        height: var(--app-full-height, 100%);
        height: var(--app-full-height, 100dvh);
        margin: 0;
        padding: 0;
        overflow: hidden;
        overflow-x: hidden;
        background-color: var(--app-top-safe-bg, #1B2430);
        -webkit-text-size-adjust: 100%;
        text-size-adjust: 100%;
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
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
      html, body {
        overscroll-behavior: none;
        -webkit-overflow-scrolling: touch;
        -webkit-user-select: none;
        user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
      }
      /* Ancre fixe hit-testable (pointer-events: auto, 16px max dans safe-area-top) pour WebKit iOS 26 fixedContainerEdges */
      #ios-top-pocket-suppressor {
        display: none;
      }
      html[data-ios-web="1"] #ios-top-pocket-suppressor {
        display: block;
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        height: min(env(safe-area-inset-top, 0px), 16px) !important;
        background-color: var(--app-top-safe-bg, #1B2430) !important;
        z-index: 500 !important;
        pointer-events: auto !important;
        opacity: 1 !important;
      }
      input, textarea {
        -webkit-user-select: text !important;
        user-select: text !important;
      }
    </style>
  `;

  if (!html.includes('apple-mobile-web-app-capable')) {
    html = html.replace('</head>', `${pwaMetaTags}</head>`);
  }

  // Injecter l'ancre fixe hit-testable juste après #root (au-dessus de #root, sous les Modales RN Web z-index 9999)
  if (!html.includes('id="ios-top-pocket-suppressor"')) {
    html = html.replace(
      /<div id="root"><\/div>/i,
      '<div id="root"></div>\n    <div id="ios-top-pocket-suppressor" aria-hidden="true"></div>'
    );
  }

  // Injecter @font-face pour toutes les polices d'icônes
  if (!html.includes('global-vector-icon-fonts')) {
    const fontFaces = `
    <style id="global-vector-icon-fonts">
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
    </style>
    `;
    html = html.replace('</head>', `${fontFaces}</head>`);
  }

  fs.writeFileSync(indexHtmlPath, html, 'utf8');
  console.log('Injected iOS PWA meta tags and vector icon fonts into dist/index.html');
}

try {
  require('./sync-users-snapshot.js');
} catch (_) {}
