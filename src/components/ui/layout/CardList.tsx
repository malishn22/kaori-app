import React from 'react';
import { SectionList, View } from 'react-native';
import { SectionTitle } from '../primitives/SectionTitle';
import { closeOpenCard } from '../cards/SwipeableCard';

export type CardSection<T> = {
  title: string;
  underlineWidth: number;
  data: T[];
  /** Shifts which tilt the section's cards start with. */
  tiltOffset?: number;
};

type Props<T> = {
  sections: CardSection<T>[];
  renderCard: (item: T, index: number) => React.ReactElement;
  paddingTop?: number;
  paddingBottom: number;
};

const SECTION_GAP = 28;
const CARD_GAP = 12;

/** Titled sections of cards. Only the cards near the screen are built, so a list can be long. */
export function CardList<T extends { id: string }>({
  sections,
  renderCard,
  paddingTop = SECTION_GAP,
  paddingBottom,
}: Props<T>) {
  return (
    <SectionList<T, CardSection<T>>
      sections={sections}
      keyExtractor={(item) => item.id}
      renderSectionHeader={({ section }) => (
        <View
          className="px-6 pb-3"
          style={{ paddingTop: section === sections[0] ? 0 : SECTION_GAP }}
        >
          <SectionTitle underlineWidth={section.underlineWidth}>{section.title}</SectionTitle>
        </View>
      )}
      renderItem={({ item, index, section }) => (
        <View className="px-[18px]" style={{ paddingTop: index === 0 ? 0 : CARD_GAP }}>
          {renderCard(item, index + (section.tiltOffset ?? 0))}
        </View>
      )}
      onScrollBeginDrag={closeOpenCard}
      stickySectionHeadersEnabled={false}
      initialNumToRender={10}
      maxToRenderPerBatch={8}
      windowSize={9}
      contentContainerStyle={{ paddingTop, paddingBottom }}
      showsVerticalScrollIndicator={false}
    />
  );
}
