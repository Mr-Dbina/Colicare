import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { showDialog } from '@/components/DialogHost';
import { cardStyle } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { LinkButton } from '@/features/auth/AuthControls';
import type { Audit } from '@/lib/audit';
import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { EditedBy } from './EditedBy';
import { deleteRecord } from './store';

export type HistoryRow = {
  id: string;
  date: string;
  // What the record is called in Delete messages and by screen readers.
  name: string;
  heading: string;
  details: (readonly [label: string, value: string | null])[];
  audit: Audit;
};

type Props = {
  petId: string;
  title: string;
  page: 'lab' | 'weight';
  sub: 'labs' | 'weights';
  // Newest first.
  rows: HistoryRow[];
  // The summary above the history, shown when there is at least one record.
  children: ReactNode;
};

// Lab results or weights on the Dog page: a summary, and every record under Show history.
export function RecordSection({ petId, title, page, sub, rows, children }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const openForm = (recordId?: string) =>
    router.navigate({ pathname: `/pets/[petId]/${page}`, params: { petId, ...(recordId && { recordId }) } });

  function confirmDelete({ id, name }: HistoryRow, record: string) {
    // Offline, the delete settles only after reconnecting.
    const remove = () =>
      deleteRecord(petId, sub, id).catch(() =>
        showDialog({ title: copy.dogPage.notDeleted(name), body: copy.errors.saveFailed }),
      );
    showDialog({
      title: copy.preventive.deleteTitle,
      body: copy.preventive.deleteBody(record),
      confirm: copy.preventive.deleteConfirm,
      onConfirm: () => {
        void remove();
        showToast(copy.toasts.deleted);
      },
    });
  }

  return (
    <>
      <View style={[styles.row, styles.heading]}>
        <Text accessibilityRole="header" style={styles.h2}>
          {title}
        </Text>
        <LinkButton context={title} label={copy.preventive.add} onPress={() => openForm()} />
      </View>
      <View style={styles.card}>
        {rows.length === 0 ? (
          <Text style={styles.muted}>{copy.preventive.none}</Text>
        ) : (
          <>
            {children}
            <View style={styles.row}>
              <LinkButton
                context={title}
                label={open ? copy.preventive.hideHistory : copy.preventive.showHistory(rows.length)}
                onPress={() => setOpen(!open)}
              />
            </View>
          </>
        )}
        {open &&
          rows.map((row) => {
            const record = `${row.name}, ${formatDate(row.date)}`;
            return (
              <View key={row.id} style={styles.record}>
                <Text style={styles.strong}>{row.heading}</Text>
                <Text style={styles.muted}>{formatDate(row.date)}</Text>
                {row.details.map(
                  ([label, value]) =>
                    value && (
                      <View key={label} accessible accessibilityLabel={`${label}: ${value}`}>
                        <Text style={styles.label}>{label}</Text>
                        <Text style={styles.body}>{value}</Text>
                      </View>
                    ),
                )}
                <EditedBy record={row.audit} />
                <View style={styles.row}>
                  <LinkButton context={record} label={copy.preventive.edit} onPress={() => openForm(row.id)} />
                  <LinkButton
                    danger
                    context={record}
                    label={copy.preventive.delete}
                    onPress={() => confirmDelete(row, record)}
                  />
                </View>
              </View>
            );
          })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  heading: {
    justifyContent: 'space-between',
  },
  h2: {
    ...typography.h2,
    flexShrink: 1,
    color: colors.text,
  },
  card: {
    ...cardStyle,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 16,
    rowGap: 4,
  },
  record: {
    gap: 6,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.surface2,
  },
  label: {
    ...typography.label,
    color: colors.textMuted,
  },
  strong: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
});
