import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
  Animated,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { useThemeStore } from '../../store/themeStore';
import { getHeaderBgColor } from '../../theme/themes';
import { isIOSWeb, useSyncModalTopSafeArea } from '../../utils/systemTopBar';
import { useCouponStore } from '../../store/couponStore';
import { useResponsive } from '../../utils/responsive';
import { useTranslation } from '../../store/languageStore';
import {
  isOneXBetTheme,
  getOneXBetCouponPalette,
  ONEXBET_FONT_FAMILY,
  triggerLightHaptic,
  triggerSuccessHaptic,
} from './oneXBetCouponTheme';

interface LoadCouponModalProps {
  visible: boolean;
  onClose: () => void;
  onLoadCoupon: (
    code: string
  ) =>
    | Promise<{ success: boolean; message?: string } | void>
    | { success: boolean; message?: string }
    | void;
}

const AZERTY_ROW_1 = ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'];
const AZERTY_ROW_2 = ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'];
const AZERTY_ROW_3 = ['W', 'X', 'C', 'V', 'B', 'N', "'"];

const NUMERIC_ROW_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const NUMERIC_ROW_2 = ['-', '/', ':', ';', '(', ')', '€', '&', '@', '"'];
const NUMERIC_ROW_3 = ['.', ',', '?', '!', "'"];

export const LoadCouponModal: React.FC<LoadCouponModalProps> = ({
  visible,
  onClose,
  onLoadCoupon,
}) => {
  const { currentTheme, currentBrand } = useThemeStore();
  const { t } = useTranslation();
  const { modalSheetStyle, bottomSafeInset, isShortPhone } = useResponsive();
  const lastSavedCode = useCouponStore((state) => state.lastSavedCode);
  const isOneXBet = isOneXBetTheme(currentTheme, currentBrand);
  const isDark = currentTheme.isDark;
  const isMelbet = currentTheme.name.toLowerCase().includes('melbet');
  const useInlineIOSKeyboard = Platform.OS === 'web' && isIOSWeb();
  const inputRef = useRef<any>(null);

  useSyncModalTopSafeArea(
    visible,
    getHeaderBgColor(currentTheme),
    currentTheme?.isDark ? 0.56 : 0.44
  );

  const [code, setCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showPasteBubble, setShowPasteBubble] = useState(false);
  const [isUpperCase, setIsUpperCase] = useState(true);
  const [isNumericMode, setIsNumericMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Curseur clignotant natif
  const cursorOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      setCode('');
      setErrorMessage('');
      setShowPasteBubble(false);
      setIsUpperCase(true);
      setIsNumericMode(false);
      return;
    }

    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, {
          toValue: 0,
          duration: 480,
          useNativeDriver: true,
        }),
        Animated.timing(cursorOpacity, {
          toValue: 1,
          duration: 480,
          useNativeDriver: true,
        }),
      ])
    );
    blink.start();
    return () => blink.stop();
  }, [visible, cursorOpacity]);

  // Couleurs calibrées multi-thèmes (Melbet & 1xBet)
  const accentColor = isMelbet
    ? '#E58E26'
    : currentTheme.colors.primary || '#228BE6';

  const activeBtnBg = isMelbet
    ? '#C87D20'
    : currentTheme.colors.primary || '#228BE6';

  const sheetBg = isMelbet
    ? isDark
      ? '#262B31'
      : '#FFFFFF'
    : isDark
      ? currentTheme.colors.cardBackground || '#1E2733'
      : '#FFFFFF';

  const disabledBtnBg = isDark ? '#323840' : '#E2E8F0';
  const disabledBtnText = isDark ? '#6E7781' : '#94A3B8';
  const titleColor = isDark ? '#FFFFFF' : '#111827';
  const handleColor = isDark ? '#525862' : '#CBD5E1';

  const hasCode = code.trim().length > 0;

  const handleKeyPress = (char: string) => {
    setErrorMessage('');
    setShowPasteBubble(false);
    const formattedChar = isNumericMode
      ? char
      : isUpperCase
        ? char.toUpperCase()
        : char.toLowerCase();
    const next = (code + formattedChar).toUpperCase();
    setCode(next);
    if (isUpperCase && next.length === 1) {
      setIsUpperCase(false);
    }
  };

  const handleBackspace = () => {
    setErrorMessage('');
    setShowPasteBubble(false);
    const next = code.slice(0, -1);
    setCode(next);
    if (next.length === 0) {
      setIsUpperCase(true);
    }
  };

  const handlePasteAction = async () => {
    setErrorMessage('');
    let clipText = '';
    try {
      const raw = await Clipboard.getStringAsync();
      if (raw && raw.trim()) {
        clipText = raw.trim().toUpperCase();
      }
    } catch {
      // Presse-papiers navigateur restreint -> fallback vers lastSavedCode
    }
    const finalCode = clipText || lastSavedCode || '6R4N6';
    setCode(finalCode);
    setShowPasteBubble(false);
    setIsUpperCase(false);
  };

  const handleSubmit = async () => {
    if (isLoading) return;
    const trimmed = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!trimmed) {
      setErrorMessage(t('coupon.codeRequired'));
      return;
    }
    if (trimmed.length < 3) {
      setErrorMessage(t('coupon.codeMinLength'));
      return;
    }
    setShowPasteBubble(false);
    setErrorMessage('');
    setIsLoading(true);
    triggerLightHaptic();
    try {
      const res = await Promise.resolve(onLoadCoupon(trimmed));
      if (res && !res.success) {
        setErrorMessage(res.message || t('coupon.codeNotFound'));
      } else {
        triggerSuccessHaptic();
      }
    } catch {
      setErrorMessage(t('coupon.codeNotFound'));
    } finally {
      setIsLoading(false);
    }
  };

  // Support clavier physique (Bluetooth / Desktop) lorsque le clavier intégré iOS est actif
  useEffect(() => {
    if (!visible || !useInlineIOSKeyboard || Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        setCode((prev) => prev.slice(0, -1));
        setErrorMessage('');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key.length === 1 && /^[a-zA-Z0-9]$/.test(e.key)) {
        setCode((prev) => (prev + e.key.toUpperCase()).slice(0, 16));
        setErrorMessage('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, useInlineIOSKeyboard, code]);

  // Focus différé sur Desktop / Native uniquement (évite le scroll iOS pendant l'animation slide)
  useEffect(() => {
    if (!visible || useInlineIOSKeyboard) return;
    const tId = setTimeout(() => {
      inputRef.current?.focus();
    }, 180);
    return () => clearTimeout(tId);
  }, [visible, useInlineIOSKeyboard]);

  // =========================================================================
  // DESIGN 1xBET EXCLUSIF : Fidèle à la Vidéo 00:10 - 00:13
  // (Bottom sheet blanc/sombre épuré, champ souligné bleu, bouton Télécharger,
  //  sans barre Safari "^ v ✓", sans espace blanc parasite et sans scroll fond)
  // =========================================================================
  if (isOneXBet) {
    const palette = getOneXBetCouponPalette(currentTheme);
    const disabledBg = palette.disabledBtnBg;
    const disabledText = palette.disabledBtnText;
    const row1 = isNumericMode ? NUMERIC_ROW_1 : AZERTY_ROW_1;
    const row2 = isNumericMode ? NUMERIC_ROW_2 : AZERTY_ROW_2;
    const row3 = isNumericMode ? NUMERIC_ROW_3 : AZERTY_ROW_3;

    // Palette clavier iOS natif (clair sur thème clair, sombre sur thème sombre/noir)
    const kbBg = palette.isDark ? '#1C1C1E' : '#D2D6DC';
    const kbKeyBg = palette.isDark ? '#48484A' : '#FFFFFF';
    const kbSysKeyBg = palette.isDark ? '#2C2C2E' : '#AEB5BF';
    const kbKeyText = palette.isDark ? '#FFFFFF' : '#111827';
    const kbShiftActiveBg = palette.isDark ? '#FFFFFF' : '#FFFFFF';
    const kbShiftActiveIcon = '#111827';
    const kbBottomPad = Math.max(8, bottomSafeInset);

    if (useInlineIOSKeyboard) {
      return (
        <Modal
          visible={visible}
          transparent
          animationType="slide"
          onRequestClose={onClose}
          statusBarTranslucent
        >
          <Pressable
            style={[oneXLoadStyles.backdrop, { backgroundColor: palette.backdrop }]}
            onPress={onClose}
          >
            <Pressable
              style={[{ width: '100%' }, modalSheetStyle]}
              onPress={(e) => e.stopPropagation()}
            >
              {/* Carte Charger le coupon de pari collée directement au-dessus du clavier */}
              <View
                style={[
                  oneXLoadStyles.sheetCard,
                  {
                    backgroundColor: palette.sheetBodyBg,
                    paddingTop: isShortPhone ? 16 : 20,
                    paddingBottom: 14,
                  },
                ]}
              >
                <Text style={[oneXLoadStyles.title, { color: palette.textPrimary }]}>
                  {t('coupon.loadTitle')}
                </Text>

                <Text
                  style={[
                    oneXLoadStyles.label,
                    { color: palette.isDark ? palette.primaryBlue : palette.textSecondary },
                  ]}
                >
                  {t('coupon.loadPrompt')}
                </Text>

                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => setShowPasteBubble((prev) => !prev)}
                  style={[
                    oneXLoadStyles.underlineInputWrap,
                    oneXLoadStyles.inlineInputRow,
                    {
                      borderBottomColor: errorMessage
                        ? palette.accentRed
                        : palette.primaryBlue,
                    },
                  ]}
                >
                  <View style={oneXLoadStyles.inlineInputTextWrap}>
                    <Text
                      style={[oneXLoadStyles.underlineInput, { color: palette.textPrimary }]}
                      numberOfLines={1}
                    >
                      {code}
                    </Text>
                    <Animated.View
                      style={[
                        oneXLoadStyles.blinkingBlueCursor,
                        { backgroundColor: palette.primaryBlue, opacity: cursorOpacity },
                      ]}
                    />
                  </View>

                  {hasCode ? (
                    <TouchableOpacity
                      onPress={() => {
                        setCode('');
                        setErrorMessage('');
                        setIsUpperCase(true);
                      }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      style={oneXLoadStyles.inlineActionBtn}
                    >
                      <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M6 6L18 18M18 6L6 18"
                          stroke={palette.textSecondary}
                          strokeWidth={2.2}
                          strokeLinecap="round"
                        />
                      </Svg>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={handlePasteAction}
                      activeOpacity={0.75}
                      style={[
                        oneXLoadStyles.pasteInlinePill,
                        { backgroundColor: palette.softBlueBg },
                      ]}
                    >
                      <Text
                        style={[
                          oneXLoadStyles.pasteInlinePillText,
                          { color: palette.primaryBlue },
                        ]}
                      >
                        Coller
                      </Text>
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>

                {errorMessage ? (
                  <Text style={[oneXLoadStyles.errorText, { color: palette.accentRed }]}>
                    {errorMessage}
                  </Text>
                ) : null}

                <TouchableOpacity
                  activeOpacity={hasCode ? 0.85 : 1}
                  disabled={!hasCode || isLoading}
                  onPress={handleSubmit}
                  style={[
                    oneXLoadStyles.submitButton,
                    {
                      marginTop: 18,
                      backgroundColor: hasCode ? palette.primaryBlue : disabledBg,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Télécharger le coupon de pari"
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text
                      style={[
                        oneXLoadStyles.submitButtonText,
                        {
                          color: hasCode ? '#FFFFFF' : disabledText,
                          fontWeight: hasCode ? '600' : '500',
                        },
                      ]}
                    >
                      {t('coupon.download')}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Clavier iOS natif intégré (sans barre Safari "^ v ✓", sans espace blanc, sans scroll fond) */}
              <View
                style={[
                  oneXLoadStyles.inlineKbWrap,
                  { backgroundColor: kbBg, paddingBottom: kbBottomPad },
                ]}
              >
                {/* Rangée 1 */}
                <View style={oneXLoadStyles.kbRow}>
                  {row1.map((k) => {
                    const label = isNumericMode ? k : k.toUpperCase();
                    return (
                      <TouchableOpacity
                        key={k}
                        activeOpacity={0.6}
                        onPress={() => handleKeyPress(k)}
                        style={[oneXLoadStyles.kbKey, { backgroundColor: kbKeyBg }]}
                      >
                        <Text style={[oneXLoadStyles.kbKeyText, { color: kbKeyText }]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Rangée 2 */}
                <View style={oneXLoadStyles.kbRow}>
                  {row2.map((k) => {
                    const label = isNumericMode ? k : k.toUpperCase();
                    return (
                      <TouchableOpacity
                        key={k}
                        activeOpacity={0.6}
                        onPress={() => handleKeyPress(k)}
                        style={[oneXLoadStyles.kbKey, { backgroundColor: kbKeyBg }]}
                      >
                        <Text style={[oneXLoadStyles.kbKeyText, { color: kbKeyText }]}>
                          {label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Rangée 3 */}
                <View style={oneXLoadStyles.kbRow}>
                  <TouchableOpacity
                    activeOpacity={0.65}
                    onPress={() => setIsUpperCase((prev) => !prev)}
                    style={[
                      oneXLoadStyles.kbSysKey,
                      {
                        backgroundColor:
                          isUpperCase && !isNumericMode ? kbShiftActiveBg : kbSysKeyBg,
                      },
                    ]}
                  >
                    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M12 4L4 13H9V20H15V13H20L12 4Z"
                        fill={
                          isUpperCase && !isNumericMode ? kbShiftActiveIcon : kbKeyText
                        }
                        stroke={
                          isUpperCase && !isNumericMode ? kbShiftActiveIcon : kbKeyText
                        }
                        strokeWidth={1.6}
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </TouchableOpacity>

                  <View style={styles.row3LettersWrap}>
                    {row3.map((k) => {
                      const label = isNumericMode ? k : k.toUpperCase();
                      return (
                        <TouchableOpacity
                          key={k}
                          activeOpacity={0.6}
                          onPress={() => handleKeyPress(k)}
                          style={[oneXLoadStyles.kbKeyRow3, { backgroundColor: kbKeyBg }]}
                        >
                          <Text style={[oneXLoadStyles.kbKeyText, { color: kbKeyText }]}>
                            {label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.65}
                    onPress={handleBackspace}
                    style={[oneXLoadStyles.kbSysKey, { backgroundColor: kbSysKeyBg }]}
                  >
                    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M21 6H9L3 12L9 18H21C21.55 18 22 17.55 22 17V7C22 6.45 21.55 6 21 6Z"
                        stroke={kbKeyText}
                        strokeWidth={1.7}
                        strokeLinejoin="round"
                      />
                      <Path
                        d="M17 9.5L12 14.5M12 9.5L17 14.5"
                        stroke={kbKeyText}
                        strokeWidth={1.7}
                        strokeLinecap="round"
                      />
                    </Svg>
                  </TouchableOpacity>
                </View>

                {/* Rangée 4 : 123 | Coller | Espace | ✓ */}
                <View style={[oneXLoadStyles.kbRow, { marginBottom: 4 }]}>
                  <TouchableOpacity
                    activeOpacity={0.65}
                    onPress={() => setIsNumericMode((prev) => !prev)}
                    style={[oneXLoadStyles.kbModeKey, { backgroundColor: kbSysKeyBg }]}
                  >
                    <Text style={[oneXLoadStyles.kbModeText, { color: kbKeyText }]}>
                      {isNumericMode ? 'ABC' : '123'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.65}
                    onPress={handlePasteAction}
                    style={[oneXLoadStyles.kbSpaceKey, { backgroundColor: kbKeyBg }]}
                  >
                    <Text style={[oneXLoadStyles.kbSpaceText, { color: kbKeyText }]}>
                      {lastSavedCode ? `Coller (${lastSavedCode})` : 'Coller le code'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={handleSubmit}
                    style={[
                      oneXLoadStyles.kbDoneKey,
                      { backgroundColor: hasCode ? '#0A84FF' : kbSysKeyBg },
                    ]}
                  >
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M5 12.5L10 17.5L19 7.5"
                        stroke={hasCode ? '#FFFFFF' : kbKeyText}
                        strokeWidth={2.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </TouchableOpacity>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      );
    }

    const bottomPad = Math.max(isShortPhone ? 14 : 16, bottomSafeInset + 8);

    return (
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={onClose}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable
            style={[oneXLoadStyles.backdrop, { backgroundColor: palette.backdrop }]}
            onPress={onClose}
          >
            <Pressable
              style={[
                oneXLoadStyles.sheetCard,
                modalSheetStyle,
                { backgroundColor: palette.sheetBodyBg, paddingBottom: bottomPad },
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <Text style={[oneXLoadStyles.title, { color: palette.textPrimary }]}>
                {t('coupon.loadTitle')}
              </Text>

              <Text
                style={[
                  oneXLoadStyles.label,
                  { color: palette.isDark ? palette.primaryBlue : palette.textSecondary },
                ]}
              >
                {t('coupon.loadPrompt')}
              </Text>

              <View
                style={[
                  oneXLoadStyles.underlineInputWrap,
                  {
                    borderBottomColor: errorMessage
                      ? palette.accentRed
                      : palette.primaryBlue,
                  },
                ]}
              >
                <TextInput
                  ref={inputRef}
                  style={[
                    oneXLoadStyles.underlineInput,
                    { color: palette.textPrimary },
                    Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                  ]}
                  value={code}
                  onChangeText={(txt) => {
                    setCode(txt.toUpperCase().replace(/\s+/g, ''));
                    setErrorMessage('');
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  selectionColor={palette.primaryBlue}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                  accessibilityLabel="Saisissez le code du coupon de pari"
                />
              </View>

              {errorMessage ? (
                <Text style={[oneXLoadStyles.errorText, { color: palette.accentRed }]}>
                  {errorMessage}
                </Text>
              ) : null}

              <TouchableOpacity
                activeOpacity={hasCode ? 0.85 : 1}
                disabled={!hasCode || isLoading}
                onPress={handleSubmit}
                style={[
                  oneXLoadStyles.submitButton,
                  {
                    backgroundColor: hasCode ? palette.primaryBlue : disabledBg,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Télécharger le coupon de pari"
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text
                    style={[
                      oneXLoadStyles.submitButtonText,
                      {
                        color: hasCode ? '#FFFFFF' : disabledText,
                        fontWeight: hasCode ? '600' : '500',
                      },
                    ]}
                  >
                    {t('coupon.download')}
                  </Text>
                )}
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    );
  }

  const row1 = isNumericMode ? NUMERIC_ROW_1 : AZERTY_ROW_1;
  const row2 = isNumericMode ? NUMERIC_ROW_2 : AZERTY_ROW_2;
  const row3 = isNumericMode ? NUMERIC_ROW_3 : AZERTY_ROW_3;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.bottomStack, modalSheetStyle]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* ================================================================= */}
          {/* 1. PANNEAU "Charger le coupon de pari" ANCRÉ AU-DESSUS DU CLAVIER */}
          {/* ================================================================= */}
          <View style={[styles.sheetCard, { backgroundColor: sheetBg }]}>
            {/* Poignée supérieure centrée (width: 36, height: 4) */}
            <View style={styles.handleContainer}>
              <View style={[styles.handle, { backgroundColor: handleColor }]} />
            </View>

            {/* Titre centré en blanc gras (17px) */}
            <Text style={[styles.sheetTitle, { color: titleColor }]}>
              Charger le coupon de pari
            </Text>

            {/* Zone de saisie avec bulle contextuelle native "Coller | Remplir" */}
            <View style={styles.inputSection}>
              {showPasteBubble && (
                <View style={styles.pasteBubbleWrapper}>
                  <View style={styles.pasteBubble}>
                    <TouchableOpacity
                      style={styles.pasteBubbleBtn}
                      activeOpacity={0.75}
                      onPress={handlePasteAction}
                    >
                      <Text style={styles.pasteBubbleText}>Coller</Text>
                    </TouchableOpacity>
                    <View style={styles.pasteBubbleDivider} />
                    <TouchableOpacity
                      style={styles.pasteBubbleBtn}
                      activeOpacity={0.75}
                      onPress={handlePasteAction}
                    >
                      <Svg
                        width={14}
                        height={14}
                        viewBox="0 0 24 24"
                        fill="none"
                        style={{ marginRight: 5 }}
                      >
                        <Rect
                          x="4"
                          y="4"
                          width="12"
                          height="16"
                          rx="2"
                          stroke="#FFFFFF"
                          strokeWidth={1.8}
                        />
                        <Path
                          d="M7 9H13M7 13H11"
                          stroke="#FFFFFF"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                        />
                        <Path
                          d="M15 15L20 20M18 14L20.5 16.5"
                          stroke="#FFFFFF"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                        />
                      </Svg>
                      <Text style={styles.pasteBubbleText}>Remplir</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.pasteBubbleArrow} />
                </View>
              )}

              {/* Label en couleur d'accent */}
              <Text style={[styles.inputLabel, { color: accentColor }]}>
                Saisissez le code du coupon de pari
              </Text>

              {/* Champ de saisie sans clavier Web (zéro barre < ^ v ✓) */}
              <Pressable
                style={[
                  styles.customInputRow,
                  { borderBottomColor: accentColor },
                ]}
                onPress={() => setShowPasteBubble((prev) => !prev)}
              >
                <Text style={[styles.inputValueText, { color: titleColor }]}>
                  {code}
                </Text>
                <Animated.View
                  style={[
                    styles.blinkingCursor,
                    {
                      backgroundColor: accentColor,
                      opacity: cursorOpacity,
                    },
                  ]}
                />
              </Pressable>

              {errorMessage ? (
                <Text style={styles.errorText}>{errorMessage}</Text>
              ) : null}
            </View>

            {/* Bouton "Télécharger" TOUJOURS VISIBLE juste au-dessus du clavier */}
            <TouchableOpacity
              activeOpacity={hasCode ? 0.85 : 1}
              disabled={!hasCode}
              onPress={handleSubmit}
              style={[
                styles.downloadButton,
                {
                  backgroundColor: hasCode ? activeBtnBg : disabledBtnBg,
                },
              ]}
            >
              <Text
                style={[
                  styles.downloadButtonText,
                  {
                    color: hasCode ? '#FFFFFF' : disabledBtnText,
                  },
                ]}
              >
                Télécharger
              </Text>
            </TouchableOpacity>
          </View>

          {/* ================================================================= */}
          {/* 2. CLAVIER SOMBRE NATIF iOS AZERTY INTÉGRÉ (#1C1C1E)              */}
          {/* ================================================================= */}
          <View style={styles.keyboardContainer}>
            {/* Barre supérieure de suggestions à 3 colonnes */}
            <View style={styles.suggestionBar}>
              <TouchableOpacity
                style={styles.suggestionSlot}
                activeOpacity={0.7}
                onPress={handlePasteAction}
              >
                {code.length === 0 && lastSavedCode ? (
                  <Text style={styles.suggestionHintText}>{lastSavedCode}</Text>
                ) : null}
              </TouchableOpacity>
              <View style={styles.suggestionDivider} />
              <TouchableOpacity
                style={styles.suggestionSlot}
                activeOpacity={0.7}
                onPress={handlePasteAction}
              />
              <View style={styles.suggestionDivider} />
              <TouchableOpacity
                style={styles.suggestionSlot}
                activeOpacity={0.7}
              />
            </View>

            {/* Rangée 1 : A Z E R T Y U I O P */}
            <View style={styles.kbRow}>
              {row1.map((k) => {
                const displayKey = isNumericMode
                  ? k
                  : isUpperCase
                    ? k.toUpperCase()
                    : k.toLowerCase();
                return (
                  <TouchableOpacity
                    key={k}
                    activeOpacity={0.65}
                    onPress={() => handleKeyPress(k)}
                    style={styles.letterKey}
                  >
                    <Text style={styles.letterKeyText}>{displayKey}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Rangée 2 : Q S D F G H J K L M */}
            <View style={styles.kbRow}>
              {row2.map((k) => {
                const displayKey = isNumericMode
                  ? k
                  : isUpperCase
                    ? k.toUpperCase()
                    : k.toLowerCase();
                return (
                  <TouchableOpacity
                    key={k}
                    activeOpacity={0.65}
                    onPress={() => handleKeyPress(k)}
                    style={styles.letterKey}
                  >
                    <Text style={styles.letterKeyText}>{displayKey}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Rangée 3 : ⇧ | W X C V B N ' | ⌫ */}
            <View style={styles.kbRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsUpperCase((prev) => !prev)}
                style={[
                  styles.systemKeyWide,
                  isUpperCase && !isNumericMode && styles.shiftActiveKey,
                ]}
              >
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 4L4 13H9V20H15V13H20L12 4Z"
                    fill={
                      isUpperCase && !isNumericMode ? '#1C1C1E' : '#FFFFFF'
                    }
                    stroke={
                      isUpperCase && !isNumericMode ? '#1C1C1E' : '#FFFFFF'
                    }
                    strokeWidth={1.6}
                    strokeLinejoin="round"
                  />
                </Svg>
              </TouchableOpacity>

              <View style={styles.row3LettersWrap}>
                {row3.map((k) => {
                  const displayKey = isNumericMode
                    ? k
                    : isUpperCase
                      ? k.toUpperCase()
                      : k.toLowerCase();
                  return (
                    <TouchableOpacity
                      key={k}
                      activeOpacity={0.65}
                      onPress={() => handleKeyPress(k)}
                      style={styles.letterKeyRow3}
                    >
                      <Text style={styles.letterKeyText}>{displayKey}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleBackspace}
                style={styles.systemKeyWide}
              >
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M21 6H9L3 12L9 18H21C21.55 18 22 17.55 22 17V7C22 6.45 21.55 6 21 6Z"
                    stroke="#FFFFFF"
                    strokeWidth={1.7}
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M17 9.5L12 14.5M12 9.5L17 14.5"
                    stroke="#FFFFFF"
                    strokeWidth={1.7}
                    strokeLinecap="round"
                  />
                </Svg>
              </TouchableOpacity>
            </View>

            {/* Rangée 4 : 123 | 😊 | [espace FR] | ↵ */}
            <View style={styles.kbRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsNumericMode((prev) => !prev)}
                style={styles.modeKey123}
              >
                <Text style={styles.modeKeyText}>
                  {isNumericMode ? 'ABC' : '123'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.emojiKey}
              >
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="#FFFFFF"
                    strokeWidth={1.7}
                  />
                  <Circle cx="9" cy="10" r="1.2" fill="#FFFFFF" />
                  <Circle cx="15" cy="10" r="1.2" fill="#FFFFFF" />
                  <Path
                    d="M8.5 14.5C9.4 16 10.6 16.7 12 16.7C13.4 16.7 14.6 16 15.5 14.5"
                    stroke="#FFFFFF"
                    strokeWidth={1.7}
                    strokeLinecap="round"
                  />
                </Svg>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => handleKeyPress(' ')}
                style={styles.spaceKey}
              >
                <Text style={styles.spaceKeyText}>espace</Text>
                <Text style={styles.spaceFrBadge}>FR</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleSubmit}
                style={styles.returnKey}
              >
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M19 7V13C19 14.1 18.1 15 17 15H6M6 15L10 11M6 15L10 19"
                    stroke="#FFFFFF"
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </TouchableOpacity>
            </View>

            {/* Barre inférieure : Globe 🌐 à gauche, Micro 🎤 à droite, barre d'accueil iOS */}
            <View style={styles.kbBottomFooter}>
              <View style={styles.kbFooterIconsRow}>
                <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                  <Circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="#8E8E93"
                    strokeWidth={1.6}
                  />
                  <Path
                    d="M3 12H21M12 3C14.5 5.8 15.8 8.8 15.8 12C15.8 15.2 14.5 18.2 12 21C9.5 18.2 8.2 15.2 8.2 12C8.2 8.8 9.5 5.8 12 3Z"
                    stroke="#8E8E93"
                    strokeWidth={1.5}
                  />
                </Svg>

                <Svg width={20} height={22} viewBox="0 0 24 24" fill="none">
                  <Rect
                    x="9"
                    y="3"
                    width="6"
                    height="11"
                    rx="3"
                    fill="#8E8E93"
                  />
                  <Path
                    d="M5 11C5 14.866 8.13401 18 12 18C15.866 18 19 14.866 19 11M12 18V21M9 21H15"
                    stroke="#8E8E93"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                  />
                </Svg>
              </View>

              <View style={styles.homeIndicatorBar} />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'flex-end',
  },
  bottomStack: {
    width: '100%',
  },
  sheetCard: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  handleContainer: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 8,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 18,
  },
  inputSection: {
    position: 'relative',
    width: '100%',
  },
  pasteBubbleWrapper: {
    position: 'absolute',
    top: -42,
    left: 0,
    zIndex: 30,
    alignItems: 'flex-start',
  },
  pasteBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2C2C2E',
    borderRadius: 18,
    paddingHorizontal: 6,
    height: 36,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  pasteBubbleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: '100%',
  },
  pasteBubbleText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  pasteBubbleDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  pasteBubbleArrow: {
    width: 10,
    height: 10,
    backgroundColor: '#2C2C2E',
    transform: [{ rotate: '45deg' }],
    marginLeft: 28,
    marginTop: -5,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '400',
    marginBottom: 6,
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 34,
    paddingBottom: 6,
    borderBottomWidth: 1.5,
  },
  inputValueText: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  blinkingCursor: {
    width: 2,
    height: 20,
    borderRadius: 1,
    marginLeft: 1,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 12,
    marginTop: 6,
  },
  downloadButton: {
    marginTop: 16,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadButtonText: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  // Clavier Sombre Natif iOS AZERTY
  keyboardContainer: {
    backgroundColor: '#1C1C1E',
    paddingTop: 4,
    paddingHorizontal: 4,
    paddingBottom: 6,
  },
  suggestionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    marginBottom: 6,
    paddingHorizontal: 8,
  },
  suggestionSlot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionHintText: {
    color: '#98989F',
    fontSize: 14,
    fontWeight: '500',
  },
  suggestionDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#3A3A3C',
  },
  kbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
    gap: 5,
    paddingHorizontal: 2,
  },
  letterKey: {
    flex: 1,
    height: 41,
    backgroundColor: '#48484A',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.45,
    shadowRadius: 0.5,
    elevation: 2,
  },
  row3LettersWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 4,
  },
  letterKeyRow3: {
    flex: 1,
    height: 41,
    backgroundColor: '#48484A',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.45,
    shadowRadius: 0.5,
    elevation: 2,
  },
  letterKeyText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '400',
  },
  systemKeyWide: {
    width: 42,
    height: 41,
    backgroundColor: '#2C2C2E',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.45,
    shadowRadius: 0.5,
    elevation: 2,
  },
  shiftActiveKey: {
    backgroundColor: '#D1D1D6',
  },
  modeKey123: {
    width: 44,
    height: 41,
    backgroundColor: '#2C2C2E',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeKeyText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '500',
  },
  emojiKey: {
    width: 42,
    height: 41,
    backgroundColor: '#2C2C2E',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spaceKey: {
    flex: 1,
    height: 41,
    backgroundColor: '#48484A',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  spaceKeyText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '400',
  },
  spaceFrBadge: {
    position: 'absolute',
    right: 7,
    bottom: 4,
    color: '#98989F',
    fontSize: 9.5,
    fontWeight: '600',
  },
  returnKey: {
    width: 82,
    height: 41,
    backgroundColor: '#2C2C2E',
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kbBottomFooter: {
    paddingTop: 6,
    paddingHorizontal: 18,
  },
  kbFooterIconsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  homeIndicatorBar: {
    alignSelf: 'center',
    width: 134,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFFFFF',
  },
});

const oneXLoadStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    zIndex: 99999,
  },
  sheetCard: {
    width: '100%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 14,
  },
  title: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 18.5,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 16,
    letterSpacing: -0.2,
  },
  label: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13,
    fontWeight: '400',
    marginBottom: 4,
  },
  underlineInputWrap: {
    borderBottomWidth: 1.5,
    paddingTop: 4,
    paddingBottom: 6,
  },
  underlineInput: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 17,
    fontWeight: '400',
    letterSpacing: 0.3,
    paddingVertical: 2,
    paddingHorizontal: 0,
  },
  errorText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
  },
  submitButton: {
    marginTop: 24,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButtonText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 16,
  },
  inlineInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 34,
  },
  inlineInputTextWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  blinkingBlueCursor: {
    width: 2,
    height: 20,
    borderRadius: 1,
    marginLeft: 1,
  },
  inlineActionBtn: {
    padding: 4,
    marginLeft: 8,
  },
  pasteInlinePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 8,
  },
  pasteInlinePillText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 12.5,
    fontWeight: '600',
  },
  inlineKbWrap: {
    paddingTop: 8,
    paddingHorizontal: 4,
  },
  kbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 5,
    paddingHorizontal: 2,
  },
  kbKey: {
    flex: 1,
    height: 41,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 0.5,
    elevation: 1,
  },
  kbKeyRow3: {
    flex: 1,
    height: 41,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 0.5,
    elevation: 1,
  },
  kbKeyText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 19,
    fontWeight: '400',
  },
  kbSysKey: {
    width: 42,
    height: 41,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.16,
    shadowRadius: 0.5,
    elevation: 1,
  },
  kbModeKey: {
    width: 68,
    height: 41,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kbModeText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 15,
    fontWeight: '500',
  },
  kbSpaceKey: {
    flex: 1,
    height: 41,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  kbSpaceText: {
    fontFamily: ONEXBET_FONT_FAMILY,
    fontSize: 13.5,
    fontWeight: '500',
  },
  kbDoneKey: {
    width: 72,
    height: 41,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default LoadCouponModal;
