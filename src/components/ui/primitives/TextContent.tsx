import React, { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { Text, TextInput, Linking, type TextStyle } from 'react-native';
import {
  applyTranscript,
  beginDictation,
  followEdit,
  moveCursor,
  previewRanges,
  type Dictation,
  type TextRange,
} from 'kaori-core';
import { useTheme, FONT } from '@/theme';
import { FormattedText } from './FormattedText';
import { ConfirmationDialog } from './ConfirmationDialog';
import {
  insertCheckboxAtCursor,
  insertDottedAtCursor,
  insertNumberedAtCursor,
  wrapStrikethrough,
  toggleCheckboxLine,
} from '@/utils/noteFormat';
import { getDomain } from '@/utils/links';

export type TextContentHandle = {
  insertCheckbox: () => void;
  insertDotted: () => void;
  insertNumbered: () => void;
  wrapStrikethrough: () => void;
  beginDictation: () => void;
  updateDictation: (transcript: string, isFinal: boolean) => void;
  endDictation: () => void;
};

type Props = {
  text: string;
  links: Record<string, string>;
  editing: boolean;
  draft: string;
  onDraftChange: (next: string) => void;
  onCheckboxToggle: (nextText: string) => void;
  textStyle?: TextStyle;
  placeholder?: string;
};

export const TextContent = forwardRef<TextContentHandle, Props>(function TextContent(
  { text, links, editing, draft, onDraftChange, onCheckboxToggle, textStyle, placeholder },
  ref,
) {
  const { colors } = useTheme();
  const selectionRef = useRef({ start: 0, end: 0 });
  const dictationRef = useRef<Dictation | null>(null);
  // Where the text field will report the cursor after words are put in. Any other report is the user.
  const expectedCursorsRef = useRef<number[]>([]);
  const [preview, setPreview] = useState<TextRange[]>([]);
  // Results can arrive faster than renders, so each builds on this and not on the rendered draft.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [linkAction, setLinkAction] = useState<{ url: string; label: string } | null>(null);

  const setDictation = useCallback((next: Dictation | null) => {
    dictationRef.current = next;
    const ranges = next ? previewRanges(next) : [];
    setPreview((shown) => (shown.length === 0 && ranges.length === 0 ? shown : ranges));
  }, []);

  const changeDraft = useCallback(
    (next: string) => {
      if (dictationRef.current) {
        setDictation(followEdit(draftRef.current, next, dictationRef.current));
      }
      draftRef.current = next;
      onDraftChange(next);
    },
    [onDraftChange, setDictation],
  );

  useImperativeHandle(
    ref,
    () => ({
      insertCheckbox: () => {
        const { newText } = insertCheckboxAtCursor(draftRef.current, selectionRef.current.start);
        changeDraft(newText);
      },
      insertDotted: () => {
        const { newText } = insertDottedAtCursor(draftRef.current, selectionRef.current.start);
        changeDraft(newText);
      },
      insertNumbered: () => {
        const { newText } = insertNumberedAtCursor(draftRef.current, selectionRef.current.start);
        changeDraft(newText);
      },
      wrapStrikethrough: () => {
        const { start, end } = selectionRef.current;
        const { newText } = wrapStrikethrough(draftRef.current, start, end);
        changeDraft(newText);
      },
      beginDictation: () => {
        expectedCursorsRef.current = [];
        setDictation(beginDictation(selectionRef.current.start));
      },
      updateDictation: (transcript: string, isFinal: boolean) => {
        if (!dictationRef.current) return;
        const next = applyTranscript(draftRef.current, dictationRef.current, transcript, isFinal);
        setDictation(next.dictation);
        if (next.text === draftRef.current) return;
        // The field keeps the cursor the same distance from the end of the text.
        const added = next.text.length - draftRef.current.length;
        const cursor = Math.max(0, selectionRef.current.end + added);
        selectionRef.current = { start: cursor, end: cursor };
        if (added !== 0) expectedCursorsRef.current.push(cursor);
        draftRef.current = next.text;
        onDraftChange(next.text);
      },
      endDictation: () => setDictation(null),
    }),
    [changeDraft, onDraftChange, setDictation],
  );

  function handleCheckboxToggle(lineIndex: number) {
    onCheckboxToggle(toggleCheckboxLine(text, lineIndex));
  }

  if (editing) {
    return (
      <TextInput
        style={{
          fontFamily: FONT.kalam,
          fontSize: 20,
          color: colors.ink,
          lineHeight: 28,
          letterSpacing: 0.1,
          textAlignVertical: 'top',
        }}
        // Only children can be styled, and a text field takes either them or a value.
        value={preview.length > 0 ? undefined : draft}
        onChangeText={changeDraft}
        onSelectionChange={(e) => {
          const { selection } = e.nativeEvent;
          const expected = expectedCursorsRef.current.indexOf(selection.end);
          if (expected >= 0) {
            expectedCursorsRef.current.splice(0, expected + 1);
          } else {
            selectionRef.current = selection;
            expectedCursorsRef.current = [];
            if (dictationRef.current) {
              setDictation(moveCursor(draftRef.current, dictationRef.current, selection.end));
            }
          }
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.ink4}
        multiline
        autoFocus
        selectionColor={colors.amber}
        cursorColor={colors.amber}
      >
        {preview.length > 0 ? <PreviewText text={draft} preview={preview} /> : null}
      </TextInput>
    );
  }

  return (
    <>
      <FormattedText
        text={text}
        links={links}
        size={20}
        lineHeight={28}
        letterSpacing={0.1}
        style={textStyle}
        onLinkPress={(url, label) => setLinkAction({ url, label })}
        onCheckboxToggle={handleCheckboxToggle}
      />

      <ConfirmationDialog
        visible={!!linkAction}
        title={linkAction?.label ?? ''}
        subtitle={linkAction ? getDomain(linkAction.url) : undefined}
        actions={[
          {
            label: 'open link',
            color: 'amber',
            onPress: () => {
              if (linkAction) Linking.openURL(linkAction.url);
              setLinkAction(null);
            },
          },
        ]}
        onClose={() => setLinkAction(null)}
      />
    </>
  );
});

/** The draft, with what is still being heard in a fainter colour. */
function PreviewText({ text, preview }: { text: string; preview: TextRange[] }) {
  const { colors } = useTheme();
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const { start, end } of preview) {
    parts.push(
      text.slice(at, start),
      <Text key={start} style={{ color: colors.ink3 }}>
        {text.slice(start, end)}
      </Text>,
    );
    at = end;
  }
  parts.push(text.slice(at));
  return <Text>{parts}</Text>;
}
