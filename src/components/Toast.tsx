import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

const SHOW_MS = 2500;
const ABOVE_TAB_BAR = 88;

let show: ((text: string) => void) | undefined;

// The form that saved is already closing, so the message lives in the layout above all screens.
export function showToast(text: string) {
  show?.(text);
}

// Reanimated leaves out the motion while Android's "Remove animations" is on.
export function Toast() {
  const insets = useSafeAreaInsets();
  // An object, so the same text shown again starts its time again.
  const [message, setMessage] = useState<{ text: string }>();

  useEffect(() => {
    show = (text) => {
      setMessage({ text });
      AccessibilityInfo.announceForAccessibility(text);
    };
    return () => {
      show = undefined;
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(undefined), SHOW_MS);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message) return null;
  return (
    <Animated.View
      testID="toast"
      pointerEvents="none"
      entering={FadeInDown.duration(200)}
      exiting={FadeOut.duration(150)}
      style={[styles.area, { bottom: insets.bottom + ABOVE_TAB_BAR }]}
    >
      <Text style={styles.text}>{message.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  area: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  text: {
    ...typography.bodyStrong,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: colors.primary,
    color: colors.onPrimary,
    textAlign: 'center',
  },
});
