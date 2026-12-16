import React, { useState, useRef } from 'react';
import { View, TouchableOpacity, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  useFolderNotes,
  useFolderTasks,
  useHapticFeedback,
  useAnimatedPopup,
  useConfirmAction,
} from '@/hooks';
import { FolderIcon } from '@/assets/icons';
import { useStore } from '@/providers/StoreProvider';
import { useHoldSync } from '@/providers/SyncProvider';
import {
  NoteCard,
  TaskCard,
  FAB,
  ThemeText,
  HeaderText,
  ColorDot,
  PageHeader,
  MissingEntry,
  CardList,
  MenuRow,
  KindSymbol,
  ColorSwatchPicker,
  CountedInput,
  PagedSections,
  PopupMenu,
  GrainOverlay,
  SwipeableCard,
} from '@/components/ui';
import { DELETE_COLOR, BUTTON_TEXT_ON_ACCENT, NOTE_KINDS } from '@/constants';

export default function FolderDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { folder, notes, notesThisWeek, pinnedCount } = useFolderNotes(id);
  const { tasks, openCount } = useFolderTasks(id);
  const {
    toggleTask,
    pinFolder,
    deleteFolder,
    updateFolderColor,
    renameFolder,
    archiveFolder,
    updateNote,
    archiveNote,
    deleteNote,
    pinTask,
    archiveTask,
    deleteTask,
  } = useStore();
  const { impact, notificationWarning } = useHapticFeedback();

  const [menuOpen, setMenuOpen] = useState(false);
  const [fabMenuOpen, setFabMenuOpen] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [renaming, setRenaming] = useState(false);
  useHoldSync(renaming);
  const [draftName, setDraftName] = useState('');
  const inputRef = useRef<TextInput>(null);

  const {
    anim: menuAnim,
    opacity: popupOpacity,
    open: openPopup,
    close: closePopup,
  } = useAnimatedPopup();
  const { anim: fabAnim, opacity: fabOpacity, open: openFab, close: closeFab } = useAnimatedPopup();

  const confirmDelete = useConfirmAction({
    onConfirm: async () => {
      await deleteFolder(folder!.id);
      setMenuOpen(false);
      router.back();
    },
    onHaptic: notificationWarning,
  });

  if (!folder) return <MissingEntry />;

  function openMenu() {
    confirmDelete.reset();
    setShowColorPicker(false);
    setMenuOpen(true);
    openPopup();
  }

  function closeMenu(cb?: () => void) {
    closePopup(() => {
      setMenuOpen(false);
      cb?.();
    });
  }

  function closeFabMenu(cb?: () => void) {
    closeFab(() => {
      setFabMenuOpen(false);
      cb?.();
    });
  }

  function handleStartRename() {
    setDraftName(folder!.name);
    setRenaming(true);
    setTimeout(() => inputRef.current?.focus(), 100);
  }

  async function handleSaveRename() {
    if (!draftName.trim()) return;
    await renameFolder(folder!.id, draftName.trim());
    impact();
    setRenaming(false);
  }

  async function handleColorSelect(color: string) {
    await updateFolderColor(folder!.id, color);
    impact();
  }

  async function handlePin() {
    await pinFolder(folder!.id, !folder!.pinned);
    impact();
    closeMenu();
  }

  async function handleArchive() {
    await archiveFolder(folder!.id, true);
    impact();
    setMenuOpen(false);
    router.back();
  }

  const popupTop = insets.top + 16 + 52 + 8;

  return (
    <View className="flex-1 bg-theme-bg">
      <PageHeader
        onBack={() => router.back()}
        editButton={{
          onPress: () => (renaming ? handleSaveRename() : handleStartRename()),
          active: renaming,
        }}
        moreButton={{ onPress: openMenu }}
      />

      {/* Hero card */}
      <View className="px-[18px] pt-3">
        <View className="bg-theme-paper2 rounded-[22px] p-5 pb-[18px] border border-theme-line2 overflow-hidden relative">
          <GrainOverlay />
          {/* Folded corner */}
          <View className="absolute top-0 right-0 w-7 h-7 bg-transparent rounded-tr-[22px] overflow-hidden">
            <View
              className="absolute top-0 right-0 w-7 h-7"
              style={{
                backgroundColor: 'rgba(232,200,154,0.12)',
                transform: [{ rotate: '45deg' }, { translateX: 14 }],
              }}
            />
          </View>

          <View className="flex-row items-center gap-2 mb-1.5">
            <FolderIcon size={20} color={folder.color} strokeWidth={2} />
            {renaming ? (
              <View className="flex-1">
                <CountedInput
                  ref={inputRef}
                  value={draftName}
                  onChangeText={(t) => setDraftName(t.slice(0, 30))}
                  maxLength={30}
                  onSubmitEditing={handleSaveRename}
                  style={{ fontSize: 22, lineHeight: 30 }}
                />
              </View>
            ) : (
              <HeaderText size={26} lineHeight={30}>
                {folder.name}
              </HeaderText>
            )}
          </View>
          {folder.note ? (
            <ThemeText
              variant="meta"
              size={13}
              color="ink2"
              style={{ marginTop: 4, lineHeight: 20 }}
            >
              {folder.note}
            </ThemeText>
          ) : null}
          <View className="flex-row gap-[18px] mt-3">
            {[
              { val: notes.length, label: 'notes' },
              { val: openCount, label: 'actions' },
              { val: notesThisWeek, label: 'this week' },
              { val: pinnedCount, label: 'pinned' },
            ]
              .filter(({ val }) => val > 0)
              .map(({ val, label }) => (
                <ThemeText key={label} variant="meta">
                  <ThemeText variant="chip" color="cream" size={16}>
                    {val}{' '}
                  </ThemeText>
                  {label}
                </ThemeText>
              ))}
          </View>
        </View>
      </View>

      {/* Save button */}
      {renaming && (
        <View className="px-4 pt-6">
          <TouchableOpacity
            onPress={handleSaveRename}
            disabled={!draftName.trim()}
            className="h-[52px] rounded-2xl bg-theme-amber items-center justify-center"
            style={{ opacity: draftName.trim() ? 1 : 0.4 }}
            activeOpacity={0.85}
          >
            <ThemeText variant="button" color={BUTTON_TEXT_ON_ACCENT}>
              save
            </ThemeText>
          </TouchableOpacity>
        </View>
      )}

      {/* Notes & Tasks pager */}
      <PagedSections>
        {/* Notes page */}
        <CardList
          sections={[{ title: 'notes', underlineWidth: 48, data: notes, tiltOffset: 1 }]}
          paddingTop={8}
          paddingBottom={insets.bottom + 180}
          renderCard={(note, index) => (
            <SwipeableCard
              isPinned={note.pinned}
              onTogglePin={() => updateNote(note.id, { pinned: !note.pinned })}
              onArchive={() => archiveNote(note.id, true)}
              onDelete={() => deleteNote(note.id)}
            >
              <NoteCard
                note={note}
                folder={folder}
                index={index}
                onPress={() => router.push(`/note/${note.id}`)}
              />
            </SwipeableCard>
          )}
        />

        {/* Tasks page */}
        <CardList
          sections={[{ title: 'actions', underlineWidth: 58, data: tasks }]}
          paddingTop={8}
          paddingBottom={insets.bottom + 180}
          renderCard={(task, index) => (
            <SwipeableCard
              isPinned={task.pinned}
              onTogglePin={() => pinTask(task.id, !task.pinned)}
              onArchive={() => archiveTask(task.id, true)}
              onDelete={() => deleteTask(task.id)}
            >
              <TaskCard
                task={task}
                folder={folder}
                index={index}
                onToggle={() => toggleTask(task.id)}
                onPress={() => router.push(`/task/${task.id}`)}
              />
            </SwipeableCard>
          )}
        />
      </PagedSections>

      <FAB
        onPress={() => {
          if (fabMenuOpen) {
            closeFabMenu();
          } else {
            setFabMenuOpen(true);
            openFab();
          }
        }}
      />

      {/* FAB popup — which kind of entry to add */}
      <PopupMenu
        visible={fabMenuOpen}
        onClose={() => closeFabMenu()}
        anim={fabAnim}
        opacity={fabOpacity}
        anchor="bottom-right"
        bottom={insets.bottom + 140}
        right={20}
      >
        {NOTE_KINDS.map((kind) => (
          <MenuRow
            key={kind}
            icon={<KindSymbol kind={kind} />}
            label={kind}
            onPress={() =>
              closeFabMenu(() => router.push(`/note/new?folderId=${folder.id}&kind=${kind}`))
            }
          />
        ))}
        <MenuRow
          icon={<KindSymbol kind="action" />}
          label="action"
          onPress={() => closeFabMenu(() => router.push(`/task/new?folderId=${folder.id}`))}
          borderBottom={false}
        />
      </PopupMenu>

      {/* Popup menu */}
      <PopupMenu
        visible={menuOpen}
        onClose={() => closeMenu()}
        anim={menuAnim}
        opacity={popupOpacity}
        anchor="top-right"
        top={popupTop}
      >
        <MenuRow
          label="change color"
          right={<ColorDot color={folder.color} size={8} />}
          onPress={() => setShowColorPicker((v) => !v)}
        />

        {showColorPicker && (
          <View className="px-3 py-2.5 border-b border-theme-line">
            <ColorSwatchPicker selectedColor={folder.color} onSelect={handleColorSelect} />
          </View>
        )}

        <MenuRow
          label={folder.pinned ? 'unpin' : 'pin to top'}
          right={
            folder.pinned ? (
              <ThemeText variant="meta" color="amber">
                pinned
              </ThemeText>
            ) : undefined
          }
          onPress={handlePin}
        />

        <MenuRow label="archive" onPress={handleArchive} />

        <MenuRow
          label={confirmDelete.needsConfirm ? 'tap again to confirm' : 'delete folder'}
          labelColor={DELETE_COLOR}
          onPress={confirmDelete.handlePress}
          borderBottom={false}
        />
      </PopupMenu>
    </View>
  );
}
