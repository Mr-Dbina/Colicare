import { requestWidgetUpdate, type WidgetTaskHandlerProps } from 'react-native-android-widget';

import type { Pet } from '@/features/pets/petSchema';
import { watchMyPets } from '@/features/pets/pets';
import type { RecordsByPet } from '@/features/records/selectors';
import { watchSub } from '@/features/records/store';
import type { PetRecords } from '@/features/records/types';
import { todayDateOnly } from '@/lib/dates';
import { auth, loadProfile, watchUser, type User } from '@/lib/firebase';

import { PetWidget, type WidgetState } from './PetWidget';
import { widgetPets } from './summary';

// Must match the widget name in app.config.ts.
const WIDGET_NAME = 'PetCare';

// Does nothing when the widget is not on the home screen.
export async function updateWidget(state: WidgetState): Promise<void> {
  try {
    await requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => <PetWidget state={state} /> });
  } catch (error) {
    // The app works without the widget, and the next change tries again.
    console.warn('The widget was not updated.', error);
  }
}

// The first answer of a listener, which then stops.
function first<T>(watch: (onValue: (value: T) => void, onError: (error: unknown) => void) => () => void): Promise<T> {
  let stop = () => {};
  return new Promise<T>((resolve, reject) => {
    stop = watch(resolve, reject);
  }).finally(() => stop());
}

// shortcut: listeners answer from the phone's cache first, so a co-parent's change shows only after
// the app was opened. Read from the server here if that is too late.
async function load(): Promise<WidgetState> {
  const user = await first<User | null>(watchUser);
  if (!user) return 'signedOut';
  const [{ preferredUnit }, pets] = await Promise.all([
    loadProfile(user),
    first<Pet[]>((onPets, onError) => watchMyPets(user.uid, onPets, onError)),
  ]);
  const records: RecordsByPet = {};
  await Promise.all(
    pets.map(async ({ id }) => {
      const rows = <S extends keyof PetRecords>(sub: S) =>
        first<PetRecords[S]>((onRows, onError) => watchSub(id, sub, onRows, onError));
      const [preventive, visits, weights] = await Promise.all([rows('preventive'), rows('visits'), rows('weights')]);
      records[id] = { preventive, visits, weights, labs: [], members: [] };
    }),
  );
  // Signed out while this was loading.
  if (auth.currentUser?.uid !== user.uid) return 'signedOut';
  return widgetPets(pets, records, preferredUnit, todayDateOnly()) ?? 'failed';
}

// Android runs this without opening the app, so a due date that passes also changes the widget.
export async function widgetTask({
  widgetAction,
  renderWidget,
}: Pick<WidgetTaskHandlerProps, 'widgetAction' | 'renderWidget'>): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED') return;
  // An old "up to date" could be wrong, so a failure replaces it.
  const state = await load().catch((error: unknown): WidgetState => {
    console.warn('The widget could not read the records.', error);
    return 'failed';
  });
  renderWidget(<PetWidget state={state} />);
}
