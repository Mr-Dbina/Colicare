import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { SecondaryButton, SubmitButton } from '@/features/auth/AuthControls';
import { copy } from '@/lib/copy';
import { colors, overlays } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type Props = {
  open: boolean;
  title: string;
  // Text is styled as the message.
  children?: ReactNode;
  // Without it, the dialog has one OK button, which runs onCancel.
  confirm?: string;
  // For a confirm button that deletes something.
  danger?: boolean;
  onConfirm: () => void;
  // Also runs for the Android back button.
  onCancel: () => void;
};

export function ConfirmDialog({ open, title, children, confirm, danger, onConfirm, onCancel }: Props) {
  const reduced = useReducedMotion();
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
      <View style={styles.backdrop}>
        <View accessibilityViewIsModal style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          {children && (
            <ScrollView style={styles.scroll}>
              {typeof children === 'string' ? <Text style={styles.body}>{children}</Text> : children}
            </ScrollView>
          )}
          <View style={styles.actions}>
            {confirm !== undefined && (
              <View style={styles.action}>
                <SecondaryButton label={copy.dogPage.cancel} onPress={onCancel} />
              </View>
            )}
            <View style={styles.action}>
              <SubmitButton
                busy={false}
                danger={danger && confirm !== undefined}
                label={confirm ?? copy.dialog.ok}
                onPress={confirm === undefined ? onCancel : onConfirm}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  title: {
    ...typography.h2,
    color: colors.text,
  },
  // Only as tall as the text, and scrolls when large text does not fit.
  scroll: {
    flexGrow: 0,
  },
  body: {
    ...typography.body,
    color: colors.textMuted,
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
