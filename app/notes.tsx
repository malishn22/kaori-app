import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useStore } from '@/providers/StoreProvider';
import { NoteCard, PageHeader, ThemeText, CardList, SwipeableCard } from '@/components/ui';

export default function NotesScreen() {
  const router = useRouter();
  const { notes: allNotes, folders, updateNote, archiveNote, deleteNote } = useStore();
  const notes = useMemo(() => allNotes.filter((n) => !n.archived), [allNotes]);
  const pinnedNotes = useMemo(() => notes.filter((n) => n.pinned), [notes]);
  const unpinnedNotes = useMemo(() => notes.filter((n) => !n.pinned), [notes]);

  return (
    <View className="flex-1 bg-theme-bg">
      <Stack.Screen options={{ headerShown: false, animation: 'slide_from_right' }} />
      <PageHeader
        onBack={() => router.back()}
        caption="all notes"
        title="notes"
        subtitle={`${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`}
        underlineWidth={52}
      />

      {notes.length === 0 ? (
        <View className="items-center pt-[76px]">
          <ThemeText variant="meta" color="ink4">
            no notes yet
          </ThemeText>
        </View>
      ) : (
        <CardList
          sections={[
            { title: 'pinned', underlineWidth: 52, data: pinnedNotes },
            { title: 'notes', underlineWidth: 48, data: unpinnedNotes },
          ].filter((section) => section.data.length > 0)}
          paddingTop={16}
          paddingBottom={60}
          renderCard={(note, index) => (
            <SwipeableCard
              isPinned={note.pinned}
              onTogglePin={() => updateNote(note.id, { pinned: !note.pinned })}
              onArchive={() => archiveNote(note.id, true)}
              onDelete={() => deleteNote(note.id)}
            >
              <NoteCard
                note={note}
                folder={folders.find((f) => f.id === note.folder)}
                index={index}
                onPress={() => router.push(`/note/${note.id}`)}
              />
            </SwipeableCard>
          )}
        />
      )}
    </View>
  );
}
