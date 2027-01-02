import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, type TextInputInstance } from 'react-native';

import { Choices } from '@/components/Choices';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DateField } from '@/components/DateField';
import { showDialog } from '@/components/DialogHost';
import { showToast } from '@/components/Toast';
import { AuthField } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Pet } from '@/features/pets/petSchema';
import { copy } from '@/lib/copy';
import { formatDate, todayDateOnly } from '@/lib/dates';
import { displayUnit, formatWeight, shownWeight, type EntryUnit } from '@/lib/units';

import { RecordForm } from './RecordForm';
import { weightSeries } from './selectors';
import type { Weight } from './types';
import { parseWeightKg, saveWeight, weightErrors, weightOn } from './weights';

type Field = 'weightKg' | 'note';
// weights: every saved weight of the dog, to find the one on the chosen date.
type Props = { pet: Pet; weights: Weight[]; weight?: Weight };

// With a weight the form edits it, without one it adds a new one.
export function WeightForm({ pet, weights, weight }: Props) {
  const router = useRouter();
  const { profile, retryProfile } = useAuth();
  // The entry as it was when the form opened. Comparing with a newer one would undo the other furparent's changes.
  const [original] = useState(weight);
  // Fixed while the form is open, so a profile that arrives late never turns typed kilograms into pounds.
  const [preferred] = useState(profile?.preferredUnit ?? 'kg');
  // A new weight starts in the unit that the last one shows in.
  const [unit, setUnit] = useState<EntryUnit>(() => {
    const like = weight ?? weightSeries(weights, 1).at(0);
    return like ? displayUnit(like.weightKg, preferred) : preferred;
  });
  const savedIn = (shown: EntryUnit) => original && String(shownWeight(original.weightKg, shown));
  const [date, setDate] = useState(weight?.date ?? todayDateOnly());
  const [typed, setTyped] = useState(savedIn(unit) ?? '');
  const [note, setNote] = useState(weight?.note ?? '');
  // Errors show after leaving a filled-in field, and everywhere after trying to save.
  const [left, setLeft] = useState<Field[]>([]);
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState('');
  // The saved weight of the chosen date, while the form asks whether to replace it.
  const [taken, setTaken] = useState<Weight>();
  const submitted = useRef(false);
  const weightRef = useRef<TextInputInstance>(null);

  // Reading an untouched number back from pounds would change the stored kilograms a little.
  const weightKg = original && typed === savedIn(unit) ? original.weightKg : parseWeightKg(typed, unit);
  // A saved date is locked, so it must never block an edit.
  const found = weightErrors({ date, weightKg, note }, original?.date ?? todayDateOnly(), unit);
  const errors = tried ? found : {};
  const invalid = Object.keys(found).length > 0;

  function changeUnit(next: EntryUnit) {
    // An untouched weight is converted. A typed number stays, because only its unit was wrong.
    if (typed === savedIn(unit)) setTyped(savedIn(next) ?? typed);
    setUnit(next);
  }

  function save(replacing?: Weight) {
    // A ref, because a second tap can arrive before the screen closes.
    if (submitted.current) return;
    setTried(true);
    if (invalid || weightKg === undefined) {
      if (found.weightKg) weightRef.current?.focus();
      return;
    }
    if (!profile) {
      setMessage(copy.auth.profile.failed);
      retryProfile();
      return;
    }
    const existing = original ?? replacing;
    const sameDate = existing ? undefined : weightOn(weights, date);
    if (sameDate) {
      Keyboard.dismiss();
      setTaken(sameDate);
      return;
    }
    submitted.current = true;
    // The change shows at once. Offline, this promise settles only after reconnecting.
    saveWeight(pet.id, { date, weightKg, note: note.trim() || null }, existing, profile).catch(() =>
      showDialog({ title: copy.petForm.notSaved(copy.add.weight), body: copy.errors.saveFailed }),
    );
    showToast(copy.toasts.saved);
    router.back();
  }

  const field = (key: Field, value: string, set: (text: string) => void) => ({
    labelAbove: true,
    value,
    error: errors[key] ?? (value && left.includes(key) ? found[key] : undefined),
    onBlur: () => setLeft((current) => [...current, key]),
    onChangeText: (text: string) => {
      set(text);
      setMessage('');
    },
  });

  return (
    <RecordForm
      title={original ? copy.weight.editTitle : copy.weight.addTitle}
      dog={pet.name}
      lockedDate={original?.date}
      message={tried && invalid ? copy.petForm.checkFields : message}
      onSave={() => save()}
    >
      {!original && (
        <DateField
          required
          label={copy.visit.date}
          value={date}
          max={todayDateOnly()}
          error={errors.date}
          onChange={(next) => next && setDate(next)}
        />
      )}
      <AuthField
        {...field('weightKg', typed, setTyped)}
        ref={weightRef}
        keyboardType="decimal-pad"
        label={copy.weight.field(unit)}
      />
      <Choices
        label={copy.weight.unit}
        options={[
          [preferred, preferred],
          ['g', 'g'],
        ]}
        value={unit}
        onChange={changeUnit}
      />
      <AuthField {...field('note', note, setNote)} multiline label={copy.preventive.note} />
      <ConfirmDialog
        open={taken !== undefined}
        title={copy.weight.replaceTitle}
        confirm={copy.weight.replace}
        onCancel={() => setTaken(undefined)}
        onConfirm={() => {
          setTaken(undefined);
          save(taken);
        }}
      >
        {taken && copy.weight.replaceBody(formatDate(taken.date), formatWeight(taken.weightKg, unit))}
      </ConfirmDialog>
    </RecordForm>
  );
}
