import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { c, s } from '@/lib/theme';

export default function NotFound() {
  return (
    <View style={[s.screen, s.pad, { justifyContent: 'center', alignItems: 'center' }]}>
      <Stack.Screen options={{ title: 'No encontrado' }} />
      <Text style={s.h2}>Esta pantalla no existe.</Text>
      <Link href="/" style={{ color: c.red, fontSize: 16 }}>Volver al inicio</Link>
    </View>
  );
}
