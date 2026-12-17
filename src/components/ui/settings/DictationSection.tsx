import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { KaoriDictation } from '@/modules/kaori-dictation';
import { useTheme } from '@/theme';
import { useConfirmAction } from '@/hooks';
import { MicIcon } from '@/assets/icons';
import { GrainOverlay } from '../primitives/GrainOverlay';
import { SectionTitle } from '../primitives/SectionTitle';
import { MenuRow } from '../layout/MenuRow';

type State = 'missing' | 'downloading' | 'failed' | 'ready';

function currentState(): State {
  if (KaoriDictation?.isDownloading()) return 'downloading';
  return KaoriDictation?.isModelDownloaded() ? 'ready' : 'missing';
}

/** Gets the speech model onto the phone, or off it. */
export function DictationSection() {
  const { colors } = useTheme();
  const [state, setState] = useState(currentState);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!KaoriDictation) return;
    const subscriptions = [
      KaoriDictation.addListener('downloadProgress', (e) => setProgress(e.progress)),
      KaoriDictation.addListener('downloadEnd', ({ error }) => {
        if (error) console.warn('Speech model download failed:', error);
        setState(error ? 'failed' : 'ready');
      }),
    ];
    return () => subscriptions.forEach((sub) => sub.remove());
  }, []);

  const remove = useConfirmAction({
    onConfirm: async () => {
      await KaoriDictation?.deleteModel();
      remove.reset();
      setState('missing');
    },
  });

  if (!KaoriDictation) return null;

  function download() {
    setProgress(null);
    setState('downloading');
    KaoriDictation?.downloadModel();
  }

  const row = {
    missing: {
      label: 'download dictation',
      subtitle: '142 MB. english, works offline',
      onPress: download,
    },
    downloading: {
      label: 'downloading dictation',
      subtitle: progress === null ? 'starting' : `${Math.floor(progress * 100)}%`,
      onPress: undefined,
    },
    failed: {
      label: 'download stopped',
      subtitle: 'tap to go on where it stopped',
      onPress: download,
    },
    ready: {
      label: remove.needsConfirm ? 'tap again to remove' : 'remove dictation model',
      subtitle: 'the mic works offline. removing frees 142 MB',
      onPress: remove.handlePress,
    },
  }[state];

  return (
    <>
      <SectionTitle underlineWidth={62}>dictation</SectionTitle>
      <View className="mt-3 mb-7 bg-theme-paper rounded-[14px] border border-theme-line overflow-hidden">
        <GrainOverlay />
        <MenuRow
          icon={<MicIcon size={18} color={colors.ink3} strokeWidth={1.4} />}
          label={row.label}
          subtitle={row.subtitle}
          onPress={row.onPress}
          borderBottom={false}
          gap={12}
        />
      </View>
    </>
  );
}
