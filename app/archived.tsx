import React from 'react';
import { View, ScrollView } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useStore } from '@/providers/StoreProvider';
import { useHapticFeedback } from '@/hooks';
import {
  ThemeText,
  NoteCard,
  TaskCard,
  RoutineCard,
  FolderCard,
  SectionTitle,
  CardList,
  PageHeader,
  PagedSections,
} from '@/components/ui';

export default function ArchivedScreen() {
  const router = useRouter();
  const {
    notes,
    folders,
    tasks,
    routines,
    archiveNote,
    archiveFolder,
    archiveTask,
    toggleTask,
    archiveRoutine,
    toggleRoutineDone,
  } = useStore();
  const { impact } = useHapticFeedback();

  const archivedFolders = folders.filter((f) => f.archived);
  const archivedNotes = notes.filter((n) => n.archived);
  const archivedTasks = tasks.filter((t) => t.archived);
  const archivedRoutines = routines.filter((r) => r.archived);

  async function handleUnarchiveFolder(id: string) {
    await archiveFolder(id, false);
    impact();
  }

  async function handleUnarchiveNote(id: string) {
    await archiveNote(id, false);
    impact();
  }

  async function handleUnarchiveTask(id: string) {
    await archiveTask(id, false);
    impact();
  }

  async function handleUnarchiveRoutine(id: string) {
    await archiveRoutine(id, false);
    impact();
  }

  return (
    <View className="flex-1 bg-theme-bg">
      <Stack.Screen options={{ headerShown: false, animation: 'slide_from_right' }} />
      <PageHeader
        onBack={() => router.back()}
        caption="hidden items"
        title="archived"
        underlineWidth={62}
      />

      <PagedSections>
        {/* Page 1: Notes */}
        {archivedNotes.length === 0 ? (
          <View className="items-center pt-[68px]">
            <ThemeText variant="meta" color="ink4">
              no archived notes
            </ThemeText>
          </View>
        ) : (
          <CardList
            sections={[{ title: 'notes', underlineWidth: 38, data: archivedNotes }]}
            paddingTop={8}
            paddingBottom={60}
            renderCard={(note, index) => (
              <NoteCard
                note={note}
                folder={folders.find((f) => f.id === note.folder)}
                index={index}
                onPress={() => router.push(`/note/${note.id}`)}
                onRestore={() => handleUnarchiveNote(note.id)}
              />
            )}
          />
        )}

        {/* Page 2: Actions */}
        {archivedTasks.length === 0 ? (
          <View className="items-center pt-[68px]">
            <ThemeText variant="meta" color="ink4">
              no archived actions
            </ThemeText>
          </View>
        ) : (
          <CardList
            sections={[{ title: 'actions', underlineWidth: 54, data: archivedTasks }]}
            paddingTop={8}
            paddingBottom={60}
            renderCard={(task, index) => (
              <TaskCard
                task={task}
                folder={folders.find((f) => f.id === task.folder)}
                index={index}
                onToggle={() => toggleTask(task.id)}
                onPress={() => router.push(`/task/${task.id}`)}
                onRestore={() => handleUnarchiveTask(task.id)}
              />
            )}
          />
        )}

        {/* Page 3: Routines */}
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 60 }}
          showsVerticalScrollIndicator={false}
        >
          {archivedRoutines.length === 0 && (
            <View className="items-center pt-[60px]">
              <ThemeText variant="meta" color="ink4">
                no archived routines
              </ThemeText>
            </View>
          )}

          {archivedRoutines.length > 0 && (
            <View>
              <View className="px-1.5 mb-3">
                <SectionTitle underlineWidth={38}>routines</SectionTitle>
              </View>

              <View className="gap-3">
                {archivedRoutines.map((routine, i) => (
                  <RoutineCard
                    key={routine.id}
                    routine={routine}
                    index={i}
                    onToggleDone={() => toggleRoutineDone(routine.id)}
                    onPress={() => router.push(`/routine/${routine.id}`)}
                    onRestore={() => handleUnarchiveRoutine(routine.id)}
                  />
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Page 4: Folders */}
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 60 }}
          showsVerticalScrollIndicator={false}
        >
          {archivedFolders.length === 0 && (
            <View className="items-center pt-[60px]">
              <ThemeText variant="meta" color="ink4">
                no archived folders
              </ThemeText>
            </View>
          )}

          {archivedFolders.length > 0 && (
            <View>
              <View className="px-1.5 mb-3">
                <SectionTitle underlineWidth={52}>folders</SectionTitle>
              </View>

              <View className="gap-3">
                {archivedFolders.map((f, i) => {
                  const noteCount = notes.filter((n) => n.folder === f.id).length;
                  const taskCount = tasks.filter((t) => t.folder === f.id && !t.done).length;
                  return (
                    <FolderCard
                      key={f.id}
                      folder={f}
                      index={i}
                      noteCount={noteCount}
                      taskCount={taskCount}
                      onRestore={() => handleUnarchiveFolder(f.id)}
                    />
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>
      </PagedSections>
    </View>
  );
}
