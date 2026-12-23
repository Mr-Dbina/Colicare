import fs from 'node:fs';
import path from 'node:path';

import type { ExpoConfig, ConfigContext } from 'expo/config';

const googleServicesFile = './google-services.json';
const hasGoogleServices = fs.existsSync(path.resolve(__dirname, googleServicesFile));

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Colicare',
  slug: 'colicare',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme: 'colicare',
  userInterfaceStyle: 'light',
  platforms: ['ios', 'android'],
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.colicare.app',
    googleServicesFile: './GoogleService-Info.plist',
  },
  android: {
    package: 'com.colicare.app',
    googleServicesFile,
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#F6F4F0',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F6F4F0',
        image: './assets/splash-icon.png',
        imageWidth: 200,
      },
    ],
    '@react-native-firebase/app',
    '@react-native-firebase/auth',
    ...(hasGoogleServices ? (['@react-native-google-signin/google-signin'] as const) : []),
  ],
  experiments: {
    typedRoutes: true,
  },
});
