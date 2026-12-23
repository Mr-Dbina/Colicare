export const copy = {
  auth: {
    signIn: {
      invalid: 'Email or password is incorrect.',
      googleCollision: 'An account already uses this email. Sign in with your password instead.',
      googleNotSetUp: "Google sign-in isn't set up yet. Use your email and password.",
      googleTimeout: 'Google sign-in took too long. Try again.',
      googleUnavailable: "Google sign-in isn't available right now. Try again later.",
    },
    register: {
      emailInUse: 'An account already uses this email. Sign in instead.',
    },
  },
  validation: {
    email: 'Enter a valid email.',
    password: 'Password must be 8 to 128 characters.',
    name: 'Enter a name of 1 to 80 characters.',
  },
  errors: {
    offlineSignIn: "You're offline. Connect to sign in.",
    offlineForm: "You're offline. Connect to the internet and try again.",
    tooMany: 'Too many attempts. Wait a few minutes and try again.',
    generic: 'Something went wrong. Please try again.',
    permissionDenied: 'You no longer have access to these records.',
    saveFailed: "Couldn't save. Check your connection and try again.",
  },
} as const;
