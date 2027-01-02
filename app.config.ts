import fs from 'node:fs';
import path from 'node:path';

import type { ExpoConfig, ConfigContext } from 'expo/config';

const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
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
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#F8F5F0',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    './plugins/withCmakeObjectPathMax',
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F6F4F0',
        // Android 12+ crops to a 192 dp circle. At 288 dp this art spans 172 dp.
        image: './assets/android-icon-foreground.png',
        imageWidth: 288,
      },
    ],
    [
      'react-native-android-widget',
      {
        fonts: [
          './node_modules/@expo-google-fonts/nunito/500Medium/Nunito_500Medium.ttf',
          './node_modules/@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf',
        ],
        widgets: [
          {
            name: 'PetCare',
            label: 'Pet care',
            description: 'Next due care, vaccine status and weight of your pets.',
            minWidth: '250dp',
            minHeight: '110dp',
            targetCellWidth: 4,
            targetCellHeight: 2,
            resizeMode: 'horizontal|vertical',
            // Hourly. Android wakes the phone for this, so not at its 30-minute minimum.
            updatePeriodMillis: 60 * 60 * 1000,
          },
        ],
      },
    ],
    '@react-native-firebase/app',
    '@react-native-firebase/auth',
    ...(hasGoogleServices ? (['@react-native-google-signin/google-signin'] as const) : []),
  ],
  extra: {
    ...config.extra,
    eas: {
      projectId: 'b77be6f1-a065-4d99-93d5-1e92974cb55b',
    },
  },
  experiments: {
    typedRoutes: true,
  },
});
