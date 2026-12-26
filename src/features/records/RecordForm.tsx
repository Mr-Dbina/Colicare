import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { LinkButton, SubmitButton } from '@/features/auth/AuthControls';
import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type Props = {
  title: string;
  dog: string;
  // Shown instead of a date field, for a record whose date cannot change.
  lockedDate?: string;
  message: string;
  onSave: () => void;
  children: ReactNode;
};

// Back, title, fields, Save and message of the lab and weight forms.
export function RecordForm({ title, dog, lockedDate, message, onSave, children }: Props) {
  const router = useRouter();
  return (
    <Screen>
      <View style={styles.back}>
        <LinkButton label={copy.petForm.back} onPress={() => router.back()} />
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.muted}>{dog}</Text>
      </View>
      {lockedDate && (
        <View>
          <Text style={styles.locked}>{formatDate(lockedDate)}</Text>
          <Text style={styles.muted}>{copy.weight.dateLocked}</Text>
        </View>
      )}
      <View>{children}</View>
      <SubmitButton label={copy.preventive.save} busy={false} onPress={onSave} />
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {message}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: 'flex-start',
  },
  title: {
    ...typography.h1,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  locked: {
    ...typography.h3,
    color: colors.text,
  },
  message: {
    ...typography.body,
    color: colors.danger,
    textAlign: 'center',
  },
});
