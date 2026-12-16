import React from 'react';
import { View, ScrollView } from 'react-native';
import { KIND_COLORS, NOTE_KINDS } from '@/constants';
import type { NoteKind } from '@/types';
import { Chip } from '../primitives/Chip';
import { KindSymbol } from '../primitives/KindSymbol';
import { ThemeText } from '../primitives/ThemeText';

type Props = {
  selected: NoteKind;
  onSelect: (kind: NoteKind) => void;
};

export function KindSelector({ selected, onSelect }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View className="flex-row gap-1.5">
        {NOTE_KINDS.map((kind) => {
          const active = kind === selected;
          return (
            <Chip
              key={kind}
              color={KIND_COLORS[kind]}
              active={active}
              onPress={() => onSelect(kind)}
            >
              <KindSymbol kind={kind} size={12} />
              <ThemeText variant="chip" size={13} color={active ? KIND_COLORS[kind] : 'ink2'}>
                {kind}
              </ThemeText>
            </Chip>
          );
        })}
      </View>
    </ScrollView>
  );
}
