import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { Choices } from '@/components/Choices';
import { DateField } from '@/components/DateField';
import { showDialog } from '@/components/DialogHost';
import { Screen } from '@/components/Screen';
import { showToast } from '@/components/Toast';
import { AuthField, LinkButton, SubmitButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Pet } from '@/features/pets/petSchema';
import { DEFAULT_INTERVAL_MONTHS, PREVENTIVE_TYPES, type PreventiveType } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { todayDateOnly } from '@/lib/dates';
import type { Errors } from '@/lib/fields';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { useData } from './DataProvider';
import { addPreventive, markDoneInput, preventiveErrors, updatePreventive, withNextDue } from './preventive';
import { vaccineNames } from './selectors';
import type { Preventive, PreventiveInput } from './types';

function firstInput(type: PreventiveType, record: Preventive | undefined, markDone: boolean): PreventiveInput {
  const today = todayDateOnly();
  if (record) return markDone ? markDoneInput(record, today) : record;
  const intervalMonths = DEFAULT_INTERVAL_MONTHS[type];
  return withNextDue({ type, name: null, doneDate: today, intervalMonths, nextDueDate: today, note: null });
}

type Props = { pet: Pet; type: PreventiveType; record?: Preventive; markDone?: boolean };

// With a record the form edits it, or with markDone adds the next one. Without a record it adds a first one.
export function PreventiveForm({ pet, type, record, markDone = false }: Props) {
  const router = useRouter();
  const { profile, retryProfile } = useAuth();
  const { records } = useData();
  // The record as it was when the form opened. Comparing with a newer one would undo the other furparent's changes.
  const [original] = useState(record);
  const [input, setInput] = useState(() => firstInput(type, record, markDone));
  const [months, setMonths] = useState(String(input.intervalMonths));
  // A date picked by hand, now or before, is never replaced.
  const [duePicked, setDuePicked] = useState(() => withNextDue(input).nextDueDate !== input.nextDueDate);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState('');
  const submitted = useRef(false);
  const nameRef = useRef<TextInputInstance>(null);

  const typed = (input.name ?? '').trim().toLowerCase();
  const names = vaccineNames(records);
  const suggestions = names.some((name) => name.toLowerCase() === typed)
    ? []
    : names.filter((name) => name.toLowerCase().includes(typed));

  const check = () => preventiveErrors(input, todayDateOnly());

  function change(next: Partial<PreventiveInput>) {
    const picked = duePicked || next.nextDueDate !== undefined;
    setDuePicked(picked);
    setInput((current) => {
      const merged = { ...current, ...next };
      return picked ? merged : withNextDue(merged);
    });
    setErrors((current) =>
      // The next due error also depends on the done date.
      Object.fromEntries(Object.entries(current).filter(([key]) => !(key in next) && key !== 'nextDueDate')),
    );
    setMessage('');
  }

  function changeMonths(text: string) {
    setMonths(text);
    change({ intervalMonths: /^\d+$/.test(text) ? Number(text) : NaN });
  }

  function changeType(next: PreventiveType) {
    if (next === input.type) return;
    setMonths(String(DEFAULT_INTERVAL_MONTHS[next]));
    change({ type: next, name: null, intervalMonths: DEFAULT_INTERVAL_MONTHS[next] });
  }

  const field = (key: 'name' | 'intervalMonths' | 'note', value: string) => ({
    label: copy.preventive[key],
    labelAbove: true,
    value,
    error: errors[key],
    onBlur: () => {
      const error = check()[key];
      if (value && error) setErrors((current) => ({ ...current, [key]: error }));
    },
  });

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
    const saving =
      original && !markDone
        ? updatePreventive(pet.id, original, input, profile)
        : addPreventive(pet.id, input, profile);
    const care = input.name?.trim() || copy.care[input.type];
    saving.catch(() => showDialog({ title: copy.petForm.notSaved(care), body: copy.errors.saveFailed }));
    showToast(copy.toasts.saved);
    router.back();
  }

  const title = markDone ? copy.home.markDone : original ? copy.preventive.editTitle : copy.preventive.addTitle;
  const lockedType = markDone && input.name ? `${copy.care[input.type]}: ${input.name}` : copy.care[input.type];

  return (
    <Screen>
      <View style={styles.back}>
        <LinkButton label={copy.petForm.back} onPress={() => router.back()} />
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.dog}>{pet.name}</Text>
      </View>
      {original ? (
        <Text style={styles.locked}>{lockedType}</Text>
      ) : (
        <Choices
          label={copy.preventive.type}
          options={PREVENTIVE_TYPES.map((option) => [option, copy.care[option]] as const)}
          value={input.type}
          onChange={changeType}
        />
      )}
      <View>
        {input.type === 'vaccine' && !markDone && (
          <>
            <AuthField
              {...field('name', input.name ?? '')}
              ref={nameRef}
              autoCapitalize="words"
              autoCorrect={false}
              onChangeText={(name) => change({ name })}
            />
            {suggestions.length > 0 && (
              <View style={styles.suggestions}>
                <Text style={styles.hint}>{copy.preventive.savedNames}</Text>
                {suggestions.map((name) => (
                  <Pressable
                    key={name}
                    accessibilityRole="button"
                    onPress={() => change({ name })}
                    style={styles.suggestion}
                  >
                    <Text style={styles.suggestionText}>{name}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}
        <DateField
          required
          label={copy.preventive.doneDate}
          value={input.doneDate}
          max={todayDateOnly()}
          error={errors.doneDate}
          onChange={(doneDate) => doneDate && change({ doneDate })}
        />
        <AuthField {...field('intervalMonths', months)} keyboardType="number-pad" onChangeText={changeMonths} />
        <DateField
          required
          label={copy.preventive.nextDueDate}
          value={input.nextDueDate}
          error={errors.nextDueDate}
          onChange={(nextDueDate) => nextDueDate && change({ nextDueDate })}
        />
        <AuthField {...field('note', input.note ?? '')} multiline onChangeText={(note) => change({ note })} />
      </View>
      <SubmitButton label={copy.preventive.save} busy={false} onPress={save} />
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
  dog: {
    ...typography.body,
    color: colors.textMuted,
  },
  locked: {
    ...typography.h3,
    color: colors.text,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  hint: {
    ...typography.label,
    width: '100%',
    marginHorizontal: 22,
    color: colors.textMuted,
  },
  suggestion: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: colors.surface2,
  },
  suggestionText: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  message: {
    ...typography.body,
    color: colors.danger,
    textAlign: 'center',
  },
});
