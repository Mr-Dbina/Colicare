import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ComingUpRow } from '@/features/records/selectors';
import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { cardStyle } from './Screen';

const ACCENTS = { overdue: colors.signal, today: colors.warning, soon: colors.warning, ok: colors.success };

function joinNames(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : names[0];
}

type Props = { row: ComingUpRow; onOpen: () => void; onMarkDone: () => void };

export function CareCard({ row, onOpen, onMarkDone }: Props) {
  const { status, dueDate, care, label, pets } = row;
  const title = `${joinNames(pets.map(({ name }) => name))} - ${label ?? copy.home.activity[care]}`;
  const date = formatDate(dueDate);
  // The accent color alone would not tell everyone that it is due.
  const due = status === 'overdue' || status === 'today' ? `${copy.home[status]} · ${date}` : date;
  return (
    <View testID="care-card" style={styles.card}>
      <Pressable accessibilityRole="button" onPress={onOpen} style={styles.open}>
        <View style={[styles.accent, { backgroundColor: ACCENTS[status] }]} />
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          <Text style={[styles.date, status === 'overdue' && styles.overdue]}>{due}</Text>
        </View>
      </Pressable>
      {/* Never checked: the card moves to its next date once Mark done is saved. */}
      <Pressable
        accessibilityLabel={`${copy.home.markDone}, ${title}`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: false }}
        onPress={onMarkDone}
        style={styles.check}
      >
        {({ pressed }) => <View style={[styles.box, pressed && styles.boxPressed]} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 0,
    borderRadius: 28,
  },
  open: {
    flex: 1,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingLeft: 18,
  },
  accent: {
    alignSelf: 'stretch',
    width: 5,
    borderRadius: 3,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.h3,
    color: colors.text,
  },
  date: {
    ...typography.body,
    color: colors.textMuted,
  },
  overdue: {
    color: colors.signalInk,
  },
  check: {
    alignSelf: 'stretch',
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: {
    width: 26,
    height: 26,
    borderWidth: 2,
    borderRadius: 8,
    borderColor: colors.textMuted,
  },
  boxPressed: {
    backgroundColor: colors.shade,
  },
});
