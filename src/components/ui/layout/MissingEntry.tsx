import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useStore } from '@/providers/StoreProvider';
import { PageHeader } from './PageHeader';
import { ThemeText } from '../primitives/ThemeText';

/** What an entry's page shows when the entry is gone, e.g. deleted on another device. */
export function MissingEntry() {
  const router = useRouter();
  const { dataLoaded } = useStore();
  // Deleting it here also ends up on this page, for as long as it takes to close.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), 600);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View className="flex-1 bg-theme-bg">
      <PageHeader onBack={() => router.back()} />
      {settled && dataLoaded && (
        <View className="items-center pt-[76px]">
          <ThemeText variant="meta" color="ink4">
            this was deleted
          </ThemeText>
        </View>
      )}
    </View>
  );
}
