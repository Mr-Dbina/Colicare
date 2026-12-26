import type * as Scheduler from '../scheduler';

type Request = { identifier: string; trigger: { date: Date } };

const mockScheduled = new Map<string, Request>();
const mockGet = jest.fn();
const mockAsk = jest.fn();
const mockSchedule = jest.fn(async (request: Request) => {
  mockScheduled.set(request.identifier, request);
});

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: () => mockGet(),
  requestPermissionsAsync: () => mockAsk(),
  getAllScheduledNotificationsAsync: async () => [...mockScheduled.values()],
  scheduleNotificationAsync: (request: Request) => mockSchedule(request),
  cancelScheduledNotificationAsync: async (id: string) => void mockScheduled.delete(id),
  cancelAllScheduledNotificationsAsync: async () => mockScheduled.clear(),
}));

const GRANTED = { granted: true, canAskAgain: true };
// Android 13 says "denied" even when it was never asked. Only canAskAgain tells the two apart.
const NOT_ASKED = { granted: false, status: 'denied', canAskAgain: true };
const BLOCKED = { granted: false, status: 'denied', canAskAgain: false };
const plan = (id: string, day = 27) => ({
  id,
  petId: 'luca',
  at: new Date(2026, 11, day, 9),
  title: 'Luca has care due today',
  body: 'Deworming',
});
const ids = () => [...mockScheduled.keys()].sort();

let scheduler: typeof Scheduler;
beforeEach(() => {
  mockScheduled.clear();
  mockGet.mockReset().mockResolvedValue(GRANTED);
  mockAsk.mockReset().mockResolvedValue(GRANTED);
  mockSchedule.mockClear();
  // A fresh copy each time, because it remembers that it already asked.
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- import() is not isolated by Jest
    scheduler = require('../scheduler');
  });
});

describe('reminder scheduler', () => {
  it('schedules each plan at its time under its fixed id', async () => {
    await scheduler.syncReminders([plan('a'), plan('b', 28)]);
    expect(ids()).toEqual(['a', 'b']);
    expect(mockScheduled.get('a')).toMatchObject({
      content: { title: 'Luca has care due today', body: 'Deworming' },
      trigger: { type: 'date', date: new Date(2026, 11, 27, 9), channelId: 'care-reminders' },
    });
  });

  it('moves a changed reminder and cancels one that is no longer due', async () => {
    await scheduler.syncReminders([plan('a'), plan('b')]);
    await scheduler.syncReminders([plan('a', 30)]);
    expect(ids()).toEqual(['a']);
    expect(mockScheduled.get('a')?.trigger.date).toEqual(new Date(2026, 11, 30, 9));
  });

  it('cancels every reminder for an empty plan, also when notifications are blocked, and can add them again', async () => {
    await scheduler.syncReminders([plan('a'), plan('b')]);
    mockGet.mockResolvedValue(BLOCKED);
    await scheduler.syncReminders([]);
    expect(ids()).toEqual([]);
    mockGet.mockResolvedValue(GRANTED);
    await scheduler.syncReminders([plan('a'), plan('b')]);
    expect(ids()).toEqual(['a', 'b']);
  });

  it('tells whether notifications are allowed without asking', async () => {
    await expect(scheduler.remindersAllowed()).resolves.toBe(true);
    mockGet.mockResolvedValue(BLOCKED);
    await expect(scheduler.remindersAllowed()).resolves.toBe(false);
    expect(mockAsk).not.toHaveBeenCalled();
  });

  it('does not ask for permission while nothing is due', async () => {
    mockGet.mockResolvedValue(NOT_ASKED);
    await scheduler.syncReminders([]);
    expect(mockAsk).not.toHaveBeenCalled();
  });

  it('asks on Android 13, where a permission never asked for reads as denied', async () => {
    mockGet.mockResolvedValue(NOT_ASKED);
    await scheduler.syncReminders([plan('a')]);
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(ids()).toEqual(['a']);
  });

  it('asks once per app run, and schedules nothing after a refusal', async () => {
    mockGet.mockResolvedValue(NOT_ASKED);
    mockAsk.mockResolvedValue(NOT_ASKED);
    await scheduler.syncReminders([plan('a')]);
    await scheduler.syncReminders([plan('a'), plan('b')]);
    expect(mockAsk).toHaveBeenCalledTimes(1);
    expect(ids()).toEqual([]);
  });

  it('never asks when Android blocked asking', async () => {
    mockGet.mockResolvedValue(BLOCKED);
    await scheduler.syncReminders([plan('a')]);
    expect(mockAsk).not.toHaveBeenCalled();
    expect(ids()).toEqual([]);
  });

  it('cancels after a sync that is still running, so none survive a sign-out', async () => {
    void scheduler.syncReminders([plan('a')]);
    await scheduler.cancelReminders();
    expect(ids()).toEqual([]);
  });

  it('survives an error and works the next time', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSchedule.mockRejectedValueOnce(new Error('native'));
    await expect(scheduler.syncReminders([plan('a')])).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
    await scheduler.syncReminders([plan('a')]);
    expect(ids()).toEqual(['a']);
  });
});
