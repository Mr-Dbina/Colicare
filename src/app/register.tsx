import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import { AuthField, LinkButton, SubmitButton } from '@/features/auth/AuthControls';
import { AuthScreen, panelStyle } from '@/features/auth/AuthScreen';
import { confirmError, emailError, nameError, normalizeEmail, passwordError } from '@/features/auth/validation';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { registerWithEmail } from '@/lib/firebase';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

type Field = 'name' | 'email' | 'password' | 'confirm';

export default function Register() {
  const router = useRouter();
  const [values, setValues] = useState<Record<Field, string>>({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState('');
  const [emailInUse, setEmailInUse] = useState(false);
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const check: Record<Field, () => string | undefined> = {
    name: () => nameError(values.name),
    email: () => emailError(values.email),
    password: () => passwordError(values.password),
    confirm: () => confirmError(values.password, values.confirm),
  };

  function bind(field: Field) {
    return {
      value: values[field],
      error: errors[field],
      editable: !busy,
      onChangeText: (value: string) => {
        setValues((current) => ({ ...current, [field]: value }));
        setErrors((current) => ({ ...current, [field]: undefined }));
      },
      onBlur: () => {
        if (values[field]) setErrors((current) => ({ ...current, [field]: check[field]() }));
      },
    };
  }

  async function submit() {
    if (busy) return;
    const found = { name: check.name(), email: check.email(), password: check.password(), confirm: check.confirm() };
    setErrors(found);
    setMessage('');
    setEmailInUse(false);
    if (found.name) return nameRef.current?.focus();
    if (found.email) return emailRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();
    if (found.confirm) return confirmRef.current?.focus();

    setBusy(true);
    try {
      await registerWithEmail(values.name.trim(), normalizeEmail(values.email), values.password);
      router.dismissTo('/');
    } catch (error) {
      const appError = toAppError(error);
      setEmailInUse(appError.code === 'EMAIL_IN_USE');
      setMessage(appError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen>
      <View style={styles.back}>
        <LinkButton label={copy.auth.register.back} disabled={busy} onPress={() => router.dismissTo('/')} />
      </View>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.title}>
          {copy.auth.register.title}
        </Text>
        <Text style={styles.subtitle}>{copy.auth.register.subtitle}</Text>
        <AuthField
          {...bind('name')}
          ref={nameRef}
          label={copy.auth.fields.name}
          onSubmitEditing={() => emailRef.current?.focus()}
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          submitBehavior="submit"
        />
        <AuthField
          {...bind('email')}
          ref={emailRef}
          label={copy.auth.fields.email}
          onSubmitEditing={() => passwordRef.current?.focus()}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          returnKeyType="next"
          submitBehavior="submit"
        />
        <AuthField
          {...bind('password')}
          ref={passwordRef}
          password
          label={copy.auth.fields.password}
          hint={copy.auth.fields.passwordHint}
          onSubmitEditing={() => confirmRef.current?.focus()}
          autoCapitalize="none"
          autoComplete="new-password"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
        />
        <AuthField
          {...bind('confirm')}
          ref={confirmRef}
          password
          label={copy.auth.fields.confirm}
          onSubmitEditing={() => void submit()}
          autoCapitalize="none"
          autoComplete="new-password"
          autoCorrect={false}
          returnKeyType="go"
        />
        <SubmitButton label={copy.auth.register.submit} busy={busy} onPress={() => void submit()} />
        <Text accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
        {emailInUse && (
          <LinkButton
            label={copy.auth.register.logInWithEmail}
            onPress={() => router.dismissTo({ pathname: '/', params: { email: normalizeEmail(values.email) } })}
          />
        )}
        <View style={styles.footer}>
          <Text style={styles.footerText}>{copy.auth.register.haveAccount}</Text>
          <LinkButton label={copy.auth.signIn.submit} disabled={busy} onPress={() => router.dismissTo('/')} />
        </View>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  panel: {
    ...panelStyle,
    paddingTop: 22,
  },
  title: {
    ...typography.h1,
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    marginTop: 6,
    marginBottom: 16,
    color: colors.textMuted,
    textAlign: 'center',
  },
  message: {
    ...typography.body,
    minHeight: 22,
    marginTop: 12,
    color: colors.danger,
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    ...typography.body,
    color: colors.textMuted,
  },
});
