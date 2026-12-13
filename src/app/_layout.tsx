import '@/i18n';

import { AfacadFlux_600SemiBold, useFonts as useAfacad } from '@expo-google-fonts/afacad-flux';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
} from '@expo-google-fonts/instrument-sans';
import { Stack, useNavigationContainerRef } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CallLayer } from '@/components/calls/CallLayer';
import { AuthProvider } from '@/lib/auth';
import { initSentry, navigationIntegration, Sentry } from '@/lib/sentry';
import { NotificationsProvider } from '@/lib/notifications';
import { ThemeProvider } from '@/theme/ThemeContext';

initSentry();
SplashScreen.preventAutoHideAsync();

function RootLayout() {
  const navRef = useNavigationContainerRef();
  useEffect(() => {
    if (navRef) navigationIntegration.registerNavigationContainer(navRef);
  }, [navRef]);

  const [fontsLoaded, fontError] = useAfacad({
    AfacadFlux_600SemiBold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <NotificationsProvider>
            <CallLayer>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="call/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
              </Stack>
            </CallLayer>
          </NotificationsProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default Sentry.wrap(RootLayout);
