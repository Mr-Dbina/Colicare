import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, loginGradients } from '@/theme/tokens';

const [glow, ...wash] = loginGradients.bgGlow;
const [panelStart, panelMid, panelEnd] = loginGradients.panel;

// Cream background, safe area and keyboard handling shared by the signed-out screens.
export function AuthScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[styles.column, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}
          testID="auth-content"
        >
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export const panelStyle = {
  paddingHorizontal: 22,
  paddingBottom: 16,
  borderRadius: 36,
  borderWidth: 1,
  borderColor: panelStart,
  backgroundColor: colors.surface,
  experimental_backgroundImage: `linear-gradient(160deg, ${panelStart} 0%, ${panelMid} 60%, ${panelEnd} 100%)`,
  boxShadow: `0px 0px 0px 1px ${colors.edge}, 0px 18px 44px 0px #5A50501F`,
} as const;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
    experimental_backgroundImage: `radial-gradient(circle at 50% 22%, ${glow} 0%, ${glow}00 46%), linear-gradient(140deg, ${wash[0]} 0%, ${wash[1]} 34%, ${wash[2]} 66%, ${wash[3]} 100%)`,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  column: {
    width: '100%',
    maxWidth: 428,
  },
});
