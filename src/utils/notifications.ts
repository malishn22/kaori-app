import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { Task, Routine } from '@/types/data';
import { dateKey, nextOccurrence } from './time';

const ANDROID_CHANNEL_ID = 'task-reminders';
// appOwnership is deprecated and has been observed returning null inside real
// Expo Go clients on newer SDKs — executionEnvironment is the non-deprecated
// replacement (StoreClient covers Expo Go; Kaori has no dev-client build, so
// there's no other StoreClient case to conflate it with).
export const IS_EXPO_GO =
  Constants.appOwnership === 'expo' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// Lazily require native notification modules so they never load in Expo Go,
// where they throw at import time.
function N() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as typeof import('expo-notifications');
}

function Notifee() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@notifee/react-native') as typeof import('@notifee/react-native');
}

export function configureNotifications() {
  if (IS_EXPO_GO) return;
  N().setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  const notifee = Notifee().default;
  const { AndroidImportance } = Notifee();
  await notifee.createChannel({
    id: ANDROID_CHANNEL_ID,
    name: 'Action Reminders',
    importance: AndroidImportance.HIGH,
    sound: 'default',
  });
}

export async function requestPermissions(): Promise<boolean> {
  if (IS_EXPO_GO || !Device.isDevice) return false;

  if (Platform.OS === 'android') {
    await ensureAndroidChannel();
    const settings = await Notifee().default.requestPermission();
    return settings.authorizationStatus >= 1;
  }

  const { status: existing } = await N().getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await N().requestPermissionsAsync();
  return status === 'granted';
}

// --- Queue ---
// Every change to the scheduled reminders runs here, one at a time and in order. Run side by
// side, a cancel can finish before the schedule it was meant to undo.
let queue: Promise<void> = Promise.resolve();

function enqueue(job: () => Promise<void>): Promise<void> {
  if (IS_EXPO_GO) return Promise.resolve();
  queue = queue.then(job).catch((e) => console.warn('[Kaori] reminder update failed:', e));
  return queue;
}

// --- Single notifications ---
// Ids are derived from the item, so cancelling never depends on having remembered one.
const taskNotifId = (taskId: string) => `task-${taskId}`;
const routineNotifId = (routineId: string, day: number) => `routine-${routineId}-${day}`;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Cancels the scheduled notification and clears it if it is already showing. */
async function cancelOne(id: string): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifee().default.cancelNotification(id);
  } else {
    await N().cancelScheduledNotificationAsync(id);
    await N().dismissNotificationAsync(id);
  }
}

// --- Tasks ---

function taskTrigger(task: Task): Date | null {
  if (!task.reminderAt || task.done || task.archived) return null;
  const date = new Date(task.reminderAt);
  return date.getTime() > Date.now() ? date : null;
}

async function scheduleTask(task: Task): Promise<void> {
  const triggerDate = taskTrigger(task);
  if (!triggerDate) return;
  const id = taskNotifId(task.id);

  if (Platform.OS === 'android') {
    const { TriggerType, AndroidImportance, AlarmType } = Notifee();
    await Notifee().default.createTriggerNotification(
      {
        id,
        title: 'Action Reminder',
        body: task.title,
        data: { taskId: task.id },
        android: {
          channelId: ANDROID_CHANNEL_ID,
          importance: AndroidImportance.HIGH,
          pressAction: { id: 'default' },
        },
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: triggerDate.getTime(),
        alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE },
      },
    );
    return;
  }

  await N().scheduleNotificationAsync({
    identifier: id,
    content: {
      title: 'Action Reminder',
      body: task.title,
      data: { taskId: task.id },
      sound: 'default',
    },
    trigger: {
      type: N().SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
    },
  });
}

// --- Routines ---
// A routine maps to one notification per selected weekday, each a native
// weekly-repeating trigger (not one-shot like tasks), so the OS reschedules
// the next fire itself with no app-side renewal needed.

/** The weekday's next reminder, skipping a day the routine is already ticked done for. */
function routineTrigger(routine: Routine, day: number, hour: number, minute: number): Date {
  const next = nextOccurrence(day, hour, minute);
  if (routine.completions[dateKey(next)]) next.setDate(next.getDate() + 7);
  return next;
}

async function scheduleRoutine(routine: Routine): Promise<void> {
  if (!routine.active || routine.archived || !routine.reminderTime) return;
  const [hour, minute] = routine.reminderTime.split(':').map(Number);

  for (const day of routine.daysOfWeek) {
    const id = routineNotifId(routine.id, day);

    if (Platform.OS === 'android') {
      const { TriggerType, AndroidImportance, AlarmType, RepeatFrequency } = Notifee();
      await Notifee().default.createTriggerNotification(
        {
          id,
          title: 'Routine Reminder',
          body: routine.title,
          data: { routineId: routine.id },
          android: {
            channelId: ANDROID_CHANNEL_ID,
            importance: AndroidImportance.HIGH,
            pressAction: { id: 'default' },
          },
        },
        {
          type: TriggerType.TIMESTAMP,
          timestamp: routineTrigger(routine, day, hour, minute).getTime(),
          repeatFrequency: RepeatFrequency.WEEKLY,
          alarmManager: { type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE },
        },
      );
      continue;
    }

    // iOS weekly triggers have no start date, so a day ticked done early still reminds there.
    await N().scheduleNotificationAsync({
      identifier: id,
      content: {
        title: 'Routine Reminder',
        body: routine.title,
        data: { routineId: routine.id },
        sound: 'default',
      },
      trigger: {
        type: N().SchedulableTriggerInputTypes.WEEKLY,
        weekday: day + 1, // expo-notifications: 1(Sun)-7(Sat)
        hour,
        minute,
      },
    });
  }
}

// --- Keeping the OS in step with the store ---

/** Calls `update` for each item that is new or differs in `key`, and `remove` for each gone. */
function diff<T extends { id: string }>(
  before: T[],
  after: T[],
  key: (item: T) => string,
  update: (item: T) => void,
  remove: (item: T) => void,
) {
  if (before === after) return;
  const gone = new Map(before.map((item) => [item.id, item]));
  for (const item of after) {
    const old = gone.get(item.id);
    gone.delete(item.id);
    if (old !== item && (!old || key(old) !== key(item))) update(item);
  }
  gone.forEach(remove);
}

/** Bring the reminders of every task that changed in line with it. */
export function syncTaskReminders(before: Task[], after: Task[]) {
  diff(
    before,
    after,
    (t) => JSON.stringify([t.title, t.reminderAt ?? null, t.done, !!t.archived]),
    (task) =>
      enqueue(async () => {
        await cancelOne(taskNotifId(task.id));
        if (Platform.OS === 'android') await ensureAndroidChannel();
        await scheduleTask(task);
      }),
    (task) => enqueue(() => cancelOne(taskNotifId(task.id))),
  );
}

/** Bring the reminders of every routine that changed in line with it. */
export function syncRoutineReminders(before: Routine[], after: Routine[]) {
  const today = dateKey();
  const cancel = async (routine: Routine) => {
    for (const day of ALL_DAYS) await cancelOne(routineNotifId(routine.id, day));
  };
  diff(
    before,
    after,
    (r) =>
      JSON.stringify([
        r.title,
        r.daysOfWeek,
        r.reminderTime,
        r.active,
        !!r.archived,
        !!r.completions[today],
      ]),
    (routine) =>
      enqueue(async () => {
        await cancel(routine);
        if (Platform.OS === 'android') await ensureAndroidChannel();
        await scheduleRoutine(routine);
      }),
    (routine) => enqueue(() => cancel(routine)),
  );
}

export function cancelAllReminders(): Promise<void> {
  return enqueue(async () => {
    if (Platform.OS === 'android') {
      await Notifee().default.cancelAllNotifications();
    } else {
      await N().cancelAllScheduledNotificationsAsync();
    }
  });
}

/**
 * Schedule everything from scratch (app start, reminders switched on). `current` is read when
 * the job runs, not when it is queued; whatever changes after that has its own job behind it.
 */
export function rescheduleAllReminders(
  current: () => { tasks: Task[]; routines: Routine[] },
): Promise<void> {
  return enqueue(async () => {
    if (!(await requestPermissions())) return;

    if (Platform.OS === 'android') {
      await Notifee().default.cancelAllNotifications();
      await ensureAndroidChannel();
    } else {
      await N().cancelAllScheduledNotificationsAsync();
    }

    const { tasks, routines } = current();
    for (const task of tasks) await scheduleTask(task);
    for (const routine of routines) await scheduleRoutine(routine);
  });
}
