import { Image } from 'expo-image';
import { View } from 'react-native';

/** Logo o imagen del calendario, encima del título. Se adapta sin recortar (alto máx. 190). */
export function CalendarLogo({ uri, size = 'large' }: { uri: string; size?: 'large' | 'small' }) {
  const h = size === 'large' ? 190 : 72;
  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      <Image source={{ uri }} style={{ width: h * 1.8, maxWidth: '100%', height: h }} contentFit="contain" transition={0}
        accessibilityIgnoresInvertColors accessible={false} />
    </View>
  );
}
