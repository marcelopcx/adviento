import { MountainsofChristmas_400Regular, MountainsofChristmas_700Bold, useFonts } from '@expo-google-fonts/mountains-of-christmas';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { c, font } from '@/lib/theme';
import { useNotificationTaps } from '@/lib/useNotificationTaps';
import { useSkiaReady } from '@/lib/useSkiaReady';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useNotificationTaps();
  const [loaded, error] = useFonts({ MountainsofChristmas_400Regular, MountainsofChristmas_700Bold });
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync().catch(() => {}); }, [loaded, error]);
  const skia = useSkiaReady();
  if ((!loaded && !error) || !skia) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.night }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.night },
          headerTintColor: c.goldLight,
          headerTitleStyle: { color: c.snow, fontFamily: font.display, fontSize: 22 },
          headerShadowVisible: false,
          headerTitleAlign: 'center',
          contentStyle: { backgroundColor: c.night },
          headerBackTitle: 'Atrás',
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="join" options={{ title: 'Abrir mi calendario' }} />
        <Stack.Screen name="login" options={{ title: 'Crear calendarios' }} />
        <Stack.Screen name="creator/index" options={{ title: 'Mis calendarios' }} />
        <Stack.Screen name="creator/[id]" options={{ title: 'Calendario' }} />
        <Stack.Screen name="creator/gift" options={{ title: 'Regalo', presentation: 'modal' }} />
        <Stack.Screen name="c/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="c/[id]/[day]" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#03100A' } }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
