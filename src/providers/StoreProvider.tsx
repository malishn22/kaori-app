import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createId, patchItems, type Patch } from 'kaori-core';
import type { Note, NoteKind, Folder, Profile, Task, Routine } from '@/types';
import { SEED_NOTES, SEED_FOLDERS, SEED_TASKS, SEED_ROUTINES } from '@/types';
import { loadInitialData, DEFAULT_PROFILE, KEYS } from '@/utils/migration';
import { safeSet } from '@/utils/storage';
import { computeDisplayStrings } from '@/utils/time';
import { resolveNoteLinks, extractUrls } from '@/utils/links';
import {
  createNoteActions,
  createTaskActions,
  createFolderActions,
  createRoutineActions,
} from './actions';
import { useSettings } from './SettingsProvider';
import {
  configureNotifications,
  cancelAllReminders,
  rescheduleAllReminders,
  syncTaskReminders,
  syncRoutineReminders,
} from '@/utils/notifications';

type StoreContextValue = {
  notes: Note[];
  folders: Folder[];
  profile: Profile;
  tasks: Task[];
  routines: Routine[];
  dataLoaded: boolean;
  addNote: (text: string, folderId: string | null, kind?: NoteKind) => void;
  addFolder: (name: string, color: string, note: string) => void;
  updateNote: (
    id: string,
    patch: Partial<Pick<Note, 'text' | 'folder' | 'pinned' | 'links' | 'kind'>>,
  ) => void;
  updateNoteLink: (noteId: string, url: string, label: string) => void;
  deleteNote: (id: string) => void;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  pinFolder: (id: string, pinned: boolean) => void;
  deleteFolder: (id: string) => void;
  updateFolderColor: (id: string, color: string) => void;
  renameFolder: (id: string, name: string) => void;
  archiveNote: (id: string, archived: boolean) => void;
  archiveFolder: (id: string, archived: boolean) => void;
  reorderFolders: (orderedIds: string[]) => void;
  addTask: (
    title: string,
    dueDate: string | null,
    folderId: string | null,
    reminderAt?: string | null,
    links?: Record<string, string>,
  ) => void;
  updateTask: (
    id: string,
    patch: Partial<
      Pick<Task, 'title' | 'dueDate' | 'reminderAt' | 'folder' | 'pinned' | 'done' | 'links'>
    >,
  ) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  archiveTask: (id: string, archived: boolean) => void;
  pinTask: (id: string, pinned: boolean) => void;
  convertTaskToNote: (taskId: string) => string;
  convertNoteToTask: (noteId: string) => string;
  addRoutine: (
    title: string,
    daysOfWeek: number[],
    reminderTime: string | null,
    links?: Record<string, string>,
  ) => void;
  updateRoutine: (
    id: string,
    patch: Partial<
      Pick<Routine, 'title' | 'daysOfWeek' | 'reminderTime' | 'pinned' | 'active' | 'links'>
    >,
  ) => void;
  toggleRoutineDone: (id: string, date?: Date) => void;
  deleteRoutine: (id: string) => void;
  archiveRoutine: (id: string, archived: boolean) => void;
  pinRoutine: (id: string, pinned: boolean) => void;
  /** Take in changes from other devices. Resolves once they are stored, rejects if they aren't. */
  applySynced: (patches: Patch[]) => Promise<void>;
};

const StoreContext = createContext<StoreContextValue>({
  notes: SEED_NOTES,
  folders: SEED_FOLDERS,
  profile: DEFAULT_PROFILE,
  tasks: SEED_TASKS,
  routines: SEED_ROUTINES,
  dataLoaded: false,
  addNote: () => {},
  addFolder: () => {},
  updateNote: () => {},
  updateNoteLink: () => {},
  deleteNote: () => {},
  updateProfile: async () => {},
  pinFolder: () => {},
  deleteFolder: () => {},
  updateFolderColor: () => {},
  renameFolder: () => {},
  archiveNote: () => {},
  archiveFolder: () => {},
  reorderFolders: () => {},
  addTask: () => {},
  updateTask: () => {},
  toggleTask: () => {},
  deleteTask: () => {},
  archiveTask: () => {},
  pinTask: () => {},
  convertTaskToNote: () => '',
  convertNoteToTask: () => '',
  addRoutine: () => {},
  updateRoutine: () => {},
  toggleRoutineDone: () => {},
  deleteRoutine: () => {},
  archiveRoutine: () => {},
  pinRoutine: () => {},
  applySynced: async () => {},
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [notes, setNotes] = useState<Note[]>(SEED_NOTES);
  const [folders, setFolders] = useState<Folder[]>(SEED_FOLDERS);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [tasks, setTasks] = useState<Task[]>(SEED_TASKS);
  const [routines, setRoutines] = useState<Routine[]>(SEED_ROUTINES);
  const [dataLoaded, setDataLoaded] = useState(false);
  const { settings } = useSettings();
  const notesRef = useRef<Note[]>(notes);
  notesRef.current = notes;
  const foldersRef = useRef<Folder[]>(folders);
  foldersRef.current = folders;
  const profileRef = useRef<Profile>(profile);
  profileRef.current = profile;
  const tasksRef = useRef<Task[]>(tasks);
  tasksRef.current = tasks;
  const routinesRef = useRef<Routine[]>(routines);
  routinesRef.current = routines;

  useEffect(() => {
    configureNotifications();
  }, []);

  // Critical path: load data and mark ready so the splash screen can hide
  useEffect(() => {
    loadInitialData().then((data) => {
      setNotes(data.notes);
      setFolders(data.folders);
      setProfile(data.profile);
      setTasks(data.tasks);
      setRoutines(data.routines);
      setDataLoaded(true);
    });
  }, []);

  // Keep the scheduled reminders in step with the data, whichever action changed it. The first
  // run (app start, or reminders switched on) schedules everything; later runs only what changed.
  const remindersFor = useRef<{ tasks: Task[]; routines: Routine[] } | null>(null);
  useEffect(() => {
    if (!dataLoaded) return;
    const before = remindersFor.current;
    remindersFor.current = settings.notificationsEnabled ? { tasks, routines } : null;

    if (!settings.notificationsEnabled) {
      if (before) cancelAllReminders();
    } else if (!before) {
      rescheduleAllReminders(() => ({ tasks: tasksRef.current, routines: routinesRef.current }));
    } else {
      syncTaskReminders(before.tasks, tasks);
      syncRoutineReminders(before.routines, routines);
    }
  }, [dataLoaded, settings.notificationsEnabled, tasks, routines]);

  const noteActions = createNoteActions(setNotes, setFolders);
  const taskActions = createTaskActions(setTasks, setFolders);
  const folderActions = createFolderActions(setFolders, setNotes, setTasks);
  const routineActions = createRoutineActions(setRoutines);

  function convertTaskToNote(taskId: string): string {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return '';

    const createdAt = new Date().toISOString();
    const { time, date } = computeDisplayStrings(createdAt);
    const noteId = createId();
    const newNote: Note = {
      id: noteId,
      folder: task.folder,
      text: task.title,
      time,
      date,
      createdAt,
      tags: [],
      pinned: task.pinned,
      links: { ...(task.links ?? {}) },
    };

    setNotes((prev) => {
      const next = [newNote, ...prev];
      safeSet(KEYS.notes, JSON.stringify(next));
      return next;
    });

    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== taskId);
      safeSet(KEYS.tasks, JSON.stringify(next));
      return next;
    });

    if (extractUrls(task.title).length > 0) {
      resolveNoteLinks(task.title).then((links) => {
        setNotes((prev) => {
          const next = prev.map((n) => (n.id === noteId ? { ...n, links } : n));
          safeSet(KEYS.notes, JSON.stringify(next));
          return next;
        });
      });
    }

    return noteId;
  }

  function convertNoteToTask(noteId: string): string {
    const note = notes.find((n) => n.id === noteId);
    if (!note) return '';

    const createdAt = new Date().toISOString();
    const taskId = createId();
    const newTask: Task = {
      id: taskId,
      folder: note.folder,
      title: note.text,
      dueDate: null,
      done: false,
      createdAt,
      pinned: note.pinned,
      links: { ...(note.links ?? {}) },
    };

    setTasks((prev) => {
      const next = [newTask, ...prev];
      safeSet(KEYS.tasks, JSON.stringify(next));
      return next;
    });

    setNotes((prev) => {
      if (note.folder) {
        setFolders((prevFolders) => {
          const next = prevFolders.map((f) =>
            f.id !== note.folder ? f : { ...f, count: Math.max(0, f.count - 1) },
          );
          safeSet(KEYS.folders, JSON.stringify(next));
          return next;
        });
      }
      const next = prev.filter((n) => n.id !== noteId);
      safeSet(KEYS.notes, JSON.stringify(next));
      return next;
    });

    return taskId;
  }

  async function updateProfile(patch: Partial<Profile>) {
    const nextProfile = { ...profile, ...patch };
    setProfile(nextProfile);
    await safeSet(KEYS.profile, JSON.stringify(nextProfile));
  }

  // Stored first, and not through safeSet: sync must not record as received what was never
  // stored. The lists are then patched from whatever they are by that time, so an edit made
  // meanwhile stays.
  async function applySynced(patches: Patch[]) {
    const profilePatch = patches.find((p) => p.type === 'profile' && !p.deleted);
    const patchProfile = (prev: Profile): Profile =>
      profilePatch && !profilePatch.deleted ? { ...prev, ...profilePatch.fields } : prev;

    await AsyncStorage.multiSet([
      [KEYS.notes, JSON.stringify(patchItems('note', notesRef.current, patches))],
      [KEYS.tasks, JSON.stringify(patchItems('task', tasksRef.current, patches))],
      [KEYS.routines, JSON.stringify(patchItems('routine', routinesRef.current, patches))],
      [KEYS.folders, JSON.stringify(patchItems('folder', foldersRef.current, patches))],
      [KEYS.profile, JSON.stringify(patchProfile(profileRef.current))],
    ]);

    function update<T>(
      set: React.Dispatch<React.SetStateAction<T>>,
      key: string,
      patch: (prev: T) => T,
    ) {
      set((prev) => {
        const next = patch(prev);
        if (next !== prev) safeSet(key, JSON.stringify(next));
        return next;
      });
    }
    update(setNotes, KEYS.notes, (prev) => patchItems('note', prev, patches));
    update(setTasks, KEYS.tasks, (prev) => patchItems('task', prev, patches));
    update(setRoutines, KEYS.routines, (prev) => patchItems('routine', prev, patches));
    update(setFolders, KEYS.folders, (prev) => patchItems('folder', prev, patches));
    update(setProfile, KEYS.profile, patchProfile);
  }

  return (
    <StoreContext.Provider
      value={{
        notes,
        folders,
        profile,
        tasks,
        routines,
        dataLoaded,
        ...noteActions,
        ...taskActions,
        ...folderActions,
        ...routineActions,
        updateProfile,
        convertTaskToNote,
        convertNoteToTask,
        applySynced,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
