import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../store/themeStore';
import { getBottomBarBgColor } from '../theme/themes';
import { useCouponStore } from '../store/couponStore';
import { navigate } from '../navigation/navigationRef';
import { Colors, Typography } from '../theme/theme';
import { HistoryTabIcon } from './navigation/HistoryTabIcon';
import { useResponsive } from '../utils/responsive';
import { useTranslation } from '../store/languageStore';

// Consommation exclusive des assets locaux de navigation (assets/icons/)
export const NAV_ICONS = {
  populaire: require('../../assets/icons/populaire.png'),
  favoris: require('../../assets/icons/favoris.png'),
  coupon: require('../../assets/icons/coupon.png'),
  couponWinWin: require('../../assets/icons/couponwinwin.png'),
  historique: require('../../assets/icons/historique.png'),
  menu: require('../../assets/icons/menu.png'),
};

/**
 * Composant TintedNavIcon :
 * - Sur Web (Platform.OS === 'web') : utilise un masque CSS pur (maskImage / WebkitMaskImage)
 *   avec backgroundColor pour bannir tout pavé carré noir opaque.
 * - Sur Mobile (iOS/Android) : utilise <Image style={{ tintColor: color, resizeMode: 'contain' }} />.
 */
export interface TintedNavIconProps {
  source: any;
  color: string;
  size?: number;
  style?: any;
}

export const TintedNavIcon: React.FC<TintedNavIconProps> = ({
  source,
  color,
  size = 22,
  style,
}) => {
  if (Platform.OS === 'web') {
    const resolvedUri = Image.resolveAssetSource ? Image.resolveAssetSource(source)?.uri : source?.uri || source;
    return (
      <View
        style={[
          {
            width: size,
            height: size,
            backgroundColor: color,
            maskImage: `url("${resolvedUri}")`,
            WebkitMaskImage: `url("${resolvedUri}")`,
            maskSize: 'contain',
            WebkitMaskSize: 'contain',
            maskRepeat: 'no-repeat',
            WebkitMaskRepeat: 'no-repeat',
            maskPosition: 'center',
            WebkitMaskPosition: 'center',
          } as any,
          style,
        ]}
      />
    );
  }

  return (
    <Image
      source={source}
      style={[
        {
          width: size,
          height: size,
          tintColor: color,
        },
        style,
      ]}
      resizeMode="contain"
    />
  );
};

export interface PersistentBottomBarProps {
  currentRoute?: string;
  onTabPress?: (route: string) => void;
}

export const PersistentBottomBar: React.FC<PersistentBottomBarProps> = ({
  currentRoute = 'Populaire',
  onTabPress,
}) => {
  const { theme } = useThemeStore();
  const { t } = useTranslation();
  const couponCount = useCouponStore((state) => state.activeEvents.length);
  const {
    font,
    isTablet,
    isNarrowPhone,
    isProMaxPhone,
    insets,
    bottomSafeInset,
    bottomTabBarHeight,
  } = useResponsive();

  const isBottomBarHidden = useThemeStore((state) => state.isBottomBarHidden);

  // Ne pas afficher la barre de navigation si masquée ou sur les jeux
  if (
    isBottomBarHidden ||
    currentRoute === 'RoyalFeast' ||
    currentRoute === 'Kamikaze' ||
    currentRoute === 'AppleOfFortune' ||
    currentRoute === 'CrashGame' ||
    currentRoute === 'StudioTV' ||
    currentRoute === 'StudioMortalKombat'
  ) {
    return null;
  }

  const handlePress = (targetRoute: string) => {
    if (onTabPress) {
      onTabPress(targetRoute);
      return;
    }

    if (targetRoute === 'CouponTab' || targetRoute === 'StudioCreation') {
      navigate('MainTabs', { screen: 'CouponTab' });
    } else {
      navigate('MainTabs', { screen: targetRoute });
    }
  };

  const isWinWin = (theme?.name || '').toLowerCase().includes('winwin');

  const isPopulaireActive = currentRoute === 'Populaire';
  const isFavorisActive = currentRoute === 'Favoris';
  const isCouponActive =
    currentRoute === 'CouponTab' ||
    currentRoute === 'Coupon' ||
    currentRoute === 'CouponScreen' ||
    currentRoute === 'StudioCreation';
  const isHistoriqueActive =
    currentRoute === 'Historique' ||
    currentRoute === 'BetDetail' ||
    currentRoute === 'BetDetailTicket' ||
    currentRoute === 'TicketDetails' ||
    currentRoute === 'BetDetails' ||
    currentRoute === 'BetDetailsScreen' ||
    currentRoute === 'MatchStatistics' ||
    currentRoute === 'MatchStatisticsScreen' ||
    currentRoute === 'MatchMarkets' ||
    currentRoute === 'MatchMarketsScreen' ||
    currentRoute === 'FifaLiveMatch' ||
    currentRoute === 'FifaLiveMatchScreen' ||
    currentRoute === 'HistoryListScreen' ||
    currentRoute === 'BetHistory' ||
    currentRoute === 'BetHistoryScreen';
  const isMenuActive = currentRoute === 'Menu' || currentRoute === 'StudioFifaCombine';

  // Palette dynamique iGaming selon le thème (1xBet / Melbet / Paripesa / MegaPari)
  const themeName = String(theme?.name || theme?.key || '').toLowerCase();
  const isDark = Boolean(theme?.isDark);
  const isBlack = themeName.includes('black');
  const isParipesa = themeName.includes('paripesa');
  const isMegaPari = themeName.includes('megapari');
  const isMelbet = themeName.includes('melbet');
  const isOneXBetDark = themeName.startsWith('1xbet') && isDark && !isBlack;

  const isFusedWithCouponSheet =
    (currentRoute === 'CouponTab' ||
      currentRoute === 'Coupon' ||
      currentRoute === 'CouponScreen') &&
    couponCount > 0;

  const activeColor = theme?.bottomBar?.active || theme?.active || Colors.primary;
  const inactiveColor = theme?.bottomBar?.inactive || theme?.inactive || Colors.textSecondary;
  const barBg = getBottomBarBgColor(theme);
  const barBorder = theme?.bottomBar?.barBorder || theme?.barBorder || Colors.border;
  const centerBg = theme?.bottomBar?.centerBg || theme?.centerBg || Colors.primary;
  const centerTint = theme?.bottomBar?.centerTint || theme?.centerTint || (theme?.name?.startsWith('melbet') && theme?.isDark ? '#000000' : '#FFFFFF');

  // Insets dynamiques unifiés pour tous les modèles d'iPhone (SE bouton Home = 0, Face ID X–16 Pro Max = insets.bottom) et Android
  const bottomInset = bottomSafeInset;
  const barHeight = bottomTabBarHeight;
  const navIconSize = isNarrowPhone ? 19 : isProMaxPhone ? 22 : 21;
  const centerCircleSize = isNarrowPhone ? 44 : isProMaxPhone ? 49 : 47;
  const centerCircleTop = isNarrowPhone ? -11 : isProMaxPhone ? -13 : -12;
  const centerTicketSize = isNarrowPhone ? 24 : isProMaxPhone ? 27 : 26;
  const labelFontSize = isNarrowPhone ? 9.2 : Math.min(10.5, font(10));

  return (
    <View
      style={[
        styles.barContainer,
        {
          backgroundColor: barBg,
          borderTopWidth: 0,
          height: barHeight,
          paddingBottom: bottomInset,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
        isFusedWithCouponSheet && {
          elevation: 0,
          shadowOpacity: 0,
          shadowRadius: 0,
          ...(Platform.OS === 'web' ? ({ boxShadow: 'none' } as any) : {}),
        },
      ]}
      pointerEvents="box-none"
    >
      <View style={[styles.contentRow, isTablet && { maxWidth: 680, alignSelf: 'center' }]} pointerEvents="auto">
        {/* 1. Onglet Populaire */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.75}
          onPress={() => handlePress('Populaire')}
          accessibilityLabel={t('nav.popular')}
          accessibilityRole="tab"
          accessibilityState={{ selected: isPopulaireActive }}
        >
          <View style={styles.iconWrapper}>
            <TintedNavIcon
              source={NAV_ICONS.populaire}
              color={isPopulaireActive ? activeColor : inactiveColor}
              size={navIconSize}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            maxFontSizeMultiplier={1.15}
            style={[
              styles.tabLabel,
              { fontSize: labelFontSize, color: isPopulaireActive ? activeColor : inactiveColor },
              isPopulaireActive && [styles.activeTabLabel, { color: activeColor }],
            ]}
          >
            {t('nav.popular')}
          </Text>
        </TouchableOpacity>

        {/* 2. Onglet Favoris */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.75}
          onPress={() => handlePress('Favoris')}
          accessibilityLabel={t('nav.favorites')}
          accessibilityRole="tab"
          accessibilityState={{ selected: isFavorisActive }}
        >
          <View style={styles.iconWrapper}>
            <TintedNavIcon
              source={NAV_ICONS.favoris}
              color={isFavorisActive ? activeColor : inactiveColor}
              size={navIconSize}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            maxFontSizeMultiplier={1.15}
            style={[
              styles.tabLabel,
              { fontSize: labelFontSize, color: isFavorisActive ? activeColor : inactiveColor },
              isFavorisActive && [styles.activeTabLabel, { color: activeColor }],
            ]}
          >
            {t('nav.favorites')}
          </Text>
        </TouchableOpacity>

        {/* 3. Bouton Flottant Central « Coupon » (Cercle plein 54x54dp, sans cadre parasite) */}
        <TouchableOpacity
          style={styles.centerTabItem}
          activeOpacity={0.88}
          onPress={() => handlePress('CouponTab')}
          accessibilityLabel={t('nav.coupon')}
          accessibilityRole="button"
        >
          <View
            style={[
              styles.centerCircle,
              {
                top: centerCircleTop,
                width: centerCircleSize,
                height: centerCircleSize,
                borderRadius: centerCircleSize / 2,
                backgroundColor: centerBg,
                shadowColor: centerBg,
                borderColor:
                  isOneXBetDark && isCouponActive ? '#FFFFFF' : barBg,
              },
            ]}
          >
            {isWinWin ? (
              <Image
                source={NAV_ICONS.couponWinWin}
                style={{
                  width: centerCircleSize,
                  height: centerCircleSize,
                  borderRadius: centerCircleSize / 2,
                }}
                resizeMode="cover"
              />
            ) : (
              <TintedNavIcon
                source={NAV_ICONS.coupon}
                color={centerTint}
                size={centerTicketSize}
                style={{ transform: [{ rotate: '-15deg' }] }}
              />
            )}

            {/* Badge numérique orange réactif si événements actifs dans le coupon */}
            {couponCount > 0 && (
              <View style={styles.orangeBadge}>
                <Text style={styles.orangeBadgeText} maxFontSizeMultiplier={1.1}>{couponCount}</Text>
              </View>
            )}
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            maxFontSizeMultiplier={1.15}
            style={[
              styles.tabLabel,
              { fontSize: labelFontSize, color: isCouponActive ? activeColor : inactiveColor },
              isCouponActive && [styles.activeTabLabel, { color: activeColor }],
            ]}
          >
            {t('nav.coupon')}
          </Text>
        </TouchableOpacity>

        {/* 4. Onglet Historique (Pastille ronde avec horloge si actif) */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.75}
          onPress={() => handlePress('Historique')}
          accessibilityLabel={t('nav.history')}
          accessibilityRole="tab"
          accessibilityState={{ selected: isHistoriqueActive }}
        >
          <HistoryTabIcon focused={isHistoriqueActive} label={t('nav.history')} />
        </TouchableOpacity>

        {/* 5. Onglet Menu */}
        <TouchableOpacity
          style={styles.tabItem}
          activeOpacity={0.75}
          onPress={() => handlePress('Menu')}
          accessibilityLabel={t('nav.menu')}
          accessibilityRole="tab"
          accessibilityState={{ selected: isMenuActive }}
        >
          <View style={styles.iconWrapper}>
            <TintedNavIcon
              source={NAV_ICONS.menu}
              color={isMenuActive ? activeColor : inactiveColor}
              size={navIconSize}
            />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            maxFontSizeMultiplier={1.15}
            style={[
              styles.tabLabel,
              { fontSize: labelFontSize, color: isMenuActive ? activeColor : inactiveColor },
              isMenuActive && [styles.activeTabLabel, { color: activeColor }],
            ]}
          >
            {t('nav.menu')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  barContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 0,
    zIndex: 9999,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  contentRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 56,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    paddingTop: 3,
    paddingBottom: 3,
  },
  iconWrapper: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  historiqueActiveBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#243DB5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: 56,
    paddingBottom: 3,
    backgroundColor: 'transparent',
  },
  centerCircle: {
    position: 'absolute',
    top: -12,
    width: 47,
    height: 47,
    borderRadius: 23.5,
    backgroundColor: '#243DB5',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#243DB5',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 4,
  },
  orangeBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  orangeBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
    fontFamily: Typography.fontFamily,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '400',
    letterSpacing: -0.1,
    textAlign: 'center',
    fontFamily: Typography.fontFamily,
  },
  activeTabLabel: {
    fontWeight: '600',
  },
});

export const BottomBar = PersistentBottomBar;
export const CustomBottomBar = PersistentBottomBar;
export default PersistentBottomBar;
