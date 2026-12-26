import type { ReactNode, Ref } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useData } from '@/features/records/DataProvider';
import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type Props = { title?: string; scrollRef?: Ref<ScrollViewInstance>; children: ReactNode };

// Safe area, offline banner, scrolling and keyboard handling shared by the signed-in screens.
export function Screen({ title, scrollRef, children }: Props) {
  const insets = useSafeAreaInsets();
  const { offline } = useData();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { paddingTop: insets.top }]}>
      {offline && (
        <Text accessibilityRole="alert" style={styles.offline}>
          {copy.offline}
        </Text>
      )}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>
          {title !== undefined && (
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          )}
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const cardStyle = {
  padding: 20,
  borderRadius: 24,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.surface,
} as const;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  offline: {
    ...typography.label,
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: colors.warningSoft,
    color: colors.warning,
    textAlign: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  column: {
    width: '100%',
    maxWidth: 480,
    gap: 16,
  },
  title: {
    ...typography.h1,
    color: colors.text,
  },
});
