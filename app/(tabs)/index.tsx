import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useStore } from '@/providers/StoreProvider';
import { getTimeOfDay, getDayName } from '@/utils/time';
import {
  NoteCard,
  FAB,
  CardList,
  PageHeader,
  GreetingTitle,
  EmptyState,
  SwipeableCard,
} from '@/components/ui';
import { TAB_BAR_BASE_HEIGHT } from '@/constants/layout';

export default function HomeScreen() {
  const router = useRouter();
  const { notes: allNotes, folders, profile, updateNote, archiveNote, deleteNote } = useStore();
  const insets = useSafeAreaInsets();
  const notes = useMemo(() => allNotes.filter((n) => !n.archived), [allNotes]);
  const pinnedNotes = useMemo(() => notes.filter((n) => n.pinned), [notes]);
  const unpinnedNotes = useMemo(() => notes.filter((n) => !n.pinned), [notes]);

  const timeOfDay = getTimeOfDay();
  const dayName = getDayName();
  if (notes.length === 0) {
    return <EmptyState variant="notes" onFAB={() => router.push('/note/new')} />;
  }

  return (
    <View className="flex-1 bg-theme-bg">
      <PageHeader
        settingsButton
        caption={dayName}
        titleElement={<GreetingTitle timeOfDay={timeOfDay} initial={profile.initial} />}
        underlineWidth={92}
      />
      <CardList
        sections={[
          ...(pinnedNotes.length > 0
            ? [{ title: 'pinned', underlineWidth: 52, data: pinnedNotes }]
            : []),
          { title: 'notes', underlineWidth: 72, data: unpinnedNotes },
        ]}
        paddingBottom={TAB_BAR_BASE_HEIGHT + insets.bottom + 180}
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

      <FAB onPress={() => router.push('/note/new')} />
    </View>
  );
}
