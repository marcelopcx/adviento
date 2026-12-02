import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

/**
 * Las pantallas son transparentes (el fondo y la nieve son globales, en la raíz).
 * Las que quedan debajo en la pila se ocultan para que no se vean a través de la actual.
 */
export function ScreenLayer({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  return (
    <View style={{ flex: 1, opacity: focused ? 1 : 0 }} pointerEvents={focused ? 'auto' : 'none'}>
      {children}
    </View>
  );
}
