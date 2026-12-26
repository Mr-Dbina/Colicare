import { Image } from 'expo-image';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LinkButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import { AuthScreen, panelStyle } from '@/features/auth/AuthScreen';
import { EmailSignIn } from '@/features/auth/EmailSignIn';
import { GoogleSignIn } from '@/features/auth/GoogleSignIn';
import { HealthRecordCard } from '@/features/auth/HealthRecordCard';
import { copy } from '@/lib/copy';
import { colors } from '@/theme/tokens';
import { fontNames, typography } from '@/theme/typography';

// Everything on the login screen except the dog, in dp at normal text size. Measured on a Redmi Note 11.
const CONTENT_HEIGHT = 540;
// The email form adds this much after the sample record card makes room for it.
const EMAIL_FORM_HEIGHT = 82;
const MIN_DOG_WIDTH = 120;
// How much of its width the dog adds to the height of the screen.
const DOG_HEIGHT = 0.883;

export default function Index() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // Set when create account finds the email already registered.
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { user, notice } = useAuth();
  const [busy, setBusy] = useState<'google' | 'email'>();
  const [emailToggle, setEmailToggle] = useState<boolean>();
  // The keyboard must not cover a Google error that opened the form.
  const [openedByError, setOpenedByError] = useState(false);
  const emailOpen = emailToggle ?? Boolean(email);

  // Sizes from the design: dog min(72vw, 34vh, 320px), title clamp(1.9rem, 8vw, 2.3rem).
  // The dog gives up space so the screen fits without scrolling. Large text can still scroll.
  const formHeight = user === null && emailOpen ? EMAIL_FORM_HEIGHT : 0;
  const room = height - insets.top - insets.bottom - CONTENT_HEIGHT - formHeight;
  const dogWidth = Math.max(Math.min(width * 0.72, height * 0.34, 320, room / DOG_HEIGHT), MIN_DOG_WIDTH);
  const titleSize = Math.min(Math.max(width * 0.08, 30.4), 36.8);

  if (user) return <Redirect href="/home" />;

  return (
    <AuthScreen>
      <View style={styles.brand}>
        <Image
          accessible={false}
          source={require('../../assets/icon.png')}
          style={styles.logo}
          testID="logo"
          importantForAccessibility="no"
        />
        <Text style={styles.wordmark}>{copy.appName}</Text>
      </View>
      <View style={[styles.dog, { marginBottom: dogWidth * -0.155 }]}>
        <Image
          accessible={false}
          importantForAccessibility="no"
          source={require('../../assets/login-dog.svg')}
          style={{ width: dogWidth, aspectRatio: 640 / 562 }}
        />
      </View>
      <View style={[panelStyle, { paddingTop: dogWidth * 0.16 + 10 }]}>
        {formHeight === 0 && <HealthRecordCard ready={busy !== undefined} />}
        <Text accessibilityRole="header" style={[styles.title, { fontSize: titleSize, lineHeight: titleSize * 1.15 }]}>
          {copy.auth.signIn.title}
        </Text>
        <Text style={styles.subtitle}>{copy.auth.signIn.subtitle}</Text>
        {user === null && (
          <>
            {notice && (
              <Text accessibilityRole="alert" style={styles.notice}>
                {notice}
              </Text>
            )}
            <GoogleSignIn
              disabled={busy === 'email'}
              onBusyChange={(on) => setBusy(on ? 'google' : undefined)}
              onUseEmail={() => {
                setOpenedByError(true);
                setEmailToggle(true);
              }}
            />
            {/* Cancel takes this place while Google is open, so nothing moves. */}
            {busy !== 'google' && (
              <LinkButton
                label={emailOpen ? copy.auth.signIn.hideEmail : copy.auth.signIn.useEmail}
                disabled={busy !== undefined}
                onPress={() => {
                  setOpenedByError(false);
                  setEmailToggle(!emailOpen);
                }}
              />
            )}
            {emailOpen && (
              <EmailSignIn
                key={email}
                initialEmail={email}
                autoFocus={!openedByError}
                disabled={busy === 'google'}
                onBusyChange={(on) => setBusy(on ? 'email' : undefined)}
              />
            )}
            <View style={styles.footer}>
              <Text style={styles.footerText}>{copy.auth.signIn.newHere}</Text>
              <LinkButton
                label={copy.auth.signIn.createAccount}
                disabled={busy !== undefined}
                onPress={() => {
                  // Lets an email passed back from create account open the form again.
                  setEmailToggle(undefined);
                  router.push('/register');
                }}
              />
            </View>
          </>
        )}
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  logo: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  wordmark: {
    ...typography.h3,
    flexShrink: 1,
    fontFamily: fontNames.black,
    color: colors.text,
  },
  dog: {
    zIndex: 1,
    alignSelf: 'center',
    filter: 'drop-shadow(0px 6px 8px #4A40402E)',
  },
  title: {
    fontFamily: fontNames.black,
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    alignSelf: 'center',
    maxWidth: 280,
    marginTop: 6,
    marginBottom: 16,
    color: colors.textMuted,
    textAlign: 'center',
  },
  notice: {
    ...typography.bodyStrong,
    marginBottom: 12,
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
