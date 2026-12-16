import type { Note, Folder, Profile, Task, Routine } from '@/types';
import { DEFAULT_PROFILE } from 'kaori-core';
import { SEED_NOTES, SEED_FOLDERS, SEED_TASKS, SEED_ROUTINES } from '@/types';
import { isSameDay, moveReminder } from './dueDate';
import { safeGet, safeSet, safeMultiGet, safeMultiSet, safeMultiRemove } from './storage';

const KEYS = {
  notes: '@kaori_notes',
  folders: '@kaori_folders',
  profile: '@kaori_profile',
  tasks: '@kaori_tasks',
  routines: '@kaori_routines',
} as const;

export { KEYS };

const RESET_KEY = '@kaori_reset_v2';

// Changing a due date used to leave its reminder behind on the old day, and clearing the date
// kept a reminder the editor no longer showed. Bring open tasks saved that way back in line.
function repairReminder(task: Task): Task {
  if (!task.reminderAt || task.done || task.archived) return task;
  const reminder = new Date(task.reminderAt);
  const due = task.dueDate ? new Date(task.dueDate) : null;
  if (due && isSameDay(reminder, due)) return task;
  return { ...task, reminderAt: moveReminder(reminder, due)?.toISOString() ?? null };
}

export { DEFAULT_PROFILE };

export async function loadInitialData(): Promise<{
  notes: Note[];
  folders: Folder[];
  profile: Profile;
  tasks: Task[];
  routines: Routine[];
}> {
  // Run migration if needed
  const resetDone = await safeGet(RESET_KEY);
  if (!resetDone) {
    await safeMultiRemove([KEYS.notes, KEYS.folders, KEYS.profile]);
    await safeSet(RESET_KEY, '1');
  }

  const results = await safeMultiGet([
    KEYS.notes,
    KEYS.folders,
    KEYS.profile,
    KEYS.tasks,
    KEYS.routines,
  ]);
  const rawNotes = results[0][1];
  const rawFolders = results[1][1];
  const rawProfile = results[2][1];
  const rawTasks = results[3][1];
  const rawRoutines = results[4][1];

  if (!rawNotes) {
    // First launch: seed and persist
    await safeMultiSet([
      [KEYS.notes, JSON.stringify(SEED_NOTES)],
      [KEYS.folders, JSON.stringify(SEED_FOLDERS)],
      [KEYS.profile, JSON.stringify(DEFAULT_PROFILE)],
      [KEYS.tasks, JSON.stringify(SEED_TASKS)],
      [KEYS.routines, JSON.stringify(SEED_ROUTINES)],
    ]);
    return {
      notes: SEED_NOTES,
      folders: SEED_FOLDERS,
      profile: DEFAULT_PROFILE,
      tasks: SEED_TASKS,
      routines: SEED_ROUTINES,
    };
  }

  try {
    const notes = rawNotes
      ? JSON.parse(rawNotes).map((n: Note) => ({ ...n, links: n.links ?? {} }))
      : SEED_NOTES;
    const folders: Folder[] = rawFolders ? JSON.parse(rawFolders) : SEED_FOLDERS;
    const profile = rawProfile
      ? { ...DEFAULT_PROFILE, ...JSON.parse(rawProfile) }
      : DEFAULT_PROFILE;
    const tasks = rawTasks
      ? JSON.parse(rawTasks).map((t: Task) => repairReminder({ ...t, links: t.links ?? {} }))
      : SEED_TASKS;
    const routines = rawRoutines
      ? JSON.parse(rawRoutines).map((r: Routine) => ({
          ...r,
          links: r.links ?? {},
          completions: r.completions ?? {},
        }))
      : SEED_ROUTINES;

    // Migration: assign order values to folders that don't have one yet.
    // Respects existing pinned-first order so the visual order matches what users already see.
    if (folders.some((f: Folder) => f.order === undefined)) {
      const sorted = [...folders].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
      sorted.forEach((f: Folder, i: number) => {
        f.order = i;
      });
      await safeSet(KEYS.folders, JSON.stringify(folders));
    }

    return { notes, folders, profile, tasks, routines };
  } catch (e) {
    console.warn('[Kaori] Failed to parse stored data:', e);
    return {
      notes: SEED_NOTES,
      folders: SEED_FOLDERS,
      profile: DEFAULT_PROFILE,
      tasks: SEED_TASKS,
      routines: SEED_ROUTINES,
    };
  }
}
