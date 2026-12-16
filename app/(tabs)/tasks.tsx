import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useStore } from '@/providers/StoreProvider';
import { TaskCard, FAB, PageHeader, CardList, EmptyState, SwipeableCard } from '@/components/ui';
import { TAB_BAR_BASE_HEIGHT } from '@/constants/layout';

export default function TasksScreen() {
  const router = useRouter();
  const { tasks: allTasks, folders, toggleTask, pinTask, archiveTask, deleteTask } = useStore();
  const insets = useSafeAreaInsets();
  const activeTasks = useMemo(() => allTasks.filter((t) => !t.archived && !t.done), [allTasks]);
  const pinnedTasks = useMemo(() => activeTasks.filter((t) => t.pinned), [activeTasks]);
  const unpinnedTasks = useMemo(() => activeTasks.filter((t) => !t.pinned), [activeTasks]);

  if (activeTasks.length === 0) {
    return <EmptyState variant="tasks" onFAB={() => router.push('/task/new')} />;
  }

  return (
    <View className="flex-1 bg-theme-bg">
      <PageHeader settingsButton caption="all actions" title="actions" underlineWidth={80} />

      <CardList
        sections={[
          { title: 'pinned', underlineWidth: 52, data: pinnedTasks },
          { title: 'actions', underlineWidth: 62, data: unpinnedTasks, tiltOffset: 1 },
        ].filter((section) => section.data.length > 0)}
        paddingBottom={TAB_BAR_BASE_HEIGHT + insets.bottom + 180}
        renderCard={(task, index) => (
          <SwipeableCard
            isPinned={task.pinned}
            onTogglePin={() => pinTask(task.id, !task.pinned)}
            onArchive={() => archiveTask(task.id, true)}
            onDelete={() => deleteTask(task.id)}
          >
            <TaskCard
              task={task}
              folder={folders.find((f) => f.id === task.folder)}
              index={index}
              onToggle={() => toggleTask(task.id)}
              onPress={() => router.push(`/task/${task.id}`)}
            />
          </SwipeableCard>
        )}
      />

      <FAB onPress={() => router.push('/task/new')} />
    </View>
  );
}
