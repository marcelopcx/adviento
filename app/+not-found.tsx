import { Link, Stack } from 'expo-router';
import { View } from 'react-native';
import { H2, c, s } from '@/lib/theme';

export default function NotFound() {
  return (
    <View style={[s.screen, s.pad, { justifyContent: 'center', alignItems: 'center' }]}>
      <Stack.Screen options={{ title: 'No encontrado' }} />
      <H2>Esta pantalla no existe.</H2>
      <Link href="/" style={{ color: c.red, fontSize: 16 }}>Volver al inicio</Link>
    </View>
  );
}
