import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Backdrop, Snowfall } from '@/components/Scene';
import { lastThemeReady, useLastTheme } from '@/lib/lastTheme';
import { allFonts, seasonOfTheme } from '@/lib/seasons';
import { ThemeContext } from '@/lib/themes';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { c } from '@/lib/theme';
import { useNotificationTaps } from '@/lib/useNotificationTaps';
import { useSkiaReady } from '@/lib/useSkiaReady';

export { ErrorBoundary } from 'expo-router';

// Tema de navegación con fondo transparente: debajo de las pantallas está el fondo global
const NAV_THEME = { ...DarkTheme, colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent' } };

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  useNotificationTaps();
  const [loaded, error] = useFonts(allFonts);
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync().catch(() => {}); }, [loaded, error]);
  const skia = useSkiaReady();
  const [themeReady, setThemeReady] = useState(false);
  useEffect(() => { lastThemeReady.then(() => setThemeReady(true)); }, []);
  const last = useLastTheme();
  if ((!loaded && !error) || !skia || !themeReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: last.night }}>
      <StatusBar style="light" />
      {/* Escena global: un único fondo (cambia de color con transición) que nunca se recrea */}
      <ThemeContext.Provider value={last}>
        <Backdrop />
      </ThemeContext.Provider>
      <ThemeProvider value={NAV_THEME}>
      <Stack
        screenOptions={{
          headerShown: false,
          // Sin animación del sistema: la transición es la ráfaga de nieve (lib/nav.ts)
          animation: 'none',
          headerStyle: { backgroundColor: last.night },
          headerTintColor: c.goldLight,
          headerTitleStyle: { color: c.snow, fontFamily: seasonOfTheme(last.id).fonts.display, fontSize: 22 },
          headerShadowVisible: false,
          headerTitleAlign: 'center',
          // Pantallas transparentes: debajo está el fondo global (ver ScreenLayer)
          contentStyle: { backgroundColor: 'transparent' },
          headerBackTitle: 'Atrás',
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="join" options={{ title: 'Abrir mi calendario' }} />
        <Stack.Screen name="mine" options={{ title: 'Mis calendarios' }} />
        <Stack.Screen name="login" options={{ title: 'Crear calendarios' }} />
        <Stack.Screen name="creator/index" options={{ title: 'Mis calendarios' }} />
        <Stack.Screen name="creator/new" options={{ title: 'Nuevo calendario' }} />
        <Stack.Screen name="creator/[id]" options={{ title: 'Calendario' }} />
        <Stack.Screen name="creator/gift" options={{ title: 'Regalo' }} />
        <Stack.Screen name="c/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="c/[id]/[day]" options={{ headerShown: false, presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
      </Stack>
      </ThemeProvider>
      {/* Partículas globales (nieve en Navidad) por encima de todo: la misma en todas las pantallas (sin parpadeos al navegar) */}
      <ThemeContext.Provider value={last}>
        <Snowfall />
      </ThemeContext.Provider>
    </GestureHandlerRootView>
  );
}
