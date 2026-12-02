import { Image } from 'expo-image';
import { View } from 'react-native';
import { useLastSeason } from '@/lib/lastTheme';

/** El logo de la temporada del último calendario abierto (el mismo del inicio), centrado y a tamaño de cabecera. */
export function SeasonLogo({ size = 84 }: { size?: number }) {
  const season = useLastSeason();
  return (
    <View style={{ alignItems: 'center', marginTop: 2 }}>
      <Image source={season.icon} style={{ width: size, height: size }} contentFit="contain" accessible={false} />
    </View>
  );
}
