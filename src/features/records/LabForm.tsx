import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { type TextInputInstance, type TextInputProps } from 'react-native';

import { DateField } from '@/components/DateField';
import { showDialog } from '@/components/DialogHost';
import { showToast } from '@/components/Toast';
import { AuthField } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Pet } from '@/features/pets/petSchema';
import { copy } from '@/lib/copy';
import { todayDateOnly } from '@/lib/dates';

import { addLab, labErrors, updateLab } from './labs';
import { RecordForm } from './RecordForm';
import type { Lab, LabInput } from './types';
import { UnitField } from './UnitField';

type TextKey = keyof typeof copy.lab.fields;
const TEXTS: [TextKey, TextInputProps][] = [
  ['testName', { autoCapitalize: 'words' }],
  ['value', { autoCorrect: false }],
  ['unit', {}],
  ['referenceRange', { autoCorrect: false }],
  ['note', { multiline: true }],
];

// With a lab result the form edits it, without one it adds a new one.
export function LabForm({ pet, lab }: { pet: Pet; lab?: Lab }) {
  const router = useRouter();
  const { profile, retryProfile } = useAuth();
  // The result as it was when the form opened. Comparing with a newer one would undo the other furparent's changes.
  const [original] = useState(lab);
  const [input, setInput] = useState<LabInput>(
    () => lab ?? { date: todayDateOnly(), testName: '', value: null, unit: null, referenceRange: null, note: null },
  );
  // Errors show after leaving a filled-in field, and everywhere after trying to save.
  const [left, setLeft] = useState<TextKey[]>([]);
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState('');
  const submitted = useRef(false);
  const nameRef = useRef<TextInputInstance>(null);

  // The other furparent can be a day ahead, and that date must not block an edit.
  const today = todayDateOnly();
  const max = original && original.date > today ? original.date : today;
  const found = labErrors(input, max);
  const invalid = Object.keys(found).length > 0;

  function change(next: Partial<LabInput>) {
    setInput((current) => ({ ...current, ...next }));
    setMessage('');
  }

  function save() {
    // A ref, because a second tap can arrive before the screen closes.
    if (submitted.current) return;
    setTried(true);
    if (invalid) {
      if (found.testName) nameRef.current?.focus();
      return;
    }
    if (!profile) {
      setMessage(copy.auth.profile.failed);
      retryProfile();
      return;
    }
    submitted.current = true;
    // The change shows at once. Offline, this promise settles only after reconnecting.
    const saving = original ? updateLab(pet.id, original, input, profile) : addLab(pet.id, input, profile);
    saving.catch(() => showDialog({ title: copy.petForm.notSaved(copy.add.lab), body: copy.errors.saveFailed }));
    showToast(copy.toasts.saved);
    router.back();
  }

  return (
    <RecordForm
      title={original ? copy.lab.editTitle : copy.lab.addTitle}
      dog={pet.name}
      message={tried && invalid ? copy.petForm.checkFields : message}
      onSave={save}
    >
      <DateField
        required
        label={copy.visit.date}
        value={input.date}
        max={max}
        error={tried ? found.date : undefined}
        onChange={(date) => date && change({ date })}
      />
      {TEXTS.map(([key, props]) => {
        const error = tried || (input[key] && left.includes(key)) ? found[key] : undefined;
        const onBlur = () => setLeft((current) => [...current, key]);
        if (key === 'unit')
          return (
            <UnitField
              key={key}
              value={input.unit}
              error={error}
              onBlur={onBlur}
              onChange={(unit) => change({ unit })}
            />
          );
        return (
          <AuthField
            key={key}
            {...props}
            ref={key === 'testName' ? nameRef : undefined}
            labelAbove
            label={copy.lab.fields[key]}
            value={input[key] ?? ''}
            error={error}
            onBlur={onBlur}
            onChangeText={(text) => change({ [key]: text })}
          />
        );
      })}
    </RecordForm>
  );
}
