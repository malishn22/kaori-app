import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { useConfirmAction, useHapticFeedback } from '@/hooks';
import { ArchiveIcon, BookmarkIcon, TrashIcon } from '@/assets/icons';
import { DELETE_COLOR } from '@/constants';
import { ThemeText } from '../primitives/ThemeText';

const PIN_THRESHOLD = 20;
const PIN_DAMPING = 0.4;
const PIN_WING_WIDTH = 36;
const ACTIONS_WIDTH = 132;
const OPEN_THRESHOLD = ACTIONS_WIDTH / 2;
const FLING_VELOCITY = 500;
const SNAP_DURATION = 150;

// Only one card shows its buttons at a time.
let closeCurrent: (() => void) | null = null;

/** Hides the archive/delete buttons of whichever card is showing them. */
export function closeOpenCard() {
  closeCurrent?.();
}

type Props = {
  children: React.ReactNode;
  isPinned: boolean;
  onTogglePin: () => void;
  onArchive: () => void;
  onDelete: () => void;
};

function PinWing({ isPinned, amberColor }: { isPinned: boolean; amberColor: string }) {
  return (
    <View className="w-9 justify-center items-center">
      <BookmarkIcon size={16} color={amberColor} fill={isPinned ? 'transparent' : amberColor} />
      <ThemeText variant="chip" size={9} color={amberColor} className="mt-0.5">
        {isPinned ? 'unpin' : 'pin'}
      </ThemeText>
    </View>
  );
}

type ActionButtonProps = {
  icon: React.ReactNode;
  label: string;
  color: string;
  onPress: () => void;
};

function ActionButton({ icon, label, color, onPress }: ActionButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-1 items-center justify-center"
    >
      {icon}
      <ThemeText variant="chip" size={11} color={color} className="mt-1">
        {label}
      </ThemeText>
    </TouchableOpacity>
  );
}

/** Swipe right to pin or unpin, swipe left to show the archive and delete buttons. */
export function SwipeableCard({ children, isPinned, onTogglePin, onArchive, onDelete }: Props) {
  const { colors } = useTheme();
  const { impact, notificationWarning } = useHapticFeedback();
  const [isOpen, setIsOpen] = useState(false);
  const translateX = useSharedValue(0);
  /** Where the card sits when no finger is on it: 0, or -ACTIONS_WIDTH while open. */
  const restX = useSharedValue(0);

  const {
    needsConfirm,
    handlePress: pressDelete,
    reset: resetDelete,
  } = useConfirmAction({ onConfirm: onDelete, onHaptic: notificationWarning });

  const close = useCallback(() => {
    if (closeCurrent === close) closeCurrent = null;
    restX.value = 0;
    translateX.value = withTiming(0, { duration: SNAP_DURATION });
    setIsOpen(false);
    resetDelete();
  }, [restX, translateX, resetDelete]);

  const markOpen = useCallback(() => {
    closeCurrent = close;
    setIsOpen(true);
  }, [close]);

  const closeOthers = useCallback(() => {
    if (closeCurrent !== close) closeOpenCard();
  }, [close]);

  useEffect(
    () => () => {
      if (closeCurrent === close) closeCurrent = null;
    },
    [close],
  );

  const togglePin = useCallback(() => {
    onTogglePin();
    impact();
  }, [onTogglePin, impact]);

  function handleArchive() {
    close();
    impact();
    onArchive();
  }

  const pan = Gesture.Pan()
    .activeOffsetX([-15, 15])
    .onStart(() => {
      runOnJS(closeOthers)();
    })
    .onUpdate((e) => {
      const x = restX.value + e.translationX;
      if (x < 0) {
        translateX.value = Math.max(x, -ACTIONS_WIDTH);
      } else {
        // An open card only slides shut: the pin shows on a swipe that starts from closed.
        translateX.value = restX.value < 0 ? 0 : x * PIN_DAMPING;
      }
    })
    .onEnd((e) => {
      if (restX.value < 0) {
        const shut =
          e.translationX > OPEN_THRESHOLD || (e.translationX > 0 && e.velocityX > FLING_VELOCITY);
        if (shut) {
          restX.value = 0;
          runOnJS(close)();
        }
        return;
      }
      if (e.translationX > PIN_THRESHOLD) {
        runOnJS(togglePin)();
        return;
      }
      const open =
        e.translationX < -OPEN_THRESHOLD || (e.translationX < 0 && e.velocityX < -FLING_VELOCITY);
      if (open) {
        restX.value = -ACTIONS_WIDTH;
        runOnJS(markOpen)();
      }
    })
    // Also runs when the gesture is cancelled, e.g. by the list taking over.
    .onFinalize(() => {
      translateX.value = withTiming(restX.value, { duration: SNAP_DURATION });
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View className="overflow-hidden">
      <GestureDetector gesture={pan}>
        <Animated.View
          className="flex-row"
          style={[{ marginLeft: -PIN_WING_WIDTH, marginRight: -ACTIONS_WIDTH }, rowStyle]}
        >
          <PinWing isPinned={isPinned} amberColor={colors.amber} />
          <View className="flex-1">
            {children}
            {isOpen && (
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={close}
                accessibilityRole="button"
                accessibilityLabel="hide buttons"
              />
            )}
          </View>
          <View
            className="flex-row py-1 pl-2"
            style={{ width: ACTIONS_WIDTH }}
            pointerEvents={isOpen ? 'auto' : 'none'}
            accessibilityElementsHidden={!isOpen}
            importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
          >
            <ActionButton
              icon={<ArchiveIcon size={20} color={colors.ink2} />}
              label="archive"
              color={colors.ink2}
              onPress={handleArchive}
            />
            <ActionButton
              icon={<TrashIcon size={20} color={DELETE_COLOR} />}
              label={needsConfirm ? 'sure?' : 'delete'}
              color={DELETE_COLOR}
              onPress={pressDelete}
            />
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
