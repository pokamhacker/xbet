import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BackArrowIcon } from './common/BackArrowIcon';
import { useThemeStore } from '../stores/themeStore';
import { useResponsive } from '../utils/responsive';
import { getTopSafeInset, useSyncTopSafeAreaColor } from '../utils/systemTopBar';
import { getHeaderBgColor, getScreenBgColor, getStatusBarStyleForTheme } from '../theme/themes';
import { SUPPORTED_LANGUAGES, AppLanguage } from '../i18n/translations';
import { useTranslation } from '../store/languageStore';
import { triggerLightHaptic } from './coupon/oneXBetCouponTheme';

export interface LanguageSwitcherModalProps {
  visible: boolean;
  onClose: () => void;
}

export const LanguageSwitcherModal: React.FC<LanguageSwitcherModalProps> = ({
  visible,
  onClose,
}) => {
  const { currentTheme, isDark } = useThemeStore();
  const { language, setLanguage, t } = useTranslation();
  const { insets, contentContainerStyle, modalSheetStyle, bottomSafeInset } = useResponsive();

  const headerBg = getHeaderBgColor(currentTheme);
  const screenBg = getScreenBgColor(currentTheme);
  const cardBg = currentTheme?.cardBackground || (isDark ? '#223244' : '#FFFFFF');
  const borderCol = currentTheme?.border || (isDark ? '#2A3C50' : '#E5ECF3');
  const primaryCol = currentTheme?.primary || '#4E8ED1';
  const textPrimary = currentTheme?.textPrimary || (isDark ? '#FFFFFF' : '#0B2C4D');
  const textSecondary = currentTheme?.textSecondary || (isDark ? '#7C95AE' : '#6A8198');
  const pillBg = currentTheme?.primarySoft || (isDark ? '#192534' : '#EEF2F7');

  const statusBarStyle = getStatusBarStyleForTheme(currentTheme, headerBg);
  const topInset = getTopSafeInset(insets.top);
  useSyncTopSafeAreaColor(headerBg, statusBarStyle === 'light-content', visible);

  const handleSelectLanguage = (code: AppLanguage) => {
    triggerLightHaptic();
    setLanguage(code);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.safeArea, { backgroundColor: screenBg, alignItems: 'center' }]}>
        <View style={[{ flex: 1, width: '100%' }, modalSheetStyle]}>
          <StatusBar
            animated
            barStyle={statusBarStyle}
            {...({ translucent: true, backgroundColor: 'transparent' } as any)}
          />

          {/* Header */}
          <View
            style={[
              styles.headerBar,
              {
                backgroundColor: headerBg,
                borderBottomColor: borderCol,
                paddingTop: topInset,
                height: 54 + topInset,
              },
            ]}
          >
            <TouchableOpacity
              onPress={onClose}
              style={styles.backButton}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel={t('common.back')}
            >
              <BackArrowIcon size={24} color={textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>
              {t('menu.languageModalTitle')}
            </Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollContent,
              contentContainerStyle,
              { paddingBottom: Math.max(28, bottomSafeInset + 20) },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.subtitle, { color: textSecondary }]}>
              {t('menu.languageModalSubtitle')}
            </Text>

            <View style={styles.listWrap}>
              {SUPPORTED_LANGUAGES.map((item) => {
                const isSelected = item.code === language;
                return (
                  <TouchableOpacity
                    key={item.code}
                    activeOpacity={0.8}
                    onPress={() => handleSelectLanguage(item.code)}
                    style={[
                      styles.langRow,
                      {
                        backgroundColor: cardBg,
                        borderColor: isSelected ? primaryCol : borderCol,
                        borderWidth: isSelected ? 1.5 : 1,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={item.nativeName}
                  >
                    <View
                      style={[
                        styles.codeBadge,
                        {
                          backgroundColor: isSelected ? primaryCol : pillBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.codeBadgeText,
                          { color: isSelected ? '#FFFFFF' : primaryCol },
                        ]}
                      >
                        {item.shortCode}
                      </Text>
                    </View>

                    <View style={styles.langInfo}>
                      <Text style={[styles.langNativeName, { color: textPrimary }]}>
                        {item.nativeName}
                      </Text>
                      <Text style={[styles.langEnglishName, { color: textSecondary }]}>
                        {item.englishName}
                      </Text>
                    </View>

                    {isSelected ? (
                      <View style={[styles.checkCircle, { backgroundColor: primaryCol }]}>
                        <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.uncheckCircle,
                          { borderColor: borderCol },
                        ]}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  subtitle: {
    fontSize: 13.5,
    fontWeight: '400',
    marginBottom: 16,
    lineHeight: 19,
  },
  listWrap: {
    gap: 10,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    gap: 13,
  },
  codeBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeBadgeText: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  langInfo: {
    flex: 1,
  },
  langNativeName: {
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  langEnglishName: {
    fontSize: 12.5,
    marginTop: 2,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uncheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
  },
});

export default LanguageSwitcherModal;
