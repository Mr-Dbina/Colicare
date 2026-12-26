import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Choices } from '@/components/Choices';
import { Loading, NoDogs } from '@/components/ListStates';
import { cardStyle, Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/AuthProvider';
import { useData } from '@/features/records/DataProvider';
import { EditedBy } from '@/features/records/EditedBy';
import { timeline, timelineMonths, type TimelineEntry } from '@/features/records/selectors';
import { VISIT_TEXTS, visitText } from '@/features/records/visits';
import { copy } from '@/lib/copy';
import { formatDate, formatMonth } from '@/lib/dates';
import { formatWeight, type WeightUnit } from '@/lib/units';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const FILTERS = ['all', 'preventive', 'hospital', 'emergency', 'grooming', 'lab', 'weight'] as const;
type Filter = (typeof FILTERS)[number];

function summary(entry: TimelineEntry, unit?: WeightUnit): string {
  switch (entry.kind) {
    case 'preventive':
      return entry.record.name ?? copy.care[entry.record.type];
    case 'lab':
      return entry.record.testName;
    case 'weight':
      return formatWeight(entry.record.weightKg, unit);
    default: {
      const { record } = entry;
      const text = visitText(record, VISIT_TEXTS[record.kind][0]);
      if (text || record.kind !== 'grooming') return text;
      // The groomer is optional, but a groom always has a service or a note.
      return (
        record.services.map((service) => copy.visit.serviceNames[service]).join(', ') || visitText(record, 'notes')
      );
    }
  }
}

function Row({ entry, unit }: { entry: TimelineEntry; unit?: WeightUnit }) {
  const router = useRouter();
  const { pet, kind, date } = entry;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate({ pathname: '/pets/[petId]/records', params: { petId: pet.id, section: kind } })}
      style={styles.row}
    >
      <View style={styles.top}>
        <Text style={styles.summary}>{summary(entry, unit)}</Text>
        <Text style={[styles.badge, kind === 'emergency' && styles.emergency]}>{copy.records.filters[kind]}</Text>
      </View>
      <Text style={styles.muted}>{`${pet.name} · ${formatDate(date)}`}</Text>
      <EditedBy record={entry.record} />
    </Pressable>
  );
}

export default function Records() {
  const router = useRouter();
  const { profile } = useAuth();
  const { pets, records, failed } = useData();
  // Kept in the address, so See all on Home, which has no filter, always opens All.
  const { filter = 'all' } = useLocalSearchParams<{ filter?: Filter }>();

  function list() {
    if (!pets) return <Loading failed={failed} height={280} />;
    if (pets.length === 0) return <NoDogs />;
    const entries = timeline(pets, records).filter(({ kind }) => filter === 'all' || kind === filter);
    return (
      <>
        <Choices
          label={copy.records.show}
          options={FILTERS.map((option) => [option, copy.records.filters[option]] as const)}
          value={filter}
          onChange={(next) => router.setParams({ filter: next })}
        />
        {!pets.every(({ id }) => records[id]) ? (
          <Loading failed={failed} height={280} />
        ) : entries.length === 0 ? (
          <View style={cardStyle}>
            <Text style={[styles.muted, styles.empty]}>{copy.records.empty[filter]}</Text>
          </View>
        ) : (
          // shortcut: every row is drawn at once, switch to a SectionList when long histories open slowly.
          timelineMonths(entries).map((month) => (
            <View key={month[0].date.slice(0, 7)} testID="month" style={styles.month}>
              <Text accessibilityRole="header" style={styles.h2}>
                {formatMonth(month[0].date)}
              </Text>
              {month.map((entry) => (
                <Row
                  key={`${entry.pet.id} ${entry.kind} ${entry.record.id}`}
                  entry={entry}
                  unit={profile?.preferredUnit}
                />
              ))}
            </View>
          ))
        )}
      </>
    );
  }

  return <Screen title={copy.tabs.records}>{list()}</Screen>;
}

const styles = StyleSheet.create({
  month: {
    gap: 12,
  },
  h2: {
    ...typography.h2,
    color: colors.text,
  },
  row: {
    ...cardStyle,
    gap: 4,
    padding: 16,
  },
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 4,
  },
  summary: {
    ...typography.bodyStrong,
    flexShrink: 1,
    color: colors.text,
  },
  badge: {
    ...typography.label,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.surface2,
    color: colors.textMuted,
  },
  emergency: {
    backgroundColor: colors.signalSoft,
    color: colors.signalInk,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  empty: {
    textAlign: 'center',
  },
});
