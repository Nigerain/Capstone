import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SplashView } from './src/components/SplashView';
import { priceDropsQuery } from './src/hooks/usePriceDrops';
import { RootNavigator } from './src/navigation/RootNavigator';
import { shouldRetry } from './src/services/api';
import { watchAuthUser } from './src/services/auth';
import { useVoteStore } from './src/store/useVoteStore';
import { useAuthStore } from './src/store/useAuthStore';
import { colors } from './src/theme';
import { fontAssets } from './src/theme/fonts';

// Keep the native splash up until SplashView is on screen to take over.
SplashScreen.preventAutoHideAsync();

// The loading screen never waits longer than this for sign-in or data, so a
// slow network can't keep people stuck on it. Fonts are still waited for.
const MAX_LOADING_MS = 4000;

const queryClient = new QueryClient({
  defaultOptions: {
    // Default is 3 retries even on a 404, which made error screens take ~7s to show up.
    queries: { retry: shouldRetry },
  },
});

const navTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.border,
    primary: colors.link,
  },
};

export default function App() {
  // Keep useAuthStore in sync with Firebase: restores a saved session when the
  // app opens, and clears the user on log out or when the session ends.
  useEffect(() => {
    const unsubscribeStore = useAuthStore.subscribe((state, previous) => {
      if (state.user?.uid !== previous.user?.uid) {
        queryClient.clear();
        useVoteStore.getState().clearVotes();
      }
    });
    const unsubscribeAuth = watchAuthUser((user) => useAuthStore.getState().setUser(user));
    return () => {
      unsubscribeAuth();
      unsubscribeStore();
    };
  }, []);

  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const authReady = useAuthStore((s) => s.authReady);
  const [dropsLoaded, setDropsLoaded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const handleSplashFinish = useCallback(() => setSplashDone(true), []);

  // Load Home's price drops behind the splash, so Home opens filled in.
  // prefetchQuery never throws; on an error Home shows its own message.
  useEffect(() => {
    queryClient.prefetchQuery(priceDropsQuery).finally(() => setDropsLoaded(true));
    const timer = setTimeout(() => setTimedOut(true), MAX_LOADING_MS);
    return () => clearTimeout(timer);
  }, []);

  // If a font fails, still open the app (in the system font) instead of hanging.
  const fontsReady = fontsLoaded || fontError != null;
  const appReady = fontsReady;
  const splashReady = fontsReady && ((authReady && dropsLoaded) || timedOut);

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        {/* Wait for fonts so text doesn't flash in the system font first. */}
        {appReady && (
          <NavigationContainer theme={navTheme}>
            <RootNavigator />
          </NavigationContainer>
        )}
        {!splashDone && (
          <SplashView
            ready={splashReady}
            fontsLoaded={fontsLoaded}
            onFinish={handleSplashFinish}
          />
        )}
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
