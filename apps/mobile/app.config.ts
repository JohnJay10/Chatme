import type { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'ChatMe',
  slug: 'chatme-biroblue',
  scheme: 'chatme',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#0E4DA4',
  },
  android: {
    package: 'com.chatme.biroblue',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#0E4DA4',
    },
    googleServicesFile: './google-services.json',
    permissions: ['INTERNET', 'ACCESS_NETWORK_STATE', 'POST_NOTIFICATIONS'],
  },
  ios: {
    bundleIdentifier: 'com.chatme.biroblue',
    supportsTablet: true,
    googleServicesFile: './GoogleService-Info.plist',
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    'expo-secure-store',
    '@react-native-firebase/app',
    '@react-native-google-signin/google-signin',
  ],
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:4000',
    webClientId:
      process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
      '73387531353-mqf1nlo3bbn0uh9redhdm3ka8mvci8ja.apps.googleusercontent.com',
  },
});
