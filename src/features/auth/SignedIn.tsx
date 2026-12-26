import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { LinkButton, SubmitButton } from './AuthControls';
import { useAuth } from './AuthProvider';

export function SignedIn() {
  const { user, profileFailed, retryProfile, signingOut, signOut } = useAuth();
  const [failed, setFailed] = useState(false);

  async function handleSignOut() {
    setFailed(false);
    try {
      await signOut();
    } catch {
      setFailed(true);
    }
  }

  if (!user) return null;

  return (
    <View style={styles.container}>
      <View testID="signed-in">
        <Text style={styles.label}>{copy.auth.signIn.signedInAs}</Text>
        <Text style={styles.email}>{user.email ?? user.uid}</Text>
      </View>
      {profileFailed && (
        <View>
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {copy.auth.profile.failed}
          </Text>
          <LinkButton label={copy.auth.profile.retry} disabled={signingOut} onPress={retryProfile} />
        </View>
      )}
      <SubmitButton label={copy.auth.signOut.confirm} busy={signingOut} onPress={() => void handleSignOut()} />
      {failed && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {copy.errors.generic}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  label: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  email: {
    ...typography.bodyStrong,
    color: colors.text,
    textAlign: 'center',
  },
  error: {
    ...typography.body,
    color: colors.danger,
    textAlign: 'center',
  },
});
