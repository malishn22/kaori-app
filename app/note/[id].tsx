import React, { useState, useRef } from 'react';
import { View, TouchableOpacity, Share } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FolderIcon } from '@/assets/icons';
import { useStore } from '@/providers/StoreProvider';
import {
  useHapticFeedback,
  useAnimatedPopup,
  useInlineEdit,
  useConfirmAction,
  useActiveFolders,
  useSpeechToText,
} from '@/hooks';
import {
  ThemeText,
  Chip,
  PageHeader,
  MissingEntry,
  GrainOverlay,
  FormatToolbar,
  MenuRow,
  PopupMenu,
  FolderChipSelector,
  KindSelector,
  KindSymbol,
  EditorScreen,
  TextContent,
  type TextContentHandle,
} from '@/components/ui';
import { computeDisplayStrings } from '@/utils/time';
import { toEditableText, fromEditableText } from '@/utils/links';
import { BUTTON_TEXT_ON_ACCENT, DELETE_COLOR, KIND_COLORS } from '@/constants';
import type { NoteKind } from '@/types';

export default function NoteDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { notes, updateNote, deleteNote, archiveNote, convertNoteToTask } = useStore();
  const folders = useActiveFolders();
  const note = notes.find((n) => n.id === id);
  const folder = note?.folder ? folders.find((f) => f.id === note.folder) : undefined;

  const { impactOnSave, impact, notificationWarning } = useHapticFeedback();

  const editorRef = useRef<TextContentHandle>(null);

  const { editing, draft, setDraft, startEditing, cancelEdit } = useInlineEdit({
    initialValue: note?.text ?? '',
    onSave: async (trimmed) => {
      const { text, links } = fromEditableText(trimmed);
      await updateNote(note!.id, { text, links });
      impactOnSave();
    },
  });

  const { isListening, isAvailable, start, stop } = useSpeechToText({
    onTranscript: (transcript, isFinal) => editorRef.current?.updateDictation(transcript, isFinal),
  });

  function handleMic() {
    if (isListening) {
      stop();
    } else {
      editorRef.current?.beginDictation();
      start();
    }
  }

  const confirmDelete = useConfirmAction({
    onConfirm: async () => {
      await deleteNote(note!.id);
      setMenuOpen(false);
      router.back();
    },
    onHaptic: notificationWarning,
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [movingFolder, setMovingFolder] = useState(false);
  const [changingKind, setChangingKind] = useState(false);

  const {
    anim: menuAnim,
    opacity: popupOpacity,
    open: openPopup,
    close: closePopup,
  } = useAnimatedPopup();

  if (!note) return <MissingEntry />;

  const kind = note.kind ?? 'note';

  // Not the stored date: that says "today" forever.
  const created = computeDisplayStrings(note.createdAt);

  const wordCount = (editing ? draft : note.text).trim().split(/\s+/).filter(Boolean).length;

  function openMenu() {
    confirmDelete.reset();
    setMovingFolder(false);
    setChangingKind(false);
    setMenuOpen(true);
    openPopup();
  }

  function closeMenu(cb?: () => void) {
    closePopup(() => {
      setMenuOpen(false);
      cb?.();
    });
  }

  async function handleSave() {
    if (!draft.trim()) return;
    const { text, links } = fromEditableText(draft.trim());
    await updateNote(note!.id, { text, links });
    impactOnSave();
    cancelEdit();
  }

  async function handleShare() {
    closeMenu(async () => {
      await Share.share({ message: note?.text ?? '' });
    });
  }

  async function handlePin() {
    await updateNote(note?.id ?? '', { pinned: !note?.pinned });
    impact();
    closeMenu();
  }

  async function handleMoveFolder(folderId: string | null) {
    await updateNote(note!.id, { folder: folderId });
    impact();
    closeMenu();
  }

  async function handleChangeKind(next: NoteKind) {
    await updateNote(note!.id, { kind: next });
    impact();
    closeMenu();
  }

  function handleBack() {
    if (editing) {
      cancelEdit();
    } else {
      router.back();
    }
  }

  function handleCheckboxToggle(next: string) {
    updateNote(note!.id, { text: next });
    impact();
  }

  const popupTop = insets.top + 16 + 52 + 8;

  return (
    <View className="flex-1 bg-theme-bg">
      <PageHeader
        onBack={handleBack}
        editButton={{
          onPress: () => startEditing(toEditableText(note.text, note.links)),
          active: editing,
        }}
        moreButton={{ onPress: openMenu }}
      />

      <EditorScreen
        toolbarVisible={editing}
        toolbar={
          <FormatToolbar
            onCheckbox={() => editorRef.current?.insertCheckbox()}
            onDotted={() => editorRef.current?.insertDotted()}
            onNumbered={() => editorRef.current?.insertNumbered()}
            onStrikethrough={() => editorRef.current?.wrapStrikethrough()}
            onMic={handleMic}
            isListening={isListening}
            isMicAvailable={isAvailable}
          />
        }
      >
        <View className="px-6 pt-6">
          {/* Folder pill */}
          {folder && (
            <View className="self-start mb-4">
              <Chip color={folder.color}>
                <FolderIcon size={13} color={folder.color} strokeWidth={2} />
                <ThemeText variant="chip" size={12} color="cream">
                  {folder.name}
                </ThemeText>
              </Chip>
            </View>
          )}

          <View className="mb-3 flex-row items-center gap-2">
            <KindSymbol kind={kind} />
            <ThemeText variant="chip" size={13} color={KIND_COLORS[kind]}>
              {kind}
            </ThemeText>
          </View>

          <TextContent
            ref={editorRef}
            text={note.text}
            links={note.links}
            editing={editing}
            draft={draft}
            onDraftChange={setDraft}
            onCheckboxToggle={handleCheckboxToggle}
          />

          {/* Meta */}
          <View className="flex-row gap-3 mt-[18px]">
            <ThemeText variant="meta">
              {created.date}, {created.time}
            </ThemeText>
            <ThemeText variant="meta" style={{ opacity: 0.4 }}>
              ·
            </ThemeText>
            <ThemeText variant="meta">{wordCount} words</ThemeText>
          </View>
        </View>

        {/* Tags */}
        {note.tags.length > 0 && (
          <View className="px-[18px] pt-6">
            <View className="bg-theme-paper rounded-card p-4 border border-theme-line overflow-hidden">
              <GrainOverlay />
              <ThemeText
                variant="caption"
                size={11}
                letterSpacing={0.4}
                style={{ marginBottom: 8 }}
              >
                tags
              </ThemeText>
              <View className="flex-row flex-wrap gap-2">
                {note.tags.map((tag) => (
                  <Chip key={tag} paddingVertical={4}>
                    <ThemeText variant="chip" size={13} color="ink2">
                      #{tag}
                    </ThemeText>
                  </Chip>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Save bar (edit mode only) */}
        {editing ? (
          <View className="px-4 pt-6">
            <TouchableOpacity
              onPress={handleSave}
              disabled={!draft.trim()}
              className="h-[52px] rounded-2xl bg-theme-amber items-center justify-center"
              style={{ opacity: draft.trim() ? 1 : 0.4 }}
              activeOpacity={0.85}
            >
              <ThemeText variant="button" color={BUTTON_TEXT_ON_ACCENT}>
                save
              </ThemeText>
            </TouchableOpacity>
          </View>
        ) : null}
      </EditorScreen>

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
          label="change kind"
          right={
            <View className="flex-row items-center gap-[5px]">
              <KindSymbol kind={kind} size={12} />
              <ThemeText variant="meta">{kind}</ThemeText>
            </View>
          }
          onPress={() => setChangingKind((v) => !v)}
        />

        {changingKind && (
          <View className="px-3 py-2.5 border-b border-theme-line">
            <KindSelector selected={kind} onSelect={handleChangeKind} />
          </View>
        )}

        <MenuRow
          label="move to folder"
          right={
            folder ? (
              <View className="flex-row items-center gap-[5px]">
                <FolderIcon size={12} color={folder.color} strokeWidth={2} />
                <ThemeText variant="meta">{folder.name}</ThemeText>
              </View>
            ) : (
              <ThemeText variant="meta" size={13} color="ink4">
                ›
              </ThemeText>
            )
          }
          onPress={() => setMovingFolder((v) => !v)}
        />

        {movingFolder && (
          <View className="px-3 py-2.5 border-b border-theme-line">
            <FolderChipSelector
              folders={folders}
              selected={note.folder}
              onSelect={handleMoveFolder}
            />
          </View>
        )}

        <MenuRow
          label={note.pinned ? 'unpin' : 'pin'}
          right={
            note.pinned ? (
              <ThemeText variant="meta" color="amber">
                pinned
              </ThemeText>
            ) : undefined
          }
          onPress={handlePin}
        />

        <MenuRow label="share" onPress={handleShare} />

        <MenuRow
          label="convert to action"
          onPress={() => {
            const taskId = convertNoteToTask(note.id);
            setMenuOpen(false);
            if (taskId) router.replace(`/task/${taskId}`);
          }}
        />

        <MenuRow
          label="archive"
          onPress={async () => {
            await archiveNote(note!.id, true);
            impact();
            setMenuOpen(false);
            router.back();
          }}
        />

        <MenuRow
          label={confirmDelete.needsConfirm ? 'tap again to confirm' : 'delete'}
          labelColor={DELETE_COLOR}
          onPress={confirmDelete.handlePress}
          borderBottom={false}
        />
      </PopupMenu>
    </View>
  );
}
