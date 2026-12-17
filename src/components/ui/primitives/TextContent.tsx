import React, { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react';
import { TextInput, Linking, type TextStyle } from 'react-native';
import { applyTranscript, beginDictation, followEdit, type Dictation } from 'kaori-core';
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
  // Results can arrive faster than renders, so each builds on this and not on the rendered draft.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [linkAction, setLinkAction] = useState<{ url: string; label: string } | null>(null);

  const changeDraft = useCallback(
    (next: string) => {
      if (dictationRef.current) {
        dictationRef.current = followEdit(draftRef.current, next, dictationRef.current);
      }
      draftRef.current = next;
      onDraftChange(next);
    },
    [onDraftChange],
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
        dictationRef.current = beginDictation(selectionRef.current.start);
      },
      updateDictation: (transcript: string, isFinal: boolean) => {
        if (!dictationRef.current) return;
        const next = applyTranscript(draftRef.current, dictationRef.current, transcript, isFinal);
        dictationRef.current = next.dictation;
        if (next.text === draftRef.current) return;
        selectionRef.current = { start: next.dictation.end, end: next.dictation.end };
        draftRef.current = next.text;
        onDraftChange(next.text);
      },
    }),
    [changeDraft, onDraftChange],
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
        value={draft}
        onChangeText={changeDraft}
        onSelectionChange={(e) => {
          selectionRef.current = e.nativeEvent.selection;
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.ink4}
        multiline
        autoFocus
        selectionColor={colors.amber}
        cursorColor={colors.amber}
      />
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
