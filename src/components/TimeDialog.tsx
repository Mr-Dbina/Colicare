import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';

import { copy } from '@/lib/copy';
import { pad2 } from '@/lib/dates';
import { colors, darkColors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { ConfirmDialog } from './ConfirmDialog';

const HALVES = [copy.dateField.am, copy.dateField.pm] as const;
const DIGITS = /^\d{1,2}$/;

type Half = 0 | 1;

function parseHour(text: string): number | null {
  if (!DIGITS.test(text)) return null;
  const value = Number(text);
  return value >= 1 && value <= 12 ? value : null;
}

function parseMinute(text: string, allowZero: boolean): number | null {
  if (!DIGITS.test(text)) return null;
  const value = Number(text);
  return (value >= 1 && value <= 59) || (text === '00' && allowZero) ? value : null;
}

function from24Hour(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  const hours = match ? Number(match[1]) % 24 : 0;
  const minutes = match ? Number(match[2]) % 60 : 0;
  return { hour: hours % 12 || 12, minute: minutes, half: (hours < 12 ? 0 : 1) as Half };
}

type State = { hour: number; minute: number; half: Half; hourText: string; minuteText: string };

// value and onPick use HH:mm, 24-hour.
type Props = { title: string; value: string; onPick: (time: string) => void; onCancel: () => void };

export function TimeDialog({ title, value, onPick, onCancel }: Props) {
  const dark = useColorScheme() === 'dark';
  const tone = dark ? 'dark' : 'light';
  const [state, setState] = useState<State>(() => {
    const { hour, minute, half } = from24Hour(value);
    return { hour, minute, half, hourText: pad2(hour), minuteText: pad2(minute) };
  });
  const [focused, setFocused] = useState<'hour' | 'minute' | null>(null);
  // A saved 00 minute stays valid until it is replaced; typing 0 or 00 is still blocked.
  const allowZeroMinute = state.minute === 0;
  const parsedHour = state.hourText === '' ? null : parseHour(state.hourText);
  const parsedMinute = state.minuteText === '' ? null : parseMinute(state.minuteText, allowZeroMinute);
  const valid = parsedHour !== null && parsedMinute !== null;

  function changeHour(text: string) {
    if (text === '') {
      setState((current) => ({ ...current, hourText: '' }));
      return;
    }
    const hour = parseHour(text);
    if (hour === null) return;
    setState((current) => ({ ...current, hour, hourText: text }));
  }

  function changeMinute(text: string) {
    if (text === '') {
      setState((current) => ({ ...current, minuteText: '' }));
      return;
    }
    setState((current) => {
      const minute = parseMinute(text, current.minute === 0);
      return minute === null ? current : { ...current, minute, minuteText: text };
    });
  }

  function blurHour() {
    setFocused(null);
    setState((current) => ({
      ...current,
      hourText: pad2(current.hourText === '' ? current.hour : (parseHour(current.hourText) ?? current.hour)),
    }));
  }

  function blurMinute() {
    setFocused(null);
    setState((current) => ({
      ...current,
      minuteText: pad2(
        current.minuteText === ''
          ? current.minute
          : (parseMinute(current.minuteText, current.minute === 0) ?? current.minute),
      ),
    }));
  }

  function confirm() {
    Keyboard.dismiss();
    if (parsedHour === null || parsedMinute === null) return;
    const hours = state.half === 0 ? parsedHour % 12 : (parsedHour % 12) + 12;
    onPick(`${pad2(hours)}:${pad2(parsedMinute)}`);
  }

  function cancel() {
    Keyboard.dismiss();
    onCancel();
  }

  const hourFocused = focused === 'hour';
  const minuteFocused = focused === 'minute';

  return (
    <ConfirmDialog
      open
      title={title}
      confirm={copy.dialog.ok}
      confirmDisabled={!valid}
      tone={tone}
      onConfirm={confirm}
      onCancel={cancel}
    >
      <View style={styles.row}>
        <View
          style={[
            styles.box,
            dark && styles.boxDark,
            hourFocused && styles.boxFocused,
            hourFocused && dark && styles.boxFocusedDark,
          ]}
        >
          <TextInput
            accessibilityLabel={copy.dateField.hour}
            accessibilityValue={{ text: state.hourText }}
            inputMode="numeric"
            keyboardType="number-pad"
            selectTextOnFocus
            underlineColorAndroid="transparent"
            value={state.hourText}
            onBlur={blurHour}
            onChangeText={changeHour}
            onFocus={() => setFocused('hour')}
            style={[styles.input, dark && styles.inputDark]}
          />
        </View>
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.colon, dark && styles.colonDark]}
        >
          :
        </Text>
        <View
          style={[
            styles.box,
            dark && styles.boxDark,
            minuteFocused && styles.boxFocused,
            minuteFocused && dark && styles.boxFocusedDark,
          ]}
        >
          <TextInput
            accessibilityLabel={copy.dateField.minute}
            accessibilityValue={{ text: state.minuteText }}
            inputMode="numeric"
            keyboardType="number-pad"
            selectTextOnFocus
            underlineColorAndroid="transparent"
            value={state.minuteText}
            onBlur={blurMinute}
            onChangeText={changeMinute}
            onFocus={() => setFocused('minute')}
            style={[styles.input, dark && styles.inputDark]}
          />
        </View>
        <View style={[styles.period, dark && styles.periodDark]}>
          {HALVES.map((label, index) => {
            const selected = state.half === index;
            return (
              <Pressable
                key={label}
                accessibilityLabel={label}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setState((current) => ({ ...current, half: index as Half }))}
                style={({ pressed }) => [
                  styles.segment,
                  selected && styles.segmentSelected,
                  selected && dark && styles.segmentSelectedDark,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.5}
                  style={[
                    styles.segmentText,
                    dark && styles.segmentTextDark,
                    selected && styles.segmentTextSelected,
                    selected && dark && styles.segmentTextSelectedDark,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    // Room for the focus ring, which the dialog's ScrollView would clip.
    paddingVertical: 5,
  },
  box: {
    flex: 1,
    minWidth: 44,
    maxWidth: 64,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.edge,
    borderRadius: 16,
    backgroundColor: colors.field,
  },
  boxDark: {
    borderColor: darkColors.edge,
    backgroundColor: darkColors.field,
  },
  boxFocused: {
    borderColor: colors.text,
    outlineWidth: 3,
    outlineOffset: 2,
    outlineColor: colors.focus,
    outlineStyle: 'solid',
  },
  boxFocusedDark: {
    borderColor: darkColors.text,
    outlineColor: darkColors.focus,
  },
  input: {
    width: '100%',
    padding: 0,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontFamily: typography.h1.fontFamily,
    fontSize: 26,
    color: colors.text,
  },
  inputDark: {
    color: darkColors.text,
  },
  colon: {
    width: 12,
    textAlign: 'center',
    fontFamily: typography.h1.fontFamily,
    fontSize: 26,
    color: colors.text,
  },
  colonDark: {
    color: darkColors.text,
  },
  period: {
    width: 92,
    height: 56,
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.edge,
    borderRadius: 28,
    backgroundColor: colors.field,
  },
  periodDark: {
    borderColor: darkColors.edge,
    backgroundColor: darkColors.field,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  segmentSelected: {
    backgroundColor: colors.primary,
  },
  segmentSelectedDark: {
    backgroundColor: darkColors.primary,
  },
  pressed: {
    opacity: 0.8,
  },
  segmentText: {
    ...typography.label,
    color: colors.textMuted,
  },
  segmentTextDark: {
    color: darkColors.textMuted,
  },
  segmentTextSelected: {
    color: colors.onPrimary,
  },
  segmentTextSelectedDark: {
    color: darkColors.onPrimary,
  },
});
