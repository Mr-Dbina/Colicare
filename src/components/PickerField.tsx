import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LinkButton } from '@/features/auth/AuthControls';
import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type Props = {
  label: string;
  // The chosen value, or the prompt while nothing is chosen.
  text: string;
  empty: boolean;
  icon: ComponentProps<typeof Ionicons>['name'];
  error?: string;
  onPress: () => void;
  // Shows the Clear link.
  onClear?: () => void;
};

// A form field that opens a picker instead of the keyboard.
export function PickerField({ label, text, empty, icon, error, onPress, onClear }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text }}
        accessibilityHint={error}
        onPress={onPress}
        style={[styles.box, error !== undefined && styles.invalid]}
      >
        <Text style={[styles.value, empty && styles.empty]}>{text}</Text>
        <Ionicons name={icon} size={20} color={colors.textMuted} />
      </Pressable>
      {error !== undefined && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      )}
      {onClear && <LinkButton label={copy.dateField.clear(label)} onPress={onClear} />}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: 12,
  },
  label: {
    ...typography.label,
    marginBottom: 6,
    marginHorizontal: 22,
    color: colors.text,
  },
  box: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.shade,
    backgroundColor: colors.field,
  },
  invalid: {
    borderColor: colors.danger,
  },
  value: {
    ...typography.body,
    flex: 1,
    color: colors.text,
  },
  empty: {
    color: colors.textMuted,
  },
  error: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    marginHorizontal: 22,
    color: colors.danger,
  },
});
