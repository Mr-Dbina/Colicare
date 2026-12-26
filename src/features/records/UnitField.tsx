import { useState } from 'react';
import { Keyboard } from 'react-native';

import { BottomSheet, SheetAction } from '@/components/BottomSheet';
import { PickerField } from '@/components/PickerField';
import { AuthField } from '@/features/auth/AuthControls';
import { LAB_UNITS } from '@/lib/constants';
import { copy } from '@/lib/copy';

type Props = { value: string | null; error?: string; onChange: (unit: string | null) => void; onBlur: () => void };

const listed = (unit: string | null) => LAB_UNITS.some((option) => option === unit);

export function UnitField({ value, error, onChange, onBlur }: Props) {
  const [open, setOpen] = useState(false);
  // Its own state, because a custom unit can match a listed one while it is being typed.
  const [custom, setCustom] = useState(value !== null && !listed(value));

  function choose(unit: string | null, other = false) {
    setCustom(other);
    onChange(unit);
    setOpen(false);
  }

  return (
    <>
      <PickerField
        label={copy.lab.fields.unit}
        text={custom ? copy.lab.otherUnit : (value ?? copy.lab.chooseUnit)}
        empty={!custom && value === null}
        icon="chevron-down"
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        onClear={custom || value !== null ? () => choose(null) : undefined}
      />
      {custom && (
        <AuthField
          autoCapitalize="none"
          autoCorrect={false}
          labelAbove
          label={copy.lab.customUnit}
          value={value ?? ''}
          error={error}
          onBlur={onBlur}
          onChangeText={onChange}
        />
      )}
      <BottomSheet open={open} title={copy.lab.fields.unit} onClose={() => setOpen(false)}>
        {LAB_UNITS.map((unit) => (
          <SheetAction key={unit} name={unit} selected={!custom && unit === value} onPress={() => choose(unit)} />
        ))}
        <SheetAction name={copy.lab.otherUnit} selected={custom} onPress={() => choose(custom ? value : null, true)} />
      </BottomSheet>
    </>
  );
}
