import { useEffect, useEffectEvent, useRef } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { useData } from '@/features/records/DataProvider';
import { todayDateOnly } from '@/lib/dates';
import { useNow } from '@/lib/useNow';

import { widgetPets } from './summary';
import { updateWidget } from './widget';

// Like ReminderSync: every change to the records arrives here as new data.
export function WidgetSync() {
  const { pets, records } = useData();
  const unit = useAuth().profile?.preferredUnit;
  const now = useNow();
  const last = useRef('');

  const sync = useEffectEvent(() => {
    const state = pets && unit && widgetPets(pets, records, unit, todayDateOnly(now));
    if (!state) return;
    // Coming back to the app draws again, because Android may have drawn the widget in between.
    const next = JSON.stringify([now, state]);
    if (next === last.current) return;
    last.current = next;
    void updateWidget(state);
  });
  useEffect(() => sync(), [pets, records, unit, now]);
  return null;
}
