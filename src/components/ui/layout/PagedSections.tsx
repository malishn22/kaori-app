import React, { useRef, useState } from 'react';
import { View, ScrollView, Dimensions } from 'react-native';
import { useTheme } from '@/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;

type PagedSectionsProps = {
  children: React.ReactNode[];
};

export function PagedSections({ children }: PagedSectionsProps) {
  const { colors } = useTheme();
  const [activePage, setActivePage] = useState(0);
  // Pages get an exact height: a list inside one builds only what fits on screen, which it can't
  // tell if it is free to grow as tall as its content.
  const [pageHeight, setPageHeight] = useState(0);
  const pageCount = React.Children.count(children);
  // Pages are built once they are next to the one on screen, and stay built after that.
  const reached = useRef(0);
  reached.current = Math.max(reached.current, activePage + 1);

  return (
    <>
      <View className="flex-row justify-center gap-1.5 py-3">
        {Array.from({ length: pageCount }, (_, i) => (
          <View
            key={i}
            className="size-1.5 rounded-full"
            style={{
              backgroundColor: activePage === i ? colors.cream : colors.ink4,
              opacity: activePage === i ? 1 : 0.3,
            }}
          />
        ))}
      </View>

      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => setPageHeight(e.nativeEvent.layout.height)}
        onMomentumScrollEnd={(e) => {
          const page = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
          setActivePage(page);
        }}
        style={{ flex: 1 }}
      >
        {React.Children.map(children, (child, i) => (
          <View style={{ width: SCREEN_WIDTH, height: pageHeight }}>
            {pageHeight > 0 && i <= reached.current ? child : null}
          </View>
        ))}
      </ScrollView>
    </>
  );
}
