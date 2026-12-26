import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type ChoicesProps<T> = {
  label: string;
  options: readonly (readonly [T, string])[];
  // A list lets several options be checked.
  value: T | T[] | null;
  error?: string;
  onChange: (value: T) => void;
};

export function Choices<T extends string | boolean>({ label, options, value, error, onChange }: ChoicesProps<T>) {
  const several = Array.isArray(value);
  return (
    <View accessibilityLabel={label} accessibilityRole={several ? undefined : 'radiogroup'} style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.track}>
        {options.map(([option, text]) => {
          const checked = several ? value.includes(option) : option === value;
          return (
            <Pressable
              key={text}
              accessibilityRole={several ? 'checkbox' : 'radio'}
              accessibilityState={{ checked }}
              onPress={() => onChange(option)}
              style={[styles.choice, checked && styles.checked]}
            >
              <Text style={[styles.choiceText, checked && styles.checkedText]}>{text}</Text>
            </Pressable>
          );
        })}
      </View>
      {error !== undefined && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 6,
  },
  label: {
    ...typography.label,
    marginHorizontal: 22,
    color: colors.text,
  },
  track: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    padding: 4,
    borderRadius: 28,
    backgroundColor: colors.surface2,
  },
  choice: {
    minHeight: 44,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 22,
  },
  checked: {
    backgroundColor: colors.primary,
  },
  choiceText: {
    ...typography.label,
    color: colors.text,
  },
  error: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 20,
    marginHorizontal: 22,
    color: colors.danger,
  },
  checkedText: {
    color: colors.onPrimary,
  },
});
