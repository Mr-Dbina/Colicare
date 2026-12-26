import type { Pet } from '@/features/pets/petSchema';
import { dueItems, type RecordsByPet } from '@/features/records/selectors';
import { REMINDER_HOUR } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { pad2 } from '@/lib/dates';

export type ReminderPlan = { id: string; petId: string; at: Date; title: string; body: string };

// Fixed ids: planning again replaces a reminder and never doubles it.
export function planReminders(pets: Pet[], records: RecordsByPet, now: Date): ReminderPlan[] {
  return pets.flatMap(({ id: petId, name }) => {
    const own = records[petId];
    if (!own) return [];
    return dueItems(own)
      .map(({ key, care, dueDate, label }) => ({
        id: `due_${petId}_${key}`,
        petId,
        // No zone suffix, so this is the phone's local time.
        at: new Date(`${dueDate}T${pad2(REMINDER_HOUR)}:00:00`),
        title: copy.reminders.title(name),
        body: label ? `${copy.care[care]}: ${label}` : copy.care[care],
      }))
      .filter(({ at }) => at > now);
  });
}
