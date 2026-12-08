import { Image } from 'expo-image';
import { View } from 'react-native';

// Iconos Fluent UI System Icons de Microsoft (licencia MIT, ver assets/icons/LICENSE). PNG blancos que se tiñen aquí.
const ICONS = {
  close: require('@/assets/icons/close.png'),
  music: require('@/assets/icons/music.png'),
  letter: require('@/assets/icons/letter.png'),
  photo: require('@/assets/icons/photo.png'),
  video: require('@/assets/icons/video.png'),
  audio: require('@/assets/icons/audio.png'),
  coupon: require('@/assets/icons/coupon.png'),
  dice: require('@/assets/icons/dice.png'),
  edit: require('@/assets/icons/edit.png'),
  sort: require('@/assets/icons/sort.png'),
  check: require('@/assets/icons/check.png'),
  plus: require('@/assets/icons/plus.png'),
  chevron: require('@/assets/icons/chevron.png'),
  share: require('@/assets/icons/share.png'),
  lock: require('@/assets/icons/lock.png'),
  logout: require('@/assets/icons/logout.png'),
  sparkle: require('@/assets/icons/sparkle.png'),
  gift: require('@/assets/icons/gift.png'),
  eye: require('@/assets/icons/eye.png'),
  eyeOff: require('@/assets/icons/eyeOff.png'),
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color = '#F2C66D' }: { name: IconName; size?: number; color?: string }) {
  return <Image source={ICONS[name]} style={{ width: size, height: size }} tintColor={color} contentFit="contain" accessible={false} />;
}

/** Nota musical; apagada = la misma nota atenuada con una línea diagonal (mismo dibujo en ambos estados). */
export function MusicIcon({ on, size = 20, color = '#F4F7FB' }: { on: boolean; size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ opacity: on ? 1 : 0.55 }}>
        <Icon name="music" size={size} color={color} />
      </View>
      {!on && (
        <View style={{
          position: 'absolute', width: size * 1.25, height: Math.max(2, size * 0.1), borderRadius: size,
          backgroundColor: color, transform: [{ rotate: '-45deg' }],
          borderWidth: 1, borderColor: 'rgba(3,16,10,0.9)',
        }} />
      )}
    </View>
  );
}
