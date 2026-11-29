import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { c } from '@/lib/theme';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.bg },
          headerTintColor: c.red,
          headerTitleStyle: { color: c.ink },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
          headerBackTitle: 'Atrás',
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="join" options={{ title: 'Abrir mi calendario' }} />
        <Stack.Screen name="login" options={{ title: 'Crear calendarios' }} />
        <Stack.Screen name="creator/index" options={{ title: 'Mis calendarios' }} />
        <Stack.Screen name="creator/[id]" options={{ title: 'Calendario' }} />
        <Stack.Screen name="creator/gift" options={{ title: 'Regalo', presentation: 'modal' }} />
        <Stack.Screen name="c/[id]/index" options={{ headerShown: false }} />
        <Stack.Screen name="c/[id]/[day]" options={{ title: '', presentation: 'modal' }} />
      </Stack>
    </>
  );
}
