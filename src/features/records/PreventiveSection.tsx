import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { showDialog } from '@/components/DialogHost';
import { DuePill } from '@/components/DuePill';
import { cardStyle } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { LinkButton } from '@/features/auth/AuthControls';
import { PREVENTIVE_TYPES } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { formatDate, todayDateOnly } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { EditedBy } from './EditedBy';
import { dueStatus } from './preventive';
import { preventiveSchedules, scheduleKey } from './selectors';
import { deleteRecord } from './store';
import type { Preventive } from './types';

const careName = ({ type, name }: Preventive) => name ?? copy.care[type];

// One vaccine, deworming, or tick & flea, with its records newest first.
function Schedule({ petId, records }: { petId: string; records: Preventive[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newest] = records;
  const care = careName(newest);
  const openForm = (recordId: string, mode?: 'done') =>
    router.navigate({ pathname: '/pets/[petId]/preventive', params: { petId, recordId, ...(mode && { mode }) } });

  function confirmDelete(record: Preventive, title: string) {
    // Offline, the delete settles only after reconnecting.
    const remove = () =>
      deleteRecord(petId, 'preventive', record.id).catch(() =>
        showDialog({ title: copy.dogPage.notDeleted(careName(record)), body: copy.errors.saveFailed }),
      );
    showDialog({
      title: copy.preventive.deleteTitle,
      body: copy.preventive.deleteBody(title),
      confirm: copy.preventive.deleteConfirm,
      onConfirm: () => {
        void remove();
        showToast(copy.toasts.deleted);
      },
    });
  }

  return (
    <View style={styles.schedule}>
      {newest.type === 'vaccine' && <Text style={styles.strong}>{care}</Text>}
      <Text style={styles.muted}>{copy.preventive.lastDone(formatDate(newest.doneDate))}</Text>
      <View style={styles.row}>
        <Text style={styles.muted}>{copy.preventive.nextDue(formatDate(newest.nextDueDate))}</Text>
        <DuePill dueDate={newest.nextDueDate} status={dueStatus(newest.nextDueDate, todayDateOnly())} />
      </View>
      <View style={styles.row}>
        <LinkButton context={care} label={copy.home.markDone} onPress={() => openForm(newest.id, 'done')} />
        <LinkButton
          context={care}
          label={open ? copy.preventive.hideHistory : copy.preventive.showHistory(records.length)}
          onPress={() => setOpen(!open)}
        />
      </View>
      {open &&
        records.map((record) => {
          const title = `${careName(record)}, ${formatDate(record.doneDate)}`;
          return (
            <View key={record.id} style={styles.record}>
              <Text style={styles.strong}>{copy.preventive.done(formatDate(record.doneDate))}</Text>
              <Text style={styles.muted}>{copy.preventive.nextDue(formatDate(record.nextDueDate))}</Text>
              {record.note && <Text style={styles.body}>{record.note}</Text>}
              <EditedBy record={record} />
              <View style={styles.row}>
                <LinkButton context={title} label={copy.preventive.edit} onPress={() => openForm(record.id)} />
                <LinkButton
                  danger
                  context={title}
                  label={copy.preventive.delete}
                  onPress={() => confirmDelete(record, title)}
                />
              </View>
            </View>
          );
        })}
    </View>
  );
}

export function PreventiveSection({ petId, records }: { petId: string; records: Preventive[] }) {
  const router = useRouter();
  const schedules = preventiveSchedules(records);
  return (
    <>
      <Text accessibilityRole="header" style={styles.h2}>
        {copy.preventive.title}
      </Text>
      {PREVENTIVE_TYPES.map((type) => {
        const own = schedules.filter(([newest]) => newest.type === type);
        return (
          <View key={type} style={styles.card}>
            <View style={[styles.row, styles.heading]}>
              <Text accessibilityRole="header" style={styles.h3}>
                {copy.care[type]}
              </Text>
              <LinkButton
                context={copy.care[type]}
                label={copy.preventive.add}
                onPress={() => router.navigate({ pathname: '/pets/[petId]/preventive', params: { petId, type } })}
              />
            </View>
            {own.length === 0 && <Text style={styles.muted}>{copy.preventive.none}</Text>}
            {own.map((rows) => (
              <Schedule key={scheduleKey(rows[0])} petId={petId} records={rows} />
            ))}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  h2: {
    ...typography.h2,
    color: colors.text,
  },
  h3: {
    ...typography.h3,
    color: colors.text,
  },
  card: {
    ...cardStyle,
    gap: 12,
  },
  heading: {
    justifyContent: 'space-between',
  },
  schedule: {
    gap: 4,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 16,
    rowGap: 4,
  },
  record: {
    gap: 2,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.surface2,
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
