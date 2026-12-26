import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { copy } from '@/lib/copy';
import { pad2 } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { ConfirmDialog } from './ConfirmDialog';

const ROW = 48;
const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = [...Array(60).keys()];
const HALVES = [copy.dateField.am, copy.dateField.pm];

type ColumnProps = { options: string[]; selected: number; name?: string; onSelect: (index: number) => void };

function Column({ options, selected, name, onSelect }: ColumnProps) {
  // Opens with the chosen row in the middle, then leaves the scrolling to the user.
  const [start] = useState({ x: 0, y: Math.max(0, selected - 2) * ROW });
  return (
    <ScrollView nestedScrollEnabled contentOffset={start} showsVerticalScrollIndicator={false} style={styles.column}>
      {options.map((option, index) => (
        <Pressable
          key={option}
          accessibilityLabel={name && `${name} ${option}`}
          accessibilityRole="button"
          accessibilityState={{ selected: index === selected }}
          onPress={() => onSelect(index)}
          style={[styles.row, index === selected && styles.selected]}
        >
          {/* Rows have a fixed height, so the opening position can be calculated. */}
          <Text maxFontSizeMultiplier={1.8} style={[styles.text, index === selected && styles.selectedText]}>
            {option}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// value and onPick use HH:mm, 24-hour.
type Props = { title: string; value: string; onPick: (time: string) => void; onCancel: () => void };

export function TimeDialog({ title, value, onPick, onCancel }: Props) {
  const [hours, setHours] = useState(Number(value.slice(0, 2)));
  const [minutes, setMinutes] = useState(Number(value.slice(3)));
  // 12 comes first in HOURS, so an hour's place in the list is also its place in the half day.
  const hour = hours % 12;
  const half = hours < 12 ? 0 : 1;

  return (
    <ConfirmDialog
      open
      title={title}
      confirm={copy.dialog.ok}
      onConfirm={() => onPick(`${pad2(hours)}:${pad2(minutes)}`)}
      onCancel={onCancel}
    >
      <View style={styles.columns}>
        <Column
          name={copy.dateField.hour}
          options={HOURS.map(String)}
          selected={hour}
          onSelect={(index) => setHours(index + half * 12)}
        />
        <Column name={copy.dateField.minute} options={MINUTES.map(pad2)} selected={minutes} onSelect={setMinutes} />
        <Column options={HALVES} selected={half} onSelect={(index) => setHours(hour + index * 12)} />
      </View>
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  columns: {
    height: ROW * 5,
    flexDirection: 'row',
    gap: 8,
  },
  column: {
    flex: 1,
  },
  row: {
    height: ROW,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ROW / 2,
  },
  selected: {
    backgroundColor: colors.primary,
  },
  text: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  selectedText: {
    color: colors.onPrimary,
  },
});
