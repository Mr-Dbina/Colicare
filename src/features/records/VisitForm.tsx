import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { Choices } from '@/components/Choices';
import { DateField } from '@/components/DateField';
import { showDialog } from '@/components/DialogHost';
import { Screen } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { AuthField, LinkButton, SubmitButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Pet } from '@/features/pets/petSchema';
import { GROOMING_SERVICES, type VisitKind } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { formatDate, todayDateOnly } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { MedicineList } from './MedicineList';
import type { EmergencyInput, GroomingInput, HospitalInput, Visit, VisitInput } from './types';
import { addVisit, newVisit, updateVisit, VISIT_TEXTS, visitErrors, visitText, type VisitText } from './visits';

const ONE_LINE: VisitText[] = ['clinic', 'doctor', 'groomer'];

type Changes = Partial<Omit<HospitalInput, 'kind'> & Omit<EmergencyInput, 'kind'> & Omit<GroomingInput, 'kind'>>;
type Props = { pet: Pet; kind: VisitKind; visit?: Visit };

// With a visit the form edits it, without one it adds a new visit of that kind.
export function VisitForm({ pet, kind, visit }: Props) {
  const router = useRouter();
  const { profile, retryProfile } = useAuth();
  // The visit as it was when the form opened. Comparing with a newer one would undo the other furparent's changes.
  const [original] = useState(visit);
  const [input, setInput] = useState<VisitInput>(() => visit ?? newVisit(kind, todayDateOnly()));
  // Errors show after leaving a filled-in field, and everywhere after trying to save.
  const [left, setLeft] = useState<VisitText[]>([]);
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState('');
  const submitted = useRef(false);
  const firstRef = useRef<TextInputInstance>(null);

  // A saved date is locked, so it must never block an edit.
  const found = visitErrors(input, original?.date ?? todayDateOnly());
  const errors = tried ? found : {};
  const invalid = Object.keys(found).length > 0;
  const [firstText] = VISIT_TEXTS[kind];

  function change(next: Changes) {
    setInput((current) => ({ ...current, ...next }) as VisitInput);
    setMessage('');
  }

  const text = (key: VisitText) => {
    const value = visitText(input, key);
    const oneLine = ONE_LINE.includes(key);
    return (
      <AuthField
        key={key}
        ref={key === firstText ? firstRef : undefined}
        labelAbove
        autoCapitalize={oneLine ? 'words' : 'sentences'}
        multiline={!oneLine}
        label={copy.visit.fields[key]}
        hint={key === 'whatHappened' ? copy.visit.whatHappenedHint : undefined}
        value={value}
        error={tried || (value && left.includes(key)) ? found[key] : undefined}
        onBlur={() => setLeft((current) => [...current, key])}
        onChangeText={(typed) => change({ [key]: typed })}
      />
    );
  };

  function save() {
    // A ref, because a second tap can arrive before the screen closes.
    if (submitted.current) return;
    setTried(true);
    if (invalid) {
      if (found[firstText]) firstRef.current?.focus();
      return;
    }
    if (!profile) {
      setMessage(copy.auth.profile.failed);
      retryProfile();
      return;
    }
    submitted.current = true;
    // The change shows at once. Offline, this promise settles only after reconnecting.
    const saving = original ? updateVisit(pet.id, original, input, profile) : addVisit(pet.id, input, profile);
    saving.catch(() => showDialog({ title: copy.petForm.notSaved(copy.add[kind]), body: copy.errors.saveFailed }));
    showToast(copy.toasts.saved);
    router.back();
  }

  return (
    <Screen>
      <View style={styles.back}>
        <LinkButton label={copy.petForm.back} onPress={() => router.back()} />
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          {copy.visit[original ? 'editTitle' : 'addTitle'][kind]}
        </Text>
        <Text style={styles.muted}>{pet.name}</Text>
      </View>
      {original && (
        <View>
          <Text style={styles.locked}>{formatDate(original.date)}</Text>
          <Text style={styles.muted}>{copy.validation.visitDateLocked}</Text>
        </View>
      )}
      <View>
        {!original && (
          <DateField
            required
            label={copy.visit.date}
            value={input.date}
            max={todayDateOnly()}
            error={errors.date}
            onChange={(date) => date && change({ date })}
          />
        )}
        {input.kind === 'emergency' && (
          <DateField
            label={copy.visit.time}
            mode="time"
            value={input.time}
            error={errors.time}
            onChange={(time) => change({ time })}
          />
        )}
        {VISIT_TEXTS[kind].map(text)}
        {input.kind === 'grooming' ? (
          <>
            <View style={styles.services}>
              <Choices
                label={copy.visit.services}
                options={GROOMING_SERVICES.map((service) => [service, copy.visit.serviceNames[service]] as const)}
                value={input.services}
                error={errors.services}
                onChange={(service) =>
                  change({
                    services: input.services.includes(service)
                      ? input.services.filter((other) => other !== service)
                      : [...input.services, service],
                  })
                }
              />
            </View>
            <DateField
              label={copy.visit.nextGroomDate}
              value={input.nextGroomDate}
              error={errors.nextGroomDate}
              onChange={(nextGroomDate) => change({ nextGroomDate })}
            />
          </>
        ) : (
          <DateField
            label={copy.visit.followUpDate}
            value={input.followUpDate}
            error={errors.followUpDate}
            onChange={(followUpDate) => change({ followUpDate })}
          />
        )}
        {text('notes')}
      </View>
      {input.kind !== 'grooming' && (
        <MedicineList medicines={input.medicines} showErrors={tried} onChange={(medicines) => change({ medicines })} />
      )}
      <SubmitButton label={copy.preventive.save} busy={false} onPress={save} />
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {tried && invalid ? copy.petForm.checkFields : message}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: 'flex-start',
  },
  title: {
    ...typography.h1,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  locked: {
    ...typography.h3,
    color: colors.text,
  },
  services: {
    marginBottom: 12,
  },
  message: {
    ...typography.body,
    color: colors.danger,
    textAlign: 'center',
  },
});
