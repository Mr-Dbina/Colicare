import { useState } from 'react';
import { Keyboard } from 'react-native';

import { copy } from '@/lib/copy';
import { formatDate, formatTime, isValidDateOnly, pad2 } from '@/lib/dates';

import { CalendarDialog } from './CalendarDialog';
import { PickerField } from './PickerField';
import { TimeDialog } from './TimeDialog';

type Props = {
  label: string;
  value: string | null;
  // With time, the value is HH:mm.
  mode?: 'date' | 'time';
  // The first and last day that can be picked.
  min?: string;
  max?: string;
  // Hides the Clear link.
  required?: boolean;
  error?: string;
  onChange: (value: string | null) => void;
};

function timeNow() {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function DateField({ label, value, mode = 'date', min, max, required = false, error, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const time = mode === 'time';
  const date = value !== null && (time || isValidDateOnly(value)) ? value : null;
  const text = date ? (time ? formatTime(date) : formatDate(date)) : copy.dateField[time ? 'emptyTime' : 'empty'];
  // Mounted only while open, so it always starts from the current value.
  const dialog = {
    title: label,
    onCancel: () => setOpen(false),
    onPick: (picked: string) => {
      setOpen(false);
      onChange(picked);
    },
  };

  return (
    <>
      <PickerField
        label={label}
        text={text}
        empty={!date}
        icon={time ? 'time-outline' : 'calendar-outline'}
        error={error}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        onClear={value !== null && !required ? () => onChange(null) : undefined}
      />
      {open &&
        (time ? (
          <TimeDialog {...dialog} value={date ?? timeNow()} />
        ) : (
          <CalendarDialog {...dialog} value={date} min={min} max={max} />
        ))}
    </>
  );
}
