import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui/Toast';
import { queryClient } from '@/lib/queryClient';
import { loadCredentials } from '@/services/credentials';
import { useSettings } from '@/store/settings';
import { registerFonts } from '@/theme/registerFonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { logWarn } from '@/utils/log';

registerFonts();
SplashScreen.preventAutoHideAsync().catch((error: unknown) => logWarn('Splash screen already hidden', error));
// The API key (if the owner saved one) comes from the keychain; until then the labelled demo adapter is used.
void loadCredentials();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AppNavigator />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppNavigator() {
  const { colors, scheme } = useTheme();
  const hasOnboarded = useSettings((state) => state.hasOnboarded);

  useEffect(() => {
    // Stores hydrate synchronously and fonts are embedded, so the first frame is final: no flash, no spinner.
    SplashScreen.hideAsync().catch((error: unknown) => logWarn('Could not hide the splash screen', error));
  }, []);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={hasOnboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="translation/[id]" />
          <Stack.Screen name="choose-language" options={{ presentation: 'modal' }} />
          <Stack.Screen name="voice" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="conversation" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="phrasebook/[id]" />
          <Stack.Screen name="phrasebook/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings" />
          <Stack.Screen name="connection" />
          <Stack.Screen name="my-languages" />
        </Stack.Protected>
        <Stack.Protected guard={!hasOnboarded}>
          <Stack.Screen name="onboarding/welcome" />
          <Stack.Screen name="onboarding/languages" />
        </Stack.Protected>
      </Stack>
      <ToastHost />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
