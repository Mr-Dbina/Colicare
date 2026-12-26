import { StyleSheet, Text } from 'react-native';

import type { Audit } from '@/lib/audit';
import { copy } from '@/lib/copy';
import { formatDate, todayDateOnly } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type Props = { record: Pick<Audit, 'createdAt' | 'updatedAt' | 'updatedByName'> };

// Shown only after a change: a new record gets the same time for both.
export function EditedBy({ record: { createdAt, updatedAt, updatedByName } }: Props) {
  if (!createdAt || updatedAt?.toMillis() === createdAt.toMillis()) return null;
  const day = updatedAt && formatDate(todayDateOnly(new Date(updatedAt.toMillis())));
  return <Text style={styles.text}>{[copy.records.editedBy(updatedByName), day].filter(Boolean).join(' · ')}</Text>;
}

const styles = StyleSheet.create({
  text: {
    ...typography.label,
    color: colors.textMuted,
  },
});
