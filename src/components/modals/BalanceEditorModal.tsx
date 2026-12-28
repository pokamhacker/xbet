import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../stores/themeStore';
import { getHeaderBgColor } from '../../theme/themes';
import { useSyncModalTopSafeArea } from '../../utils/systemTopBar';
import { useResponsive } from '../../utils/responsive';

export type BalanceEditMode = 'add' | 'subtract' | 'set';

export interface BalanceEditorModalProps {
  visible: boolean;
  currentBalance: number;
  initialMode?: BalanceEditMode;
  onClose: () => void;
  onAdd: (amount: number) => void;
  onSubtract: (amount: number) => void;
  onSetBalance: (amount: number) => void;
}

const QUICK_AMOUNTS = [1000, 5000, 25000, 50000, 100000, 500000];

function formatMoney(value: number): string {
  const num = Number.isFinite(value) ? Math.max(0, Math.round(value * 100) / 100) : 0;
  const [intPart, decPart] = num.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (!decPart || decPart === '00') return `${formattedInt} ₣`;
  return `${formattedInt}.${decPart.replace(/0+$/, '')} ₣`;
}

function parseAmountInput(raw: string): number {
  const cleaned = String(raw || '')
    .replace(/\s+/g, '')
    .replace(',', '.')
    .replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const val = parseFloat(normalized);
  return Number.isFinite(val) ? val : NaN;
}

export const BalanceEditorModal: React.FC<BalanceEditorModalProps> = ({
  visible,
  currentBalance,
  initialMode = 'add',
  onClose,
  onAdd,
  onSubtract,
  onSetBalance,
}) => {
  const { currentTheme } = useThemeStore();
  const { modalSheetStyle, bottomSafeInset } = useResponsive();
  const isDark = Boolean(currentTheme?.isDark);
  const headerBg = getHeaderBgColor(currentTheme);
  useSyncModalTopSafeArea(visible, headerBg, isDark ? 0.56 : 0.44);

  const [mode, setMode] = useState<BalanceEditMode>(initialMode);
  const [amountInput, setAmountInput] = useState<string>('50000');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setError(null);
      if (initialMode === 'set') {
        const rounded = Math.round((Number(currentBalance) || 0) * 100) / 100;
        setAmountInput(String(rounded));
      } else {
        setAmountInput(initialMode === 'subtract' ? '10000' : '50000');
      }
    }
  }, [visible, initialMode, currentBalance]);

  const parsedValue = parseAmountInput(amountInput);
  const isValidNum = Number.isFinite(parsedValue) && (mode === 'set' ? parsedValue >= 0 : parsedValue > 0);
  const safeCurrent = Math.max(0, Number(currentBalance) || 0);

  const previewBalance = (() => {
    if (!isValidNum) return safeCurrent;
    if (mode === 'add') return Math.round((safeCurrent + parsedValue) * 100) / 100;
    if (mode === 'subtract') return Math.round(Math.max(0, safeCurrent - parsedValue) * 100) / 100;
    return Math.round(Math.max(0, parsedValue) * 100) / 100;
  })();

  const handleModeSwitch = (nextMode: BalanceEditMode) => {
    setMode(nextMode);
    setError(null);
    if (nextMode === 'set') {
      const rounded = Math.round(safeCurrent * 100) / 100;
      setAmountInput(String(rounded));
    } else if (nextMode === 'subtract') {
      setAmountInput(safeCurrent >= 10000 ? '10000' : String(Math.floor(safeCurrent)));
    } else {
      setAmountInput('50000');
    }
  };

  const handleConfirm = () => {
    if (mode === 'set') {
      if (!Number.isFinite(parsedValue) || parsedValue < 0) {
        setError('Veuillez saisir un montant valide (≥ 0 ₣).');
        return;
      }
      onSetBalance(Math.round(parsedValue * 100) / 100);
      onClose();
      return;
    }

    if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
      setError('Veuillez saisir un montant supérieur à 0 ₣.');
      return;
    }

    if (mode === 'subtract') {
      if (safeCurrent <= 0) {
        setError('Votre solde est déjà à 0 ₣.');
        return;
      }
      const deduct = Math.min(parsedValue, safeCurrent);
      onSubtract(Math.round(deduct * 100) / 100);
      onClose();
      return;
    }

    onAdd(Math.round(parsedValue * 100) / 100);
    onClose();
  };

  const cardBg = currentTheme?.cardBackground || (isDark ? '#223244' : '#FFFFFF');
  const surfaceBg = isDark ? 'rgba(255,255,255,0.06)' : '#F0F4F9';
  const borderColor = currentTheme?.border || (isDark ? '#2D3E52' : '#E2E8F0');
  const textPrimary = currentTheme?.textPrimary || (isDark ? '#FFFFFF' : '#0B2C4D');
  const textSecondary = currentTheme?.textSecondary || (isDark ? '#8FA4BA' : '#5E758C');
  const primaryBlue = currentTheme?.primary || '#4381C5';
  const addGreen = currentTheme?.status?.paye || '#47B15D';
  const subRed = currentTheme?.status?.perdu || '#E52535';

  const activeAccent =
    mode === 'add' ? addGreen : mode === 'subtract' ? subRed : primaryBlue;

  const confirmLabel =
    mode === 'add'
      ? `Ajouter ${isValidNum ? formatMoney(parsedValue) : ''}`.trim()
      : mode === 'subtract'
        ? `Réduire de ${isValidNum ? formatMoney(Math.min(parsedValue, safeCurrent)) : ''}`.trim()
        : `Définir à ${isValidNum ? formatMoney(parsedValue) : ''}`.trim();

  if (!visible) return null;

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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={[
            styles.backdrop,
            { backgroundColor: isDark ? 'rgba(4, 10, 18, 0.58)' : 'rgba(0, 0, 0, 0.44)' },
          ]}
          onPress={onClose}
        >
          <Pressable
            style={[
              styles.sheet,
              modalSheetStyle,
              {
                backgroundColor: cardBg,
                paddingBottom: Math.max(20, bottomSafeInset + 14),
              },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.handleWrap}>
              <View
                style={[
                  styles.handle,
                  { backgroundColor: isDark ? '#3D5066' : '#CBD5E1' },
                ]}
              />
            </View>

            <View style={styles.headerRow}>
              <Text style={[styles.title, { color: textPrimary }]}>
                Modifier le solde
              </Text>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: surfaceBg }]}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={18} color={textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Sélecteur 3 modes : Ajouter / Réduire / Solde exact */}
            <View style={[styles.modeTabsWrap, { backgroundColor: surfaceBg }]}>
              <TouchableOpacity
                style={[
                  styles.modeTab,
                  mode === 'add' && { backgroundColor: addGreen },
                ]}
                activeOpacity={0.82}
                onPress={() => handleModeSwitch('add')}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={15}
                  color={mode === 'add' ? '#FFFFFF' : addGreen}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    { color: mode === 'add' ? '#FFFFFF' : textPrimary },
                  ]}
                >
                  Ajouter
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeTab,
                  mode === 'subtract' && { backgroundColor: subRed },
                ]}
                activeOpacity={0.82}
                onPress={() => handleModeSwitch('subtract')}
              >
                <Ionicons
                  name="remove-circle-outline"
                  size={15}
                  color={mode === 'subtract' ? '#FFFFFF' : subRed}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    { color: mode === 'subtract' ? '#FFFFFF' : textPrimary },
                  ]}
                >
                  Réduire
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeTab,
                  mode === 'set' && { backgroundColor: primaryBlue },
                ]}
                activeOpacity={0.82}
                onPress={() => handleModeSwitch('set')}
              >
                <Ionicons
                  name="create-outline"
                  size={15}
                  color={mode === 'set' ? '#FFFFFF' : primaryBlue}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    { color: mode === 'set' ? '#FFFFFF' : textPrimary },
                  ]}
                >
                  Fixer
                </Text>
              </TouchableOpacity>
            </View>

            {/* Aperçu avant / après */}
            <View style={[styles.previewCard, { backgroundColor: surfaceBg, borderColor }]}>
              <View style={styles.previewCol}>
                <Text style={[styles.previewLabel, { color: textSecondary }]}>
                  Solde actuel
                </Text>
                <Text style={[styles.previewVal, { color: textPrimary }]} numberOfLines={1}>
                  {formatMoney(safeCurrent)}
                </Text>
              </View>
              <Ionicons name="arrow-forward" size={16} color={textSecondary} />
              <View style={[styles.previewCol, { alignItems: 'flex-end' }]}>
                <Text style={[styles.previewLabel, { color: textSecondary }]}>
                  Nouveau solde
                </Text>
                <Text style={[styles.previewVal, { color: activeAccent }]} numberOfLines={1}>
                  {formatMoney(previewBalance)}
                </Text>
              </View>
            </View>

            {/* Champ de saisie */}
            <Text style={[styles.inputLabel, { color: textSecondary }]}>
              {mode === 'add'
                ? 'Montant à ajouter (₣)'
                : mode === 'subtract'
                  ? 'Montant à retirer / réduire (₣)'
                  : 'Nouveau solde exact (₣)'}
            </Text>
            <View
              style={[
                styles.inputBox,
                {
                  backgroundColor: surfaceBg,
                  borderColor: error ? subRed : activeAccent,
                },
              ]}
            >
              <Text style={[styles.inputPrefix, { color: activeAccent }]}>
                {mode === 'add' ? '+' : mode === 'subtract' ? '−' : '='}
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  { color: textPrimary },
                  Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
                ]}
                value={amountInput}
                onChangeText={(txt) => {
                  setAmountInput(txt.replace(/[^0-9.,]/g, ''));
                  setError(null);
                }}
                keyboardType="decimal-pad"
                inputMode="decimal"
                placeholder="Ex: 50000"
                placeholderTextColor={textSecondary}
                returnKeyType="done"
                onSubmitEditing={handleConfirm}
              />
              <Text style={[styles.inputSuffix, { color: textSecondary }]}>₣</Text>
            </View>

            {/* Raccourcis montants */}
            <View style={styles.quickGrid}>
              {QUICK_AMOUNTS.map((preset) => {
                const active = amountInput === String(preset);
                return (
                  <TouchableOpacity
                    key={preset}
                    activeOpacity={0.78}
                    onPress={() => {
                      setAmountInput(String(preset));
                      setError(null);
                    }}
                    style={[
                      styles.quickChip,
                      {
                        backgroundColor: active ? activeAccent : surfaceBg,
                        borderColor: active ? activeAccent : borderColor,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.quickChipText,
                        { color: active ? '#FFFFFF' : textPrimary },
                      ]}
                    >
                      {mode === 'add' ? '+' : mode === 'subtract' ? '−' : ''}
                      {preset.toLocaleString('fr-FR')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Raccourcis rapides de réduction (50% / Tout mettre à 0) */}
            {mode === 'subtract' && safeCurrent > 0 && (
              <View style={styles.extraSubtractRow}>
                <TouchableOpacity
                  style={[styles.extraChip, { borderColor, backgroundColor: surfaceBg }]}
                  onPress={() => {
                    setAmountInput(String(Math.floor(safeCurrent / 2)));
                    setError(null);
                  }}
                >
                  <Text style={[styles.extraChipText, { color: subRed }]}>−50 %</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.extraChip, { borderColor, backgroundColor: surfaceBg }]}
                  onPress={() => {
                    setAmountInput(String(Math.round(safeCurrent * 100) / 100));
                    setError(null);
                  }}
                >
                  <Text style={[styles.extraChipText, { color: subRed }]}>
                    Tout retirer (0 ₣)
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {error ? (
              <Text style={[styles.errorText, { color: subRed }]}>{error}</Text>
            ) : null}

            {/* Boutons Annuler / Valider */}
            <View style={styles.footerRow}>
              <TouchableOpacity
                style={[styles.cancelBtn, { backgroundColor: surfaceBg }]}
                activeOpacity={0.8}
                onPress={onClose}
              >
                <Text style={[styles.cancelBtnText, { color: textSecondary }]}>
                  Annuler
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, { backgroundColor: activeAccent }]}
                activeOpacity={0.85}
                onPress={handleConfirm}
              >
                <Text style={styles.confirmBtnText} numberOfLines={1}>
                  {confirmLabel}
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  handleWrap: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 14,
  },
  title: {
    fontSize: 17.5,
    fontWeight: '700',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabsWrap: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 6,
    marginBottom: 14,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 9,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
    gap: 8,
  },
  previewCol: {
    flex: 1,
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2,
  },
  previewVal: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
  },
  inputPrefix: {
    fontSize: 19,
    fontWeight: '800',
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    paddingVertical: 0,
  },
  inputSuffix: {
    fontSize: 15,
    fontWeight: '700',
    marginLeft: 8,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  quickChip: {
    width: '31.3%',
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  extraSubtractRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  extraChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extraChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 10,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 0.9,
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  confirmBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

export default BalanceEditorModal;
