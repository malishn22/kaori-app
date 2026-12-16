// The data types live in kaori-core, the single source of truth shared with kaori-desktop.
// Re-exported here so the app keeps importing from '@/types'.
import type { Folder, Note, Task, Routine } from 'kaori-core';

export type { Folder, Note, NoteKind, Task, Routine, Profile } from 'kaori-core';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export const SEED_FOLDERS: Folder[] = [];

export const SEED_NOTES: Note[] = [];

export const SEED_TASKS: Task[] = [];

export const SEED_ROUTINES: Routine[] = [];
