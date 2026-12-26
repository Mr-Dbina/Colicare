import { useState } from 'react';
import { StyleSheet, Text, View, type TextInputProps } from 'react-native';

import { Choices } from '@/components/Choices';
import { cardStyle } from '@/components/Screen';
import { AuthField, LinkButton } from '@/features/auth/AuthControls';
import { MAX_MEDICINES, MEDICINE_ROUTES } from '@/lib/constants';
import { copy } from '@/lib/copy';
import type { Errors } from '@/lib/fields';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import type { Medicine } from './types';
import { addMedicine, medicineErrors, removeMedicine } from './visits';

export function medicineSummary({ dose, route, frequency, days }: Medicine): string {
  return [dose, route && copy.visit.routes[route], frequency, days && copy.visit.forDays(days)]
    .filter(Boolean)
    .join(' · ');
}

type FieldsProps = { medicine: Medicine; errors: Errors; onChange: (next: Partial<Medicine>) => void };

function MedicineFields({ medicine, errors, onChange }: FieldsProps) {
  const text = (key: keyof typeof copy.visit.medicine, input?: TextInputProps) => (
    <AuthField
      {...input}
      labelAbove
      label={copy.visit.medicine[key]}
      value={medicine[key] ?? ''}
      error={errors[key]}
      onChangeText={(value) => onChange({ [key]: value })}
    />
  );
  return (
    <View>
      {text('name', { autoCapitalize: 'words' })}
      {text('dose')}
      <View style={styles.route}>
        <Choices
          label={copy.visit.route}
          options={MEDICINE_ROUTES.map((route) => [route, copy.visit.routes[route]] as const)}
          value={medicine.route}
          // It is optional, so tapping the chosen one clears it.
          onChange={(route) => onChange({ route: route === medicine.route ? null : route })}
        />
      </View>
      {text('frequency')}
      <AuthField
        labelAbove
        keyboardType="number-pad"
        label={copy.visit.days}
        maxLength={3}
        value={medicine.days === null ? '' : String(medicine.days)}
        error={errors.days}
        onChangeText={(value) => {
          const digits = value.replace(/\D/g, '');
          onChange({ days: digits ? Number(digits) : null });
        }}
      />
      {text('response', { multiline: true })}
    </View>
  );
}

type Props = { medicines: Medicine[]; showErrors: boolean; onChange: (medicines: Medicine[]) => void };

// One medicine is open at a time, so ten of them stay easy to scroll.
export function MedicineList({ medicines, showErrors, onChange }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const full = medicines.length >= MAX_MEDICINES;

  function remove(index: number) {
    onChange(removeMedicine(medicines, index));
    if (open !== null && index <= open) setOpen(index === open ? null : open - 1);
  }

  return (
    <View style={styles.list}>
      <Text accessibilityRole="header" style={styles.title}>
        {copy.visit.medicines}
      </Text>
      {medicines.map((medicine, index) => {
        const name = medicine.name.trim() || copy.visit.newMedicine(index + 1);
        const summary = medicineSummary(medicine);
        const errors = showErrors ? medicineErrors(medicine) : {};
        const [error] = Object.values(errors);
        return (
          <View key={index} style={styles.medicine}>
            <Text style={styles.name}>{name}</Text>
            {index === open ? (
              <MedicineFields
                medicine={medicine}
                errors={errors}
                onChange={(next) =>
                  onChange(medicines.map((other, position) => (position === index ? { ...other, ...next } : other)))
                }
              />
            ) : (
              <>
                {summary !== '' && <Text style={styles.muted}>{summary}</Text>}
                {medicine.response && <Text style={styles.muted}>{medicine.response}</Text>}
                {error && <Text style={styles.error}>{error}</Text>}
              </>
            )}
            <View style={styles.actions}>
              <LinkButton
                context={name}
                label={index === open ? copy.visit.closeMedicine : copy.preventive.edit}
                onPress={() => setOpen(index === open ? null : index)}
              />
              <LinkButton danger context={name} label={copy.visit.removeMedicine} onPress={() => remove(index)} />
            </View>
          </View>
        );
      })}
      <LinkButton
        disabled={full}
        label={copy.visit.addMedicine}
        onPress={() => {
          onChange(addMedicine(medicines));
          setOpen(medicines.length);
        }}
      />
      {full && <Text style={styles.limit}>{copy.validation.tooManyMedicines}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  title: {
    ...typography.h3,
    color: colors.text,
  },
  medicine: {
    ...cardStyle,
    gap: 4,
    padding: 16,
  },
  route: {
    marginBottom: 12,
  },
  name: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  error: {
    ...typography.body,
    color: colors.danger,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 16,
  },
  limit: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
