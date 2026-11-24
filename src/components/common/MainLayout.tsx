import React from 'react';
import {
  StyleSheet,
  StatusBar,
  View,
  ScrollView,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { useThemeStore } from '../../store/themeStore';
import { getTopSafeInset, useSystemTopBar } from '../../utils/systemTopBar';
import { useResponsive } from '../../utils/responsive';

export interface MainLayoutProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollable?: boolean;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  backgroundColor?: string;
  paddingHorizontal?: number;
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  children,
  style,
  contentContainerStyle,
  scrollable = false,
  header,
  footer,
  backgroundColor,
  paddingHorizontal,
}) => {
  const { currentTheme } = useThemeStore();
  const { insets, contentContainerStyle: responsiveContentStyle, horizontalPadding } = useResponsive();
  const isDark = currentTheme?.isDark;
  const bg = backgroundColor || currentTheme?.background || '#F8FAFC';
  const topInset = getTopSafeInset(insets.top);
  const barStyle = isDark ? 'light-content' : 'dark-content';
  useSystemTopBar(bg, barStyle);

  return (
    <View style={[styles.safeArea, { backgroundColor: bg, paddingTop: topInset }]}>
      <StatusBar
        barStyle={barStyle}
        {...({ translucent: true, backgroundColor: 'transparent' } as any)}
      />
      <View
        style={[
          styles.mainContainer,
          responsiveContentStyle,
          { paddingHorizontal: paddingHorizontal !== undefined ? paddingHorizontal : horizontalPadding },
          style,
        ]}
      >
        {header}
        {scrollable ? (
          <ScrollView
            style={{ width: '100%' }}
            contentContainerStyle={[styles.contentScrollView, contentContainerStyle]}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
        {footer}
      </View>
    </View>
  );
};

export default MainLayout;

// CSS / StyleSheet React Native
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC', // Fond d'écran principal
  },
  mainContainer: {
    flex: 1,
    width: '100%',          // 100% de la largeur disponible
    height: '100%',         // 100% de la hauteur disponible
    paddingHorizontal: 12,  // Marges latérales réduites à 12px
    justifyContent: 'space-between',
  },
  contentScrollView: {
    flexGrow: 1,
    width: '100%',
    paddingBottom: 20,
  },
});
