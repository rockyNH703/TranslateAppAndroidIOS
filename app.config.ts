import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Placeholder identity until the owner picks the product name. Bundle/package ids are permanent once published:
 * change APP_ID before the first store upload.
 */
const APP_NAME = 'Translate';
const APP_ID = 'com.example.translate';

const font = (family: string, file: string) => `./node_modules/@expo-google-fonts/${family}/${file}`;
const FRAUNCES_400 = font('fraunces', '400Regular/Fraunces_400Regular.ttf');
const FRAUNCES_500 = font('fraunces', '500Medium/Fraunces_500Medium.ttf');
const FRAUNCES_400_ITALIC = font('fraunces', '400Regular_Italic/Fraunces_400Regular_Italic.ttf');
const ONEST_400 = font('onest', '400Regular/Onest_400Regular.ttf');
const ONEST_500 = font('onest', '500Medium/Onest_500Medium.ttf');
const ONEST_600 = font('onest', '600SemiBold/Onest_600SemiBold.ttf');
const MONO_400 = font('geist-mono', '400Regular/GeistMono_400Regular.ttf');
const MONO_500 = font('geist-mono', '500Medium/GeistMono_500Medium.ttf');

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: 'translate-mobile',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'translate',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: APP_ID,
    buildNumber: '1',
    supportsTablet: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: APP_ID,
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#15171A',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // History and saved phrases stay on this phone (Settings › Privacy): no Google Drive backup or device transfer.
    allowBackup: false,
    // The speech plugin adds RECORD_AUDIO; haptics need VIBRATE. Nothing else is needed.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      // Merged in by androidx.biometric (expo-secure-store); the app never asks for biometric unlock.
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
    ],
  },
  web: {
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-build-properties',
      {
        android: {
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
        },
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FBFBFA',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
        dark: { backgroundColor: '#101113', image: './assets/images/splash-icon.png' },
      },
    ],
    [
      'expo-font',
      {
        android: {
          fonts: [
            {
              fontFamily: 'Fraunces',
              fontDefinitions: [
                { path: FRAUNCES_400, weight: 400 },
                { path: FRAUNCES_500, weight: 500 },
                { path: FRAUNCES_400_ITALIC, weight: 400, style: 'italic' },
              ],
            },
            {
              fontFamily: 'Onest',
              fontDefinitions: [
                { path: ONEST_400, weight: 400 },
                { path: ONEST_500, weight: 500 },
                { path: ONEST_600, weight: 600 },
              ],
            },
            {
              fontFamily: 'Geist Mono',
              fontDefinitions: [
                { path: MONO_400, weight: 400 },
                { path: MONO_500, weight: 500 },
              ],
            },
          ],
        },
        ios: {
          fonts: [FRAUNCES_400, FRAUNCES_500, FRAUNCES_400_ITALIC, ONEST_400, ONEST_500, ONEST_600, MONO_400, MONO_500],
        },
      },
    ],
    'expo-sqlite',
    // No Face ID string: tokens are stored without biometric unlock (SEC-CB2-013).
    ['expo-secure-store', { faceIDPermission: false }],
    'expo-localization',
    [
      'expo-speech-recognition',
      {
        // Say where the audio goes (SEC-CB2-004): the live recognizer streams it to the translation service.
        microphonePermission:
          'Allow $(PRODUCT_NAME) to use the microphone to translate what you say. Your speech is turned into text by the translation service or by Apple speech recognition.',
        speechRecognitionPermission:
          'Allow $(PRODUCT_NAME) to turn your speech into text with Apple speech recognition, on this iPhone when it supports that.',
        androidSpeechServicePackages: ['com.google.android.googlequicksearchbox', 'com.google.android.as'],
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
