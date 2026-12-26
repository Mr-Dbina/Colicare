import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { AuthField, LinkButton, SubmitButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { redeemInvite } from '@/features/owners/invites';
import { useData } from '@/features/records/DataProvider';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

export default function Join() {
  const router = useRouter();
  const { profile, retryProfile } = useAuth();
  const { offline } = useData();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);

  async function join() {
    // A ref, because a second tap can arrive before the button is disabled.
    if (submitted.current || offline) return;
    if (!profile) {
      setError(copy.auth.profile.failed);
      retryProfile();
      return;
    }
    submitted.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const joined = await redeemInvite(code, profile);
      router.dismissTo({ pathname: '/home', params: { joined } });
    } catch (failure) {
      submitted.current = false;
      setError(toAppError(failure).message);
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.back}>
        <LinkButton label={copy.petForm.back} onPress={() => router.back()} />
      </View>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          {copy.dogs.join}
        </Text>
        <Text style={styles.muted}>{copy.join.body}</Text>
      </View>
      {/* Shown as typed: rewriting the text while typing repeats letters on some Android keyboards. */}
      <AuthField
        labelAbove
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect={false}
        editable={!busy}
        error={error}
        hint={offline ? copy.invites.offlineJoin : undefined}
        label={copy.join.field}
        returnKeyType="join"
        value={code}
        onChangeText={(text) => {
          setCode(text);
          setError(undefined);
        }}
        onSubmitEditing={() => void join()}
      />
      <SubmitButton label={copy.join.submit} busy={busy} disabled={offline} onPress={() => void join()} />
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
});
