import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet, SheetAction } from '@/components/BottomSheet';
import { CareCard } from '@/components/CareCard';
import { DogCard } from '@/components/DogCard';
import { HomeDeck } from '@/components/HomeDeck';
import { Loading, NoDogs } from '@/components/ListStates';
import { cardStyle, Screen } from '@/components/Screen';
import { LinkButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { useData } from '@/features/records/DataProvider';
import { comingUp, latestByKind, latestWeight, timeline, type TimelineEntry } from '@/features/records/selectors';
import { copy } from '@/lib/copy';
import { formatDate, todayDateOnly } from '@/lib/dates';
import { useLargeText } from '@/lib/useLargeText';
import { useNow } from '@/lib/useNow';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const TILES = ['hospital', 'emergency', 'lab', 'grooming'] as const;

type Choice = { id: string; name: string; go: () => void };

function greeting(hour: number, name: string | undefined): string {
  const { morning, afternoon, evening } = copy.home;
  const words = hour < 12 ? morning : hour < 18 ? afternoon : evening;
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${words}, ${first}` : words;
}

function summary(entry: TimelineEntry): string | null {
  switch (entry.kind) {
    case 'lab':
      return entry.record.testName;
    case 'hospital':
    case 'emergency':
    case 'grooming': {
      const { record } = entry;
      if (record.kind === 'hospital') return record.reason;
      return record.kind === 'emergency' ? record.whatHappened : record.groomer;
    }
    default:
      return null;
  }
}

function Tile({ title, entry, onPress }: { title: string; entry?: TimelineEntry; onPress: () => void }) {
  const text = entry && summary(entry);
  const large = useLargeText();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.tile, large && styles.fullTile]}>
      <Text style={styles.strong}>{title}</Text>
      {entry ? (
        <>
          <Text style={styles.small}>{`${entry.pet.name} · ${formatDate(entry.date)}`}</Text>
          {text && (
            <Text numberOfLines={large ? undefined : 2} style={styles.muted}>
              {text}
            </Text>
          )}
        </>
      ) : (
        <Text style={styles.muted}>{copy.home.none}</Text>
      )}
    </Pressable>
  );
}

export default function Home() {
  const router = useRouter();
  const { profile } = useAuth();
  const { pets, records, failed } = useData();
  const now = useNow();
  // Set by the Join screen, and cleared when Home is left so the message shows once.
  const { joined } = useLocalSearchParams<{ joined?: string }>();
  const navigation = useNavigation<{ setParams: (params: { joined?: string }) => void }>();
  useFocusEffect(useCallback(() => () => navigation.setParams({ joined: undefined }), [navigation]));
  // The dogs to pick from, when a card or tile could mean more than one.
  const [choosing, setChoosing] = useState<Choice[]>();

  const openRecords = () => router.navigate('/records');
  const openDog = (petId: string, section?: TimelineEntry['kind']) =>
    router.navigate({ pathname: '/pets/[petId]/records', params: { petId, ...(section && { section }) } });

  function choose(choices: Choice[]) {
    if (choices.length > 1) setChoosing(choices);
    else choices[0].go();
  }

  function markDone(petId: string, recordId: string | null) {
    if (recordId) {
      router.navigate({ pathname: '/pets/[petId]/preventive', params: { petId, recordId, mode: 'done' } });
    } else router.navigate({ pathname: '/pets/[petId]/visit', params: { petId, kind: 'grooming' } });
  }

  const weightOf = (petId: string) => latestWeight(records[petId]?.weights ?? [], profile?.preferredUnit);

  function sections() {
    if (!pets) return <Loading failed={failed} height={200} />;
    if (pets.length === 0) return <NoDogs />;
    const loaded = pets.every(({ id }) => records[id]);
    return (
      <>
        {/* Starts again at the front when a newer dog arrives. */}
        <HomeDeck
          key={pets[0].id}
          pets={pets}
          renderCard={(pet) => <DogCard dog={pet} weight={weightOf(pet.id)} />}
          onOpen={(petId) => openDog(petId)}
        />
        {loaded ? overview(pets) : <Loading failed={failed} height={280} />}
      </>
    );
  }

  function overview(dogs: NonNullable<typeof pets>) {
    const due = comingUp(dogs, records, todayDateOnly(now));
    const latest = latestByKind(timeline(dogs, records));
    return (
      <>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.h2}>
            {copy.home.comingUp}
          </Text>
          <LinkButton label={copy.home.seeAll} onPress={openRecords} />
        </View>
        {due.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.muted}>{copy.home.nothingDue}</Text>
          </View>
        )}
        {due.map((row) => (
          <CareCard
            key={`${row.dueDate} ${row.care} ${row.label}`}
            row={row}
            onOpen={() =>
              choose(
                row.pets.map(({ id, name }) => ({
                  id,
                  name,
                  go: () => openDog(id, row.care === 'groom' ? 'grooming' : 'preventive'),
                })),
              )
            }
            onMarkDone={() =>
              choose(row.pets.map(({ id, name, recordId }) => ({ id, name, go: () => markDone(id, recordId) })))
            }
          />
        ))}
        <View style={styles.tiles}>
          {TILES.map((kind) => (
            <Tile
              key={kind}
              title={copy.home[kind]}
              entry={latest[kind]}
              onPress={() => {
                const shown = latest[kind]?.pet;
                choose((shown ? [shown] : dogs).map(({ id, name }) => ({ id, name, go: () => openDog(id, kind) })));
              }}
            />
          ))}
        </View>
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.h2}>
            {copy.home.weightTrend}
          </Text>
          {dogs.map(({ id, name }) => (
            <Pressable key={id} accessibilityRole="button" onPress={() => openDog(id, 'weight')} style={styles.row}>
              <Text style={[styles.strong, styles.rowText]}>{name}</Text>
              <Text style={styles.muted}>{weightOf(id) ?? copy.dogs.noWeight}</Text>
            </Pressable>
          ))}
        </View>
      </>
    );
  }

  return (
    <Screen>
      <Text accessibilityRole="header" style={styles.greeting}>
        {greeting(now.getHours(), profile?.displayName)}
      </Text>
      {joined && (
        <Text accessibilityLiveRegion="polite" style={styles.joined}>
          {copy.join.joined(joined)}
        </Text>
      )}
      {sections()}
      <BottomSheet open={choosing !== undefined} title={copy.add.whichDog} onClose={() => setChoosing(undefined)}>
        {choosing?.map(({ id, name, go }) => (
          <SheetAction
            key={id}
            name={name}
            onPress={() => {
              setChoosing(undefined);
              go();
            }}
          />
        ))}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: {
    ...typography.h1,
    fontSize: 24,
    lineHeight: 30,
    color: colors.text,
  },
  joined: {
    ...typography.bodyStrong,
    color: colors.success,
  },
  heading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  h2: {
    ...typography.h2,
    color: colors.text,
  },
  card: {
    ...cardStyle,
    gap: 12,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
  },
  rowText: {
    flex: 1,
    minWidth: 100,
  },
  strong: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  small: {
    ...typography.small,
    color: colors.textMuted,
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tile: {
    ...cardStyle,
    minHeight: 104,
    // Two per row: less than half, because the gap needs room too.
    flexBasis: '40%',
    flexGrow: 1,
    gap: 4,
    padding: 16,
  },
  // Large words such as "Emergency" do not fit in half a row.
  fullTile: {
    flexBasis: '100%',
  },
});
