import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { signInWithGoogleIdToken } from '@/lib/firebase';
import { colors, loginGradients } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { LinkButton } from './AuthControls';
import { getIdToken } from './nativeGoogle';

function GoogleLogo() {
  return (
    <Svg width={22} height={22} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M47 24.5c0-1.6-.2-3.1-.4-4.5H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 7.2-10.4 7.2-17.7z"
      />
      <Path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6z" />
      <Path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z"
      />
    </Svg>
  );
}

// After these errors the message tells the user to sign in with email instead.
const USE_EMAIL = ['GOOGLE_NOT_CONFIGURED', 'GOOGLE_UNAVAILABLE', 'GOOGLE_COLLISION'];

type Props = { disabled?: boolean; onBusyChange?: (busy: boolean) => void; onUseEmail?: () => void };

export function GoogleSignIn({ disabled = false, onBusyChange, onUseEmail }: Props) {
  const [stage, setStage] = useState<'idle' | 'waiting' | 'finishing'>('idle');
  const [message, setMessage] = useState('');
  const attempt = useRef<AbortController | null>(null);
  const busy = stage !== 'idle';

  async function signIn() {
    const controller = new AbortController();
    attempt.current = controller;
    setStage('waiting');
    onBusyChange?.(true);
    setMessage('');
    try {
      const idToken = await getIdToken(controller.signal);
      // Firebase cannot stop a sign-in, so Cancel is off from here.
      setStage('finishing');
      await signInWithGoogleIdToken(idToken);
    } catch (error) {
      const appError = toAppError(error);
      if (appError.code !== 'GOOGLE_CANCELLED') setMessage(appError.message);
      if (USE_EMAIL.includes(appError.code)) onUseEmail?.();
    } finally {
      setStage('idle');
      onBusyChange?.(false);
    }
  }

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: busy || disabled, busy }}
        disabled={busy || disabled}
        onPress={() => void signIn()}
        style={({ pressed }) => [styles.button, pressed && styles.pressed, (busy || disabled) && styles.busy]}
      >
        {busy ? <ActivityIndicator color={colors.text} /> : <GoogleLogo />}
        <Text style={styles.buttonText}>{busy ? copy.auth.signIn.pending : copy.auth.signIn.google}</Text>
      </Pressable>
      {busy && (
        <LinkButton
          label={copy.auth.signIn.cancel}
          disabled={stage === 'finishing'}
          onPress={() => attempt.current?.abort()}
        />
      )}
      {message !== '' && (
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    gap: 8,
  },
  button: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colors.edge,
    backgroundColor: loginGradients.panel[0],
    boxShadow: `0px 5px 0px 0px ${colors.edge}`,
  },
  pressed: {
    transform: [{ scale: 0.96 }],
  },
  busy: {
    opacity: 0.65,
  },
  buttonText: {
    ...typography.bodyStrong,
    flexShrink: 1,
    color: colors.text,
  },
  message: {
    ...typography.body,
    marginTop: 4,
    color: colors.danger,
    textAlign: 'center',
  },
});
