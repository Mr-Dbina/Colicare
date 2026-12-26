import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LinkButton } from '@/features/auth/AuthControls';
import { copy } from '@/lib/copy';
import { colors, overlays } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type ActionProps = { name: string; selected?: boolean; onPress: () => void };

export function SheetAction({ name, selected, onPress }: ActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [sheetStyles.row, pressed && styles.pressed]}
    >
      <Text style={sheetStyles.name}>{name}</Text>
      {selected && <Ionicons name="checkmark" size={22} color={colors.text} />}
    </Pressable>
  );
}

type Props = { open: boolean; title: string; onClose: () => void; children: ReactNode };

export function BottomSheet({ open, title, onClose, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      animationType="fade"
      navigationBarTranslucent
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={open}
    >
      <View style={styles.backdrop}>
        {/* Screen readers use the Close button. */}
        <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <ScrollView>{children}</ScrollView>
          <LinkButton label={copy.add.close} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

export const sheetStyles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // With flexWrap, alignItems alone leaves the text at the top.
    alignContent: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  name: {
    ...typography.bodyStrong,
    color: colors.text,
  },
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: overlays.backdrop,
  },
  sheet: {
    maxHeight: '90%',
    paddingHorizontal: 20,
    paddingTop: 24,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    backgroundColor: colors.surface,
  },
  title: {
    ...typography.h2,
    marginBottom: 8,
    color: colors.text,
  },
  pressed: {
    backgroundColor: colors.surface2,
  },
});
