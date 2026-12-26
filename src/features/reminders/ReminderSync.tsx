import { useEffect, useEffectEvent, useRef } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { useData } from '@/features/records/DataProvider';
import { useNow } from '@/lib/useNow';

import { planReminders } from './planner';
import { syncReminders } from './scheduler';

// Every add, edit, Mark done and delete, also by the other furparent, arrives here as new data.
// It does not cancel on unmount: Android also unmounts the app when it is closed.
export function ReminderSync() {
  const { pets, records } = useData();
  const enabled = useAuth().profile?.remindersEnabled;
  const now = useNow();
  const last = useRef('');

  const sync = useEffectEvent(() => {
    // undefined until the profile loads. Reminders that are already scheduled stay until then.
    if (enabled === undefined) return;
    if (enabled && !pets?.every(({ id }) => records[id])) return;
    // Switched off means no plans, and that cancels every reminder on this phone.
    const plans = enabled && pets ? planReminders(pets, records, new Date()) : [];
    // Firestore reports a change more than once, and most changes move no date.
    const next = JSON.stringify([now, plans]);
    if (next === last.current) return;
    last.current = next;
    void syncReminders(plans);
  });
  useEffect(() => sync(), [enabled, pets, records, now]);
  return null;
}
