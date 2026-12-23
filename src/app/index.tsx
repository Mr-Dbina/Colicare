import { StyleSheet, Text, View } from 'react-native';

import { config } from '@/lib/config';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

export default function Index() {
  return (
    <View testID="placeholder" style={styles.screen}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          Colicare
        </Text>
        <Text style={styles.tagline}>When&apos;s my next shot?</Text>
        <Text style={styles.status}>Foundation ready</Text>
        <Text testID="config-status" style={styles.config}>
          Firebase project: {config.firebaseProjectId}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    padding: 24,
  },
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    ...typography.h1,
    color: colors.text,
  },
  tagline: {
    ...typography.body,
    color: colors.textMuted,
  },
  status: {
    ...typography.label,
    color: colors.success,
  },
  config: {
    ...typography.small,
    color: colors.textMuted,
  },
});
