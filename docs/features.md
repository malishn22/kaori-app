# Features

What each user-facing feature does and where the code lives. State and actions
referenced here are owned by `StoreProvider` (see
[architecture.md](architecture.md)).

## Kinds of entry

Entries come in four kinds, borrowed from the Bullet Journal method. Each has a symbol and a
colour that stays the same in every tone and accent:

| Kind       | Symbol | Colour     | Stored as                      |
| ---------- | ------ | ---------- | ------------------------------ |
| Action     | •      | gold       | `Task`                         |
| Experience | ○      | sky blue   | `Note`, `kind: 'experience'`   |
| Note       | –      | sage green | `Note`, `kind: 'note'` or none |
| Mood       | =      | rose       | `Note`, `kind: 'mood'`         |

- Colours: [kinds.ts](../src/constants/kinds.ts). Symbol (drawn as SVG):
  [KindSymbol](../src/components/ui/primitives/KindSymbol.tsx), shown on every card by
  [ContentCard](../src/components/ui/cards/ContentCard.tsx).
- The kind is picked when writing ([KindSelector](../src/components/ui/pickers/KindSelector.tsx))
  and can be changed later from the entry's menu. A folder's + offers all four.
- Experiences and moods live in the same list as notes and behave like them. Converting one to an
  action drops its kind; converting an action back always gives a note.
- In lists, swiping a card right pins or unpins it; swiping left shows archive and delete buttons
  (delete asks for a second press): [SwipeableCard](../src/components/ui/cards/SwipeableCard.tsx).
  Routines and folders don't swipe.

## Notes

Create, edit, pin, archive, and organize notes into folders. Notes support link
detection: when a note's text contains URLs, metadata is resolved and cached in
the note's `links` map via
[resolveLinksFor.ts](../src/providers/actions/resolveLinksFor.ts). `updateNote`
re-resolves links when the text changes.

- Actions: `addNote`, `updateNote`, `updateNoteLink`, `deleteNote`,
  `archiveNote` — [noteActions.ts](../src/providers/actions/noteActions.ts).
- `addNote`/`deleteNote` keep the owning folder's cached `count` in sync.
- Screens: [note/new.tsx](../app/note/new.tsx),
  [note/[id].tsx](../app/note/[id].tsx).
- Card: [NoteCard](../src/components/ui/cards/NoteCard.tsx).

## Actions (tasks in the code)

An action list with due dates, completion, pinning, and archiving. Completing a
task (`toggleTask`) auto-archives it; unarchiving (`archiveTask`) resets `done`.
Tasks and notes can be converted into one another (`convertTaskToNote`,
`convertNoteToTask`) — conversion resolves links and detaches the source.

- Actions: `addTask`, `updateTask`, `toggleTask`, `deleteTask`, `archiveTask`,
  `pinTask` — [taskActions.ts](../src/providers/actions/taskActions.ts).
- Like notes, `updateTask` re-resolves links when the title changes.
- Screens: [task/new.tsx](../app/task/new.tsx),
  [task/[id].tsx](../app/task/[id].tsx).
- Card: [TaskCard](../src/components/ui/cards/TaskCard.tsx).

## Routines

Recurring reminders for things done on a repeating weekly schedule (e.g. "swim
lesson" every Thursday/Friday, "stretch" daily at 4pm) — distinct from Tasks,
which are one-off. A routine has a set of `daysOfWeek` and a single
`reminderTime` ('HH:mm', date-independent). `active` pauses/resumes a routine
(and its notifications) without deleting it — this is separate from
`archived`, which trashes it like a note/task. Each routine also tracks daily
completion via a `completions` map keyed by date, surfaced as a "done today"
toggle — this has no notification side effect.

- Actions: `addRoutine`, `updateRoutine`, `toggleRoutineDone`, `deleteRoutine`,
  `archiveRoutine`, `pinRoutine` —
  [routineActions.ts](../src/providers/actions/routineActions.ts).
- Screens: [routine/new.tsx](../app/routine/new.tsx),
  [routine/[id].tsx](../app/routine/[id].tsx).
- Card: [RoutineCard](../src/components/ui/cards/RoutineCard.tsx).

## Reminders & notifications

Each task can carry an absolute `reminderAt` datetime (per-task, not a global
preset); the reminder fires a **one-shot** local notification at that time.
Routines instead fire a **weekly-repeating** notification per selected weekday
at their `reminderTime`, using each platform's native recurring trigger so the
OS reschedules the next occurrence itself.

- An action reminds only while it is open, not archived, and its time is ahead. A routine ticked
  done before its time skips that day's reminder and keeps the others (Android; iOS weekly
  triggers can't skip a day).
- Changing an action's due date moves its reminder to the new day at the same time
  (`moveReminder` in [dueDate.ts](../src/utils/dueDate.ts)); clearing the date removes it. Muting
  removes the reminder from the action or routine.
- One effect in `StoreProvider` compares the data before and after every change and calls
  `syncTaskReminders` / `syncRoutineReminders`
  ([notifications.ts](../src/utils/notifications.ts)). Screens and actions never schedule
  anything themselves. At app start, and when reminders are switched on,
  `rescheduleAllReminders` rebuilds everything; switching them off calls `cancelAllReminders`.
- All of these run one at a time in a queue, so a cancel can't be overtaken by an older schedule.
  Notification ids come from the item's id (`task-<id>`, `routine-<id>-<weekday>`), so nothing
  needs to be remembered to cancel one.
- iOS uses `expo-notifications`; Android uses notifee with an exact-alarm, high-importance channel.
- **Expo Go is unsupported**: reminder calls do nothing when `IS_EXPO_GO` is true.
- Time picker: [ReminderPicker.tsx](../src/components/ui/pickers/ReminderPicker.tsx).
  When a task has no reminder yet, the picker opens on a **1:00 AM** default
  (`DEFAULT_HOUR`/`DEFAULT_MINUTE`) on the due date so the hour wheel starts at the
  top (01) rather than midnight (12); editing an existing reminder opens on its
  saved time. Routines reuse the same picker for `reminderTime`, discarding
  the date component.

## Dictation

The mic in the editor toolbar types what you say into the draft, while you speak. Android only.

- **Engine:** Moonshine's small English streaming model, on the phone itself, so it works offline and no
  audio leaves the phone. The native side is [modules/kaori-dictation](../modules/kaori-dictation/).
- **The model** is a one-time 142 MB download from Moonshine's server, offered at the first mic tap. Its
  progress, and removing it, are on the profile page
  ([DictationSection](../src/components/ui/settings/DictationSection.tsx)).
- **Memory:** the model takes about 600 MB, so it is loaded only while dictating.
- **Stopping:** by the mic button, after 30 seconds without new words, and when the edit ends, the screen
  closes or the app goes to the background
  ([useDictation](../src/hooks/useDictation.ts)).
- **Where words go:** `dictation.ts` in kaori-core, tested there. Typing while dictating is kept, and a
  sentence that goes on after a pause loses the capital the model gives every phrase.

## Sync

Keeps the phone and the computers in step through [kaori-server](https://github.com/malishn22/kaori-server)
on the homelab. Set up on the profile page with the server's address and token; without them the app
is local only.

- **When:** at app start, on return to the app, three seconds after a change (or at once when leaving the
  app), and with "sync now". Offline, changes wait for the next time.
- **How changes merge:** field by field, the newer edit wins; each day of a routine is its own field.
  Note text is never overwritten unseen: if two devices changed it, or one deleted the note meanwhile, the
  other version stays as a note that starts with "conflicted copy".
- **Deleting** is only ever sent when something was deleted in the app. An entry that is missing at start is
  fetched again instead.
- **Editing holds sync** (`useHoldSync`, in `useInlineEdit` and the folder page), so a draft can't have the
  entry change under it.
- **Not synced:** theme, accent, the reminder switch, `Folder.count` and `Folder.updated`.
- The rules are in `kaori-core/src/sync/`, shared with kaori-desktop and tested there (`npm test`). The app's
  side is [SyncProvider](../src/providers/SyncProvider.tsx), `applySynced` in `StoreProvider`, and
  [syncStorage.ts](../src/utils/syncStorage.ts).
- The server's certificate comes from the home certificate authority, which Android apps ignore by default.
  [withHomeCertificate.js](../plugins/withHomeCertificate.js) allows it for `kaori.internal` only.

## Long lists

Notes, actions, the archive and folder pages use
[CardList](../src/components/ui/layout/CardList.tsx), which builds only the cards near the screen.
[PagedSections](../src/components/ui/layout/PagedSections.tsx) builds a page once it is next to the
one showing, and gives pages an exact height; without it a list inside would build every card.

## Folders

Color-coded containers for notes, tasks, and routines, with drag-to-reorder.

- Actions: `addFolder`, `pinFolder`, `deleteFolder`, `updateFolderColor`,
  `renameFolder`, `archiveFolder`, `reorderFolders` —
  [folderActions.ts](../src/providers/actions/folderActions.ts).
- Reordering persists via the folder `order` field (`reorderFolders`).
- Deleting a folder orphans its notes/tasks/routines (sets `folder` to
  `null`); archiving a folder cascades the `archived` flag to its
  notes/tasks/routines.
- Screens: [folder/new.tsx](../app/folder/new.tsx),
  [folder/[id].tsx](../app/folder/[id].tsx). Reorder UI:
  [DraggableFolderList](../src/components/ui/cards/DraggableFolderList.tsx).

## Theming

Users pick a **tone** and **accent** from settings; the choice persists via
`SettingsProvider` and is applied through CSS variables (see
[architecture.md → Styling & theming](architecture.md#styling--theming)).
Selection UI is the generic
[SettingSheet](../src/components/ui/settings/SettingSheet.tsx).

## Hooks

Derived-data hooks in [src/hooks/](../src/hooks/) (exported from
[src/hooks/index.ts](../src/hooks/index.ts)):

| Hook                    | Purpose                                                  |
| ----------------------- | -------------------------------------------------------- |
| `useActiveFolders`      | Non-archived folders, sorted by `order`                  |
| `useActiveNotes`        | Non-archived notes                                       |
| `useActiveTasks`        | Non-archived tasks                                       |
| `useActiveRoutines`     | Non-archived routines                                    |
| `useFolderNotes`        | Notes for a folder + derived counts                      |
| `useFolderTasks`        | Tasks for a folder + open/done counts                    |
| `useFolderRoutines`     | Routines for a folder + active/paused counts             |
| `useAnimatedPopup`      | `Animated.Value` + opacity interpolation for popups      |
| `useBottomSheetControl` | Ref + expand/collapse wiring for the gorhom bottom sheet |
| `useHapticFeedback`     | Haptics wrapper that respects the `hapticOnSave` setting |
| `useInlineEdit`         | Edit-mode + draft state with commit/cancel               |
| `useConfirmAction`      | Two-tap confirm UX (tap once to arm, again to execute)   |
| `useKeyboardHeight`     | Tracks keyboard height from `Keyboard` events            |
