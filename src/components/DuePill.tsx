import { StyleSheet, Text } from 'react-native';

import type { DueStatus } from '@/features/records/preventive';
import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const PILLS = {
  overdue: { backgroundColor: colors.signalSoft, color: colors.signalInk },
  today: { backgroundColor: colors.warningSoft, color: colors.warning },
  soon: { backgroundColor: colors.warningSoft, color: colors.warning },
  ok: { backgroundColor: colors.successSoft, color: colors.success },
};

export function DuePill({ status, dueDate }: { status: DueStatus; dueDate: string }) {
  return (
    <Text style={[styles.pill, PILLS[status]]}>
      {status === 'overdue' ? copy.home.overdue : status === 'today' ? copy.home.today : formatDate(dueDate)}
    </Text>
  );
}

const styles = StyleSheet.create({
  pill: {
    ...typography.label,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    overflow: 'hidden',
  },
});
