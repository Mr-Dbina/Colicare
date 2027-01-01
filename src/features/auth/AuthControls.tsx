import { useState, type Ref } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { copy } from '@/lib/copy';
import { colors, darkColors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type AuthFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  hint?: string;
  password?: boolean;
  // Shows the label above the box instead of inside it, so it stays visible in long forms.
  labelAbove?: boolean;
  ref?: Ref<TextInputInstance>;
};

export function AuthField({
  label,
  error,
  hint,
  password = false,
  labelAbove = false,
  onFocus,
  onBlur,
  ...input
}: AuthFieldProps) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const note = error ?? hint;

  return (
    <View style={styles.field}>
      {labelAbove && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.box, focused && styles.focused, error !== undefined && styles.invalid]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          accessibilityHint={note}
          placeholder={labelAbove ? undefined : label}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={password && hidden}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, input.multiline && styles.multiline]}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? copy.auth.fields.showPassword : copy.auth.fields.hidePassword}
            onPress={() => setHidden(!hidden)}
            style={styles.toggle}
          >
            <Text style={styles.toggleText}>{hidden ? copy.auth.fields.show : copy.auth.fields.hide}</Text>
          </Pressable>
        )}
      </View>
      {note !== undefined && (
        <Text accessibilityLiveRegion="polite" style={[styles.note, error !== undefined && styles.error]}>
          {note}
        </Text>
      )}
    </View>
  );
}

type Tone = 'light' | 'dark';

type ButtonProps = { label: string; onPress: () => void; disabled?: boolean; tone?: Tone };

type SubmitButtonProps = ButtonProps & { busy: boolean; danger?: boolean };

export function SubmitButton({
  label,
  onPress,
  disabled = false,
  busy,
  danger = false,
  tone = 'light',
}: SubmitButtonProps) {
  const off = disabled || busy;
  const dark = tone === 'dark';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.submit,
        dark && !danger && styles.submitDark,
        danger && styles.danger,
        pressed && styles.pressed,
        off && styles.off,
      ]}
    >
      {busy && <ActivityIndicator color={dark && !danger ? darkColors.onPrimary : colors.onPrimary} />}
      <Text style={[styles.submitText, dark && !danger && styles.submitTextDark]}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, tone = 'light' }: ButtonProps) {
  const dark = tone === 'dark';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.submit,
        styles.secondary,
        dark && styles.secondaryDark,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.submitText, styles.secondaryText, dark && styles.secondaryTextDark]}>{label}</Text>
    </Pressable>
  );
}

// context tells screen readers which item the button belongs to when a list repeats its label.
type LinkButtonProps = ButtonProps & { danger?: boolean; context?: string };

export function LinkButton({ label, onPress, disabled = false, danger = false, context }: LinkButtonProps) {
  return (
    <Pressable
      accessibilityLabel={context && `${label}, ${context}`}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.link, disabled && styles.off]}
    >
      <Text style={[styles.linkText, danger && styles.error]}>{label}</Text>
    </Pressable>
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
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.shade,
    backgroundColor: colors.field,
  },
  focused: {
    outlineWidth: 3,
    outlineOffset: 2,
    outlineColor: colors.focus,
    outlineStyle: 'solid',
  },
  invalid: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    minHeight: 54,
    paddingHorizontal: 22,
    // No lineHeight: Android cuts off the text inside a TextInput that sets one.
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.text,
  },
  multiline: {
    minHeight: 96,
    paddingVertical: 14,
    textAlignVertical: 'top',
  },
  toggle: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginRight: 8,
  },
  toggleText: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  note: {
    ...typography.body,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    marginHorizontal: 22,
    color: colors.textMuted,
  },
  error: {
    color: colors.danger,
  },
  submit: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 28,
    backgroundColor: colors.primary,
    boxShadow: `0px 5px 0px 0px ${colors.shade}`,
  },
  danger: {
    backgroundColor: colors.danger,
  },
  submitText: {
    ...typography.bodyStrong,
    flexShrink: 1,
    color: colors.onPrimary,
    textAlign: 'center',
  },
  secondary: {
    borderWidth: 1,
    borderColor: colors.edge,
    backgroundColor: colors.surface,
    boxShadow: `0px 5px 0px 0px ${colors.edge}`,
  },
  secondaryDark: {
    borderColor: darkColors.edge,
    backgroundColor: darkColors.surface2,
    boxShadow: `0px 5px 0px 0px ${darkColors.edge}`,
  },
  secondaryText: {
    color: colors.text,
  },
  secondaryTextDark: {
    color: darkColors.text,
  },
  submitDark: {
    backgroundColor: darkColors.primary,
    boxShadow: `0px 5px 0px 0px ${darkColors.shade}`,
  },
  submitTextDark: {
    color: darkColors.onPrimary,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
  off: {
    opacity: 0.65,
  },
  link: {
    minHeight: 44,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  linkText: {
    ...typography.bodyStrong,
    color: colors.text,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
});
