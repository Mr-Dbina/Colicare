import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { Choices } from '@/components/Choices';
import { DateField } from '@/components/DateField';
import { showDialog } from '@/components/DialogHost';
import { DogCard } from '@/components/DogCard';
import { Screen } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { AuthField, LinkButton, SubmitButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { COATS, SEXES } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { todayDateOnly } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import type { Errors } from '@/lib/fields';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { createPet, updatePet } from './pets';
import { joinBreeds, petErrors, splitBreeds, type Pet, type PetInput } from './petSchema';
import { pickPhoto } from './photo';

const EMPTY: PetInput = {
  name: '',
  photoDataUrl: null,
  breed: null,
  sex: 'unknown',
  birthDate: null,
  color: null,
  microchip: null,
  sterilized: false,
  allergies: null,
  conditions: null,
  vetName: null,
  vetPhone: null,
  insurance: null,
  notes: null,
  coat: 'charcoal',
};

type TextKey =
  'breed' | 'color' | 'microchip' | 'allergies' | 'conditions' | 'vetName' | 'vetPhone' | 'insurance' | 'notes';
const DETAILS: [TextKey, TextInputProps][] = [
  ['color', {}],
  ['microchip', { autoCapitalize: 'characters', autoCorrect: false }],
  ['allergies', { multiline: true }],
  ['conditions', { multiline: true }],
  ['vetName', { autoCapitalize: 'words' }],
  ['vetPhone', { keyboardType: 'phone-pad' }],
  ['insurance', {}],
  ['notes', { multiline: true }],
];

// With a dog the form edits it, without one it adds a new dog.
export function PetForm({ pet: saved }: { pet?: Pet }) {
  const router = useRouter();
  const { profile, retryProfile } = useAuth();
  // The dog as it was when the form opened. Comparing with a newer one would undo the other furparent's changes.
  const [original] = useState(saved);
  const [pet, setPet] = useState<PetInput>({ ...EMPTY, ...saved });
  const [breeds, setBreeds] = useState(() => splitBreeds(pet.breed));
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState('');
  const [picking, setPicking] = useState(false);
  const submitted = useRef(false);
  const nameRef = useRef<TextInputInstance>(null);

  const check = () => petErrors(pet, todayDateOnly());

  function set<K extends keyof PetInput>(key: K, value: PetInput[K]) {
    setPet((current) => ({ ...current, [key]: value }));
    setErrors(({ [key]: _fixed, ...others }) => others);
    setMessage('');
  }

  const bind = (key: TextKey | 'name') => ({
    label: copy.petForm[key],
    labelAbove: true,
    value: pet[key] ?? '',
    error: errors[key],
    onChangeText: (text: string) => set(key, text),
    onBlur: () => {
      const error = check()[key];
      if (pet[key] && error) setErrors((current) => ({ ...current, [key]: error }));
    },
  });

  const breedError = errors.breed && breeds.length > 1 ? copy.petForm.breedsTooLong : errors.breed;

  // The saved text changes only when a breed does, so opening and saving a dog never rewrites it.
  function changeBreeds(next: string[]) {
    setBreeds(next);
    set('breed', joinBreeds(next));
  }

  async function choosePhoto() {
    setPicking(true);
    try {
      const photo = await pickPhoto();
      if (photo) set('photoDataUrl', photo);
    } catch (error) {
      setErrors((current) => ({ ...current, photoDataUrl: toAppError(error).message }));
    } finally {
      setPicking(false);
    }
  }

  function save() {
    // A ref, because a second tap can arrive before the screen closes.
    if (submitted.current) return;
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage(copy.petForm.checkFields);
      if (found.name) nameRef.current?.focus();
      return;
    }
    if (!profile) {
      setMessage(copy.auth.profile.failed);
      retryProfile();
      return;
    }
    submitted.current = true;
    // The change shows at once. Offline, this promise settles only after reconnecting.
    const saving = original ? updatePet(original, pet, profile) : createPet(pet, profile).saved;
    saving.catch(() => showDialog({ title: copy.petForm.notSaved(pet.name.trim()), body: copy.errors.saveFailed }));
    showToast(copy.toasts.saved);
    router.back();
  }

  return (
    <Screen>
      <View style={styles.back}>
        <LinkButton label={copy.petForm.back} onPress={() => router.back()} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {original ? copy.petForm.editTitle : copy.petForm.title}
      </Text>
      <DogCard dog={pet} />
      <View style={styles.photoActions}>
        <LinkButton label={copy.petForm.choosePhoto} disabled={picking} onPress={() => void choosePhoto()} />
        {pet.photoDataUrl && <LinkButton label={copy.petForm.removePhoto} onPress={() => set('photoDataUrl', null)} />}
      </View>
      {errors.photoDataUrl && (
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {errors.photoDataUrl}
        </Text>
      )}
      <Choices
        label={copy.petForm.coat}
        options={COATS.map((coat) => [coat, copy.petForm.coats[coat]] as const)}
        value={pet.coat}
        onChange={(coat) => set('coat', coat)}
      />
      <View>
        <AuthField {...bind('name')} ref={nameRef} autoCapitalize="words" />
        {breeds.map((breed, index) => {
          const label = index === 0 ? copy.petForm.breed : copy.petForm.breedNumber(index + 1);
          return (
            <View key={index}>
              <AuthField
                {...bind('breed')}
                label={label}
                value={breed}
                error={index === breeds.length - 1 ? breedError : undefined}
                onChangeText={(text) => changeBreeds(breeds.map((other, at) => (at === index ? text : other)))}
                autoCapitalize="words"
              />
              {breeds.length > 1 && (
                <LinkButton
                  danger
                  context={breed.trim() || label}
                  label={copy.petForm.removeBreed}
                  onPress={() => changeBreeds(breeds.filter((_, at) => at !== index))}
                />
              )}
            </View>
          );
        })}
        <LinkButton label={copy.petForm.addBreed} onPress={() => setBreeds([...breeds, ''])} />
        <DateField
          label={copy.petForm.birthDate}
          value={pet.birthDate}
          max={todayDateOnly()}
          error={errors.birthDate}
          onChange={(birthDate) => set('birthDate', birthDate)}
        />
      </View>
      <Choices
        label={copy.petForm.sex}
        options={SEXES.map((sex) => [sex, copy.petForm.sexes[sex]] as const)}
        value={pet.sex}
        onChange={(sex) => set('sex', sex)}
      />
      <Choices
        label={copy.petForm.sterilized}
        options={[
          [true, copy.petForm.yes],
          [false, copy.petForm.no],
        ]}
        value={pet.sterilized}
        onChange={(sterilized) => set('sterilized', sterilized)}
      />
      <View>
        {DETAILS.map(([key, input]) => (
          <AuthField key={key} {...input} {...bind(key)} />
        ))}
      </View>
      <SubmitButton label={copy.petForm.save} busy={false} disabled={picking} onPress={save} />
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {message}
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
  photoActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
  },
  message: {
    ...typography.body,
    color: colors.danger,
    textAlign: 'center',
  },
});
