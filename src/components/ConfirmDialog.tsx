import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { SecondaryButton, SubmitButton } from '@/features/auth/AuthControls';
import { copy } from '@/lib/copy';
import { colors, darkColors, overlays } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type Props = {
  open: boolean;
  title: string;
  // Text is styled as the message.
  children?: ReactNode;
  // Without it, the dialog has one OK button, which runs onCancel.
  confirm?: string;
  // Delays the confirm action while the content is incomplete.
  confirmDisabled?: boolean;
  // For a confirm button that deletes something.
  danger?: boolean;
  tone?: 'light' | 'dark';
  onConfirm: () => void;
  // Also runs for the Android back button.
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  children,
  confirm,
  confirmDisabled = false,
  danger,
  tone = 'light',
  onConfirm,
  onCancel,
}: Props) {
  const reduced = useReducedMotion();
  const dark = tone === 'dark';
  return (
    <Modal
      testID="dialog"
      animationType={reduced ? 'none' : 'fade'}
      navigationBarTranslucent
      onRequestClose={onCancel}
      statusBarTranslucent
      transparent
      visible={open}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <View style={styles.backdrop}>
          <View accessibilityViewIsModal style={[styles.card, dark && styles.cardDark]}>
            <Text accessibilityRole="header" style={[styles.title, dark && styles.titleDark]}>
              {title}
            </Text>
            {children && (
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
                {typeof children === 'string' ? (
                  <Text style={[styles.body, dark && styles.bodyDark]}>{children}</Text>
                ) : (
                  children
                )}
              </ScrollView>
            )}
            <View style={styles.actions}>
              {confirm !== undefined && (
                <View style={styles.action}>
                  <SecondaryButton label={copy.dogPage.cancel} onPress={onCancel} tone={tone} />
                </View>
              )}
              <View style={styles.action}>
                <SubmitButton
                  busy={false}
                  disabled={confirmDisabled}
                  danger={danger && confirm !== undefined}
                  label={confirm ?? copy.dialog.ok}
                  onPress={confirm === undefined ? onCancel : onConfirm}
                  tone={tone}
                />
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: overlays.backdrop,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '100%',
    gap: 12,
    padding: 24,
    borderRadius: 32,
    backgroundColor: colors.surface,
  },
  cardDark: {
    backgroundColor: darkColors.surface,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  titleDark: {
    color: darkColors.text,
  },
  // Only as tall as the text, and scrolls when large text does not fit.
  scroll: {
    flexGrow: 0,
  },
  body: {
    ...typography.body,
    color: colors.textMuted,
  },
  bodyDark: {
    color: darkColors.textMuted,
  },
  // Large text puts the buttons under each other.
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
    paddingBottom: 5,
  },
  action: {
    flexGrow: 1,
  },
});
