import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { copy } from '@/lib/copy';

import type { ReminderPlan } from './planner';

const CHANNEL = 'care-reminders';

// Without this, a reminder that is due while the app is open is dropped.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let asked = false;
let queue = Promise.resolve();

// One job at a time, so a sync that is still running can never add a reminder after a sign-out cancelled them.
function enqueue(job: () => Promise<void>): Promise<void> {
  // The app works without reminders, and the next sync tries again.
  queue = queue.then(job).catch((error: unknown) => console.warn('Reminders were not updated.', error));
  return queue;
}

export async function remindersAllowed(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

async function allowed(): Promise<boolean> {
  // Android 13 needs a channel before it can ask.
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: copy.reminders.channel,
    importance: AndroidImportance.HIGH,
  });
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  // The status is no help: Android 13 says "denied" even when it was never asked.
  if (granted || !canAskAgain || asked) return granted;
  asked = true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

// Makes the phone's reminders match the plans.
export function syncReminders(plans: ReminderPlan[]): Promise<void> {
  return enqueue(async () => {
    const wanted = new Set(plans.map(({ id }) => id));
    for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
      if (!wanted.has(identifier)) await Notifications.cancelScheduledNotificationAsync(identifier);
    }
    if (plans.length === 0 || !(await allowed())) return;
    for (const { id, at, title, body } of plans) {
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { title, body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    }
  });
}

export function cancelReminders(): Promise<void> {
  return enqueue(() => Notifications.cancelAllScheduledNotificationsAsync());
}
