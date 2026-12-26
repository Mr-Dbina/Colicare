import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { signInWithEmail } from '@/lib/firebase';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { AuthField, SubmitButton } from './AuthControls';
import { emailError, normalizeEmail, passwordError } from './validation';

type Props = { initialEmail?: string; autoFocus?: boolean; disabled?: boolean; onBusyChange?: (busy: boolean) => void };

export function EmailSignIn({ initialEmail = '', autoFocus = true, disabled = false, onBusyChange }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    if (busy || disabled) return;
    const found = { email: emailError(email), password: passwordError(password) };
    setErrors(found);
    setMessage('');
    if (found.email) return emailRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();

    setBusy(true);
    onBusyChange?.(true);
    try {
      await signInWithEmail(normalizeEmail(email), password);
    } catch (error) {
      const appError = toAppError(error);
      if (appError.code === 'INVALID_CREDENTIALS') setPassword('');
      setMessage(appError.code === 'OFFLINE' ? copy.errors.offlineSignIn : appError.message);
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <View style={styles.form}>
      <AuthField
        ref={emailRef}
        label={copy.auth.fields.email}
        value={email}
        error={errors.email}
        onChangeText={(value) => {
          setEmail(value);
          setErrors((current) => ({ ...current, email: undefined }));
        }}
        onBlur={() => email && setErrors((current) => ({ ...current, email: emailError(email) }))}
        onSubmitEditing={() => passwordRef.current?.focus()}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        autoFocus={autoFocus && !initialEmail}
        editable={!busy}
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
      />
      <AuthField
        ref={passwordRef}
        password
        label={copy.auth.fields.password}
        value={password}
        error={errors.password}
        onChangeText={(value) => {
          setPassword(value);
          setErrors((current) => ({ ...current, password: undefined }));
        }}
        onBlur={() => password && setErrors((current) => ({ ...current, password: passwordError(password) }))}
        onSubmitEditing={() => void submit()}
        autoCapitalize="none"
        autoComplete="current-password"
        autoCorrect={false}
        autoFocus={autoFocus && Boolean(initialEmail)}
        editable={!busy}
        returnKeyType="go"
      />
      <SubmitButton label={copy.auth.signIn.submit} busy={busy} disabled={disabled} onPress={() => void submit()} />
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    marginTop: 8,
  },
  message: {
    ...typography.body,
    minHeight: 22,
    marginTop: 12,
    color: colors.danger,
    textAlign: 'center',
  },
});
