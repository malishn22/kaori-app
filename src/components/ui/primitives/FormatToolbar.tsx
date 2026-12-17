import React, { useState } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { KaoriDictation } from '@/modules/kaori-dictation';
import { useTheme } from '@/theme';
import {
  CircleIcon,
  DotLineIcon,
  NumberedListIcon,
  StrikethroughIcon,
  MicIcon,
} from '@/assets/icons';
import { ConfirmationDialog } from './ConfirmationDialog';

type Props = {
  onCheckbox: () => void;
  onDotted: () => void;
  onNumbered: () => void;
  onStrikethrough: () => void;
  onMic: () => void;
  isListening: boolean;
};

export function FormatToolbar({
  onCheckbox,
  onDotted,
  onNumbered,
  onStrikethrough,
  onMic,
  isListening,
}: Props) {
  const { colors } = useTheme();
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [modelDialog, setModelDialog] = useState<'offer' | 'downloading' | null>(null);

  function handleMicPress() {
    if (!KaoriDictation) {
      setShowUnavailable(true);
      return;
    }
    if (!isListening && !KaoriDictation.isModelDownloaded()) {
      setModelDialog(KaoriDictation.isDownloading() ? 'downloading' : 'offer');
      return;
    }
    onMic();
  }

  return (
    <View className="flex-row items-center h-[46px] px-2 border-t border-theme-line bg-theme-bg">
      <TouchableOpacity
        onPress={handleMicPress}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        className="size-9 items-center justify-center rounded-full border"
        activeOpacity={0.6}
        style={{
          borderColor: isListening ? colors.amber : colors.line2,
          backgroundColor: isListening ? `${colors.amber}22` : 'transparent',
        }}
      >
        <MicIcon size={18} color={colors.amber} />
      </TouchableOpacity>

      <View className="w-px h-6 mx-2" style={{ backgroundColor: colors.line2 }} />

      <TouchableOpacity
        onPress={onCheckbox}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        className="size-10 items-center justify-center"
        activeOpacity={0.6}
      >
        <CircleIcon size={22} color={colors.amber} />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onDotted}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        className="size-10 items-center justify-center"
        activeOpacity={0.6}
      >
        <DotLineIcon size={20} color={colors.amber} />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onNumbered}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        className="size-10 items-center justify-center"
        activeOpacity={0.6}
      >
        <NumberedListIcon size={20} color={colors.amber} />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={onStrikethrough}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        className="size-10 items-center justify-center"
        activeOpacity={0.6}
      >
        <StrikethroughIcon size={16} color={colors.amber} />
      </TouchableOpacity>

      <ConfirmationDialog
        visible={showUnavailable}
        title="dictation unavailable"
        subtitle="voice input needs the full Android app."
        actions={[{ label: 'got it', onPress: () => setShowUnavailable(false) }]}
        onClose={() => setShowUnavailable(false)}
      />

      <ConfirmationDialog
        visible={modelDialog === 'offer'}
        title="download dictation?"
        subtitle="english only. needed once, then it works offline. progress is in your profile."
        actions={[
          {
            label: 'download (142 MB)',
            color: 'amber',
            onPress: () => {
              setModelDialog(null);
              KaoriDictation?.downloadModel();
            },
          },
          { label: 'not now', onPress: () => setModelDialog(null) },
        ]}
        onClose={() => setModelDialog(null)}
      />

      <ConfirmationDialog
        visible={modelDialog === 'downloading'}
        title="still downloading"
        subtitle="dictation works once the download is done. progress is in your profile."
        actions={[{ label: 'got it', onPress: () => setModelDialog(null) }]}
        onClose={() => setModelDialog(null)}
      />
    </View>
  );
}
