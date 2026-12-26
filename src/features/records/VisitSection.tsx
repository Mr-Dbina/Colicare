import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { showDialog } from '@/components/DialogHost';
import { DuePill } from '@/components/DuePill';
import { cardStyle } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { LinkButton } from '@/features/auth/AuthControls';
import type { VisitKind } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { formatDate, formatTime, todayDateOnly } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { EditedBy } from './EditedBy';
import { medicineSummary } from './MedicineList';
import { dueStatus } from './preventive';
import { lastGroom, visitHistory } from './selectors';
import { deleteRecord } from './store';
import type { Visit } from './types';
import { VISIT_TEXTS, visitText } from './visits';

function details(visit: Visit): [string, string][] {
  const rows: [string, string][] = VISIT_TEXTS[visit.kind].map((key) => [
    copy.visit.fields[key],
    visitText(visit, key),
  ]);
  if (visit.kind === 'grooming') {
    rows.push([copy.visit.services, visit.services.map((service) => copy.visit.serviceNames[service]).join(', ')]);
    rows.push([copy.visit.nextGroomDate, visit.nextGroomDate ? formatDate(visit.nextGroomDate) : '']);
  } else {
    rows.push([copy.visit.followUpDate, visit.followUpDate ? formatDate(visit.followUpDate) : '']);
  }
  rows.push([copy.visit.fields.notes, visitText(visit, 'notes')]);
  return rows.filter(([, value]) => value);
}

function VisitRecord({ petId, visit }: { petId: string; visit: Visit }) {
  const router = useRouter();
  const date = formatDate(visit.date);
  const title = `${copy.add[visit.kind]}, ${date}`;
  const medicines = visit.kind === 'grooming' ? [] : visit.medicines;

  function confirmDelete() {
    // Offline, the delete settles only after reconnecting.
    const remove = () =>
      deleteRecord(petId, 'visits', visit.id).catch(() =>
        showDialog({ title: copy.dogPage.notDeleted(copy.add[visit.kind]), body: copy.errors.saveFailed }),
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
    <View style={styles.record}>
      <Text style={styles.strong}>
        {visit.kind === 'emergency' && visit.time ? `${date} · ${formatTime(visit.time)}` : date}
      </Text>
      {details(visit).map(([label, value]) => (
        <View key={label} accessible accessibilityLabel={`${label}: ${value}`}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.body}>{value}</Text>
        </View>
      ))}
      {medicines.length > 0 && <Text style={styles.label}>{copy.visit.medicines}</Text>}
      {medicines.map((medicine, index) => {
        const summary = medicineSummary(medicine);
        return (
          <View key={index}>
            <Text style={styles.strong}>{medicine.name}</Text>
            {summary !== '' && <Text style={styles.body}>{summary}</Text>}
            {medicine.response && (
              <Text style={styles.body}>{`${copy.visit.medicine.response}: ${medicine.response}`}</Text>
            )}
          </View>
        );
      })}
      <EditedBy record={visit} />
      <View style={styles.row}>
        <LinkButton
          context={title}
          label={copy.preventive.edit}
          onPress={() => router.navigate({ pathname: '/pets/[petId]/visit', params: { petId, recordId: visit.id } })}
        />
        <LinkButton danger context={title} label={copy.preventive.delete} onPress={confirmDelete} />
      </View>
    </View>
  );
}

// One kind of visit: the newest in short, and every visit under Show history.
export function VisitSection({ petId, kind, visits }: { petId: string; kind: VisitKind; visits: Visit[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const history = visitHistory(visits, kind);
  const newest = history.at(0);
  const title = copy.home[kind];
  const nextGroom = kind === 'grooming' ? lastGroom(visits)?.nextGroomDate : null;
  const summary = newest && visitText(newest, VISIT_TEXTS[kind][0]);

  return (
    <>
      <View style={[styles.row, styles.heading]}>
        <View style={styles.name}>
          {kind === 'emergency' && (
            <Ionicons
              accessibilityElementsHidden
              importantForAccessibility="no"
              name="medkit"
              size={22}
              color={colors.signal}
            />
          )}
          <Text accessibilityRole="header" style={styles.h2}>
            {title}
          </Text>
        </View>
        <LinkButton
          context={title}
          label={copy.preventive.add}
          onPress={() => router.navigate({ pathname: '/pets/[petId]/visit', params: { petId, kind } })}
        />
      </View>
      <View style={styles.card}>
        {newest ? (
          <>
            <Text style={styles.strong}>
              {copy.visit[kind === 'grooming' ? 'lastGroom' : 'last'](formatDate(newest.date))}
            </Text>
            {!open && summary !== '' && <Text style={styles.body}>{summary}</Text>}
            {nextGroom && (
              <View style={styles.row}>
                <Text style={styles.muted}>{copy.visit.nextGroom(formatDate(nextGroom))}</Text>
                <DuePill dueDate={nextGroom} status={dueStatus(nextGroom, todayDateOnly())} />
              </View>
            )}
            <View style={styles.row}>
              <LinkButton
                context={title}
                label={open ? copy.preventive.hideHistory : copy.preventive.showHistory(history.length)}
                onPress={() => setOpen(!open)}
              />
            </View>
            {open && history.map((visit) => <VisitRecord key={visit.id} petId={petId} visit={visit} />)}
          </>
        ) : (
          <Text style={styles.muted}>{copy.preventive.none}</Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  heading: {
    justifyContent: 'space-between',
  },
  name: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 8,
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
