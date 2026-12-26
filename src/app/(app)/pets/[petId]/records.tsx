import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';

import { showDialog } from '@/components/DialogHost';
import { DogCard } from '@/components/DogCard';
import { Loading, NoDog } from '@/components/ListStates';
import { cardStyle, Screen } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { LinkButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { ShareSheet } from '@/features/owners/ShareSheet';
import { softDeletePet } from '@/features/pets/pets';
import type { Pet } from '@/features/pets/petSchema';
import { useDog } from '@/features/pets/useDog';
import { useData } from '@/features/records/DataProvider';
import { LabSection } from '@/features/records/LabSection';
import { PreventiveSection } from '@/features/records/PreventiveSection';
import { latestWeight, type TimelineEntry } from '@/features/records/selectors';
import { VisitSection } from '@/features/records/VisitSection';
import { WeightSection } from '@/features/records/WeightSection';
import { copy } from '@/lib/copy';
import { formatDate, isValidDateOnly } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const basics = (pet: Pet): [string, string | null][] => [
  [copy.petForm.breed, pet.breed],
  [copy.petForm.sex, copy.petForm.sexes[pet.sex]],
  [copy.petForm.birthDate, pet.birthDate && isValidDateOnly(pet.birthDate) ? formatDate(pet.birthDate) : null],
  [copy.petForm.color, pet.color],
  [copy.petForm.microchip, pet.microchip],
  [copy.petForm.sterilized, pet.sterilized ? copy.petForm.yes : copy.petForm.no],
  [copy.petForm.allergies, pet.allergies],
  [copy.petForm.conditions, pet.conditions],
  [copy.petForm.vetName, pet.vetName],
  [copy.petForm.vetPhone, pet.vetPhone],
  [copy.petForm.insurance, pet.insurance],
  [copy.petForm.notes, pet.notes],
];

type Kind = TimelineEntry['kind'];
type SectionProps = { kind: Kind; target?: Kind; scroll: RefObject<ScrollViewInstance | null>; children: ReactNode };

// Scrolls to itself when the page was opened for this kind of record.
function Section({ kind, target, scroll, children }: SectionProps) {
  const landed = useRef(false);
  function land({ nativeEvent }: LayoutChangeEvent) {
    // Only once: later layout changes, such as Show history, must not move the page.
    if (landed.current) return;
    landed.current = true;
    scroll.current?.scrollTo({ y: nativeEvent.layout.y, animated: false });
  }
  return (
    <View testID={`section-${kind}`} onLayout={kind === target ? land : undefined} style={styles.section}>
      {children}
    </View>
  );
}

export default function DogPage() {
  const router = useRouter();
  const { user, profile, retryProfile } = useAuth();
  const { records, failed } = useData();
  const pet = useDog();
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { section } = useLocalSearchParams<{ section?: Kind }>();
  const scroll = useRef<ScrollViewInstance>(null);

  // The dog is gone before this page has finished closing.
  if (!pet) return deleting ? <Screen>{null}</Screen> : <NoDog />;

  const { id, name } = pet;
  const own = records[id];
  const rows = basics(pet);
  const edit = () => router.navigate({ pathname: '/pets/[petId]/edit', params: { petId: id } });

  function remove() {
    if (!profile) {
      showDialog({ title: copy.dogPage.notDeleted(name), body: copy.auth.profile.failed });
      retryProfile();
      return;
    }
    setDeleting(true);
    // Offline, this promise settles only after reconnecting.
    softDeletePet(id, profile).catch(() =>
      showDialog({ title: copy.dogPage.notDeleted(name), body: copy.errors.saveFailed }),
    );
    showToast(copy.toasts.deleted);
    router.back();
  }

  const confirmDelete = () =>
    showDialog({
      title: copy.dogPage.deleteTitle(name),
      body: copy.dogPage.deleteBody,
      confirm: copy.dogPage.deleteConfirm,
      onConfirm: remove,
    });

  return (
    <Screen scrollRef={scroll}>
      <View style={styles.back}>
        <LinkButton label={copy.petForm.back} onPress={() => router.back()} />
      </View>
      <DogCard full dog={pet} weight={latestWeight(own?.weights ?? [], profile?.preferredUnit)} />
      <LinkButton label={copy.dogs.furparents(pet.memberUids.length)} onPress={() => setSharing(true)} />
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.h2}>
          {copy.dogPage.basics}
        </Text>
        <LinkButton label={copy.dogPage.edit} onPress={edit} />
      </View>
      <View style={styles.card}>
        {rows.map(
          ([label, value]) =>
            value && (
              <View key={label} accessible accessibilityLabel={`${label}: ${value}`}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.value}>{value}</Text>
              </View>
            ),
        )}
        {rows.some(([, value]) => !value) && <LinkButton label={copy.dogPage.addDetails} onPress={edit} />}
      </View>
      {own ? (
        <>
          <Section kind="preventive" target={section} scroll={scroll}>
            <PreventiveSection petId={id} records={own.preventive} />
          </Section>
          <Section kind="grooming" target={section} scroll={scroll}>
            <VisitSection kind="grooming" petId={id} visits={own.visits} />
          </Section>
          <Section kind="emergency" target={section} scroll={scroll}>
            <VisitSection kind="emergency" petId={id} visits={own.visits} />
          </Section>
          <Section kind="hospital" target={section} scroll={scroll}>
            <VisitSection kind="hospital" petId={id} visits={own.visits} />
          </Section>
          <Section kind="lab" target={section} scroll={scroll}>
            <LabSection labs={own.labs} petId={id} />
          </Section>
          <Section kind="weight" target={section} scroll={scroll}>
            <WeightSection petId={id} unit={profile?.preferredUnit} weights={own.weights} />
          </Section>
        </>
      ) : (
        <Loading failed={failed} height={200} />
      )}
      {pet.ownerId === user?.uid && <LinkButton danger label={copy.dogPage.deleteDog(name)} onPress={confirmDelete} />}
      <ShareSheet open={sharing} pet={pet} onClose={() => setSharing(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 16,
  },
  back: {
    alignSelf: 'flex-start',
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
  label: {
    ...typography.label,
    color: colors.textMuted,
  },
  value: {
    ...typography.body,
    color: colors.text,
  },
});
