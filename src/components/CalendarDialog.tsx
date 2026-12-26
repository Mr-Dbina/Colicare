import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { copy } from '@/lib/copy';
import { addDays, addMonths, formatDate, todayDateOnly } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { ConfirmDialog } from './ConfirmDialog';

// Six weeks, so the dialog keeps its height and the arrows stay under the finger.
const CELLS = [...Array(42).keys()];
// Jan 1, 2023 was a Sunday.
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7].map((day) => new Date(2023, 0, day));

const firstDay = (date: string) => `${date.slice(0, 7)}-01`;
// Noon, so a clock change can never move it to another day.
const toDate = (date: string) => new Date(`${date}T12:00:00`);

type StepperProps = { text: string; previous: string; next: string; onStep: (by: 1 | -1) => (() => void) | undefined };

function Stepper({ text, previous, next, onStep }: StepperProps) {
  const arrow = (label: string, icon: 'chevron-back' | 'chevron-forward', onPress: (() => void) | undefined) => (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.arrow, !onPress && styles.off]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {arrow(previous, 'chevron-back', onStep(-1))}
      <Text accessibilityLiveRegion="polite" style={styles.stepperText}>
        {text}
      </Text>
      {arrow(next, 'chevron-forward', onStep(1))}
    </View>
  );
}

type Props = {
  title: string;
  value: string | null;
  // The first and last day that can be picked.
  min?: string;
  max?: string;
  onPick: (date: string) => void;
  onCancel: () => void;
};

// Dates are YYYY-MM-DD, so comparing them as text also orders them by time.
export function CalendarDialog({ title, value, min = '1900-01-01', max = '2100-12-31', onPick, onCancel }: Props) {
  const today = todayDateOnly();
  const clamp = (date: string) => (date < min ? min : date > max ? max : date);
  const [picked, setPicked] = useState(() => clamp(value ?? today));
  const [month, setMonth] = useState(() => firstDay(picked));
  const blanks = toDate(month).getDay();

  // undefined when nothing can be picked that way, which disables the arrow.
  const step = (months: number, unitLength: number) => {
    const target = firstDay(clamp(addMonths(month, months)));
    // Compares the year (4 characters) or the month (7).
    if (target.slice(0, unitLength) === month.slice(0, unitLength)) return undefined;
    return () => setMonth(target);
  };

  return (
    <ConfirmDialog open title={title} confirm={copy.dialog.ok} onConfirm={() => onPick(picked)} onCancel={onCancel}>
      {/* What OK returns, also while another month is open. */}
      <Text style={styles.picked}>{formatDate(picked)}</Text>
      <Stepper
        text={new Intl.DateTimeFormat(undefined, { month: 'long' }).format(toDate(month))}
        previous={copy.dateField.previousMonth}
        next={copy.dateField.nextMonth}
        onStep={(by) => step(by, 7)}
      />
      <Stepper
        text={month.slice(0, 4)}
        previous={copy.dateField.previousYear}
        next={copy.dateField.nextYear}
        onStep={(by) => step(by * 12, 4)}
      />
      {/* Each day already says its full date to screen readers. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.grid}>
        {WEEKDAYS.map((day) => (
          <Text key={day.getDate()} maxFontSizeMultiplier={1.5} style={[styles.cell, styles.weekday]}>
            {new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(day)}
          </Text>
        ))}
      </View>
      <View testID="days" style={styles.grid}>
        {CELLS.map((cell) => {
          const date = addDays(month, cell - blanks);
          if (firstDay(date) !== month) return <View key={cell} style={[styles.cell, styles.blank]} />;
          const selected = date === picked;
          const disabled = date < min || date > max;
          return (
            <View key={cell} style={styles.cell}>
              <Pressable
                accessibilityLabel={formatDate(date)}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => setPicked(date)}
                style={[
                  styles.day,
                  date === today && styles.today,
                  selected && styles.selected,
                  disabled && styles.off,
                ]}
              >
                {/* Larger than this, two digits would not fit a seventh of a small screen. */}
                <Text maxFontSizeMultiplier={1.5} style={[styles.dayText, selected && styles.selectedText]}>
                  {Number(date.slice(8))}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  picked: {
    ...typography.body,
    marginBottom: 8,
    color: colors.textMuted,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperText: {
    ...typography.h3,
    flexShrink: 1,
    color: colors.text,
    textAlign: 'center',
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  // A little under a seventh, because rounding up would push Saturday to the next row.
  cell: {
    width: '14.28%',
    alignItems: 'center',
  },
  // As tall as a day, so empty weeks keep their height.
  blank: {
    height: 44,
  },
  weekday: {
    ...typography.label,
    marginTop: 8,
    color: colors.textMuted,
    textAlign: 'center',
  },
  day: {
    width: '100%',
    maxWidth: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  today: {
    borderWidth: 1,
    borderColor: colors.shade,
  },
  selected: {
    backgroundColor: colors.primary,
  },
  dayText: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  selectedText: {
    color: colors.onPrimary,
  },
  off: {
    opacity: 0.35,
  },
});
