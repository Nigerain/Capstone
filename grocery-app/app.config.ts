import type { ConfigContext, ExpoConfig } from 'expo/config';

// Adds to app.json. The Google Maps key for Android comes from the
// GOOGLE_MAPS_ANDROID_API_KEY environment variable (set in EAS for builds),
// so it never goes into Git. Expo Go doesn't need it.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    [
      'react-native-maps',
      { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY },
    ],
  ],
});
