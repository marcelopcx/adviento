import type { ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Backdrop, Snowfall } from '@/components/Scene';

export const c = {
  // Papel (pergamino donde se muestra el contenido de los regalos)
  bg: '#FBF4E4',
  card: '#FFFFFF',
  ink: '#2B1D16',
  muted: '#8A7466',
  red: '#B3261E',
  redDark: '#7F1A15',
  green: '#2F5D3A',
  gold: '#C99A3B',
  line: '#EADFD0',
  // Escena nocturna (toda la interfaz)
  night: '#0B2418',
  snow: '#F4F7FB',
  snowMuted: 'rgba(244,247,251,0.72)',
  goldLight: '#F2C66D',
  goldInk: '#3A2608',
  glass: 'rgba(255,255,255,0.08)',
  glassStrong: 'rgba(6,22,15,0.78)',
  glassLine: 'rgba(255,255,255,0.18)',
  danger: '#FF9C8F',
};

export const font = { display: 'MountainsofChristmas_700Bold', displayRegular: 'MountainsofChristmas_400Regular' };

/** Ancho máximo del contenido para que en tablet y escritorio no se estire. */
export const MAX_W = 640;

export function Button({ title, onPress, variant = 'primary', loading, disabled, style, textColor }: {
  title: string; onPress: () => void; variant?: 'primary' | 'gold' | 'ghost' | 'danger';
  loading?: boolean; disabled?: boolean; style?: ViewStyle; textColor?: string;
}) {
  const bg = { primary: c.red, gold: c.goldLight, ghost: 'transparent', danger: 'transparent' }[variant];
  const fg = textColor ?? { primary: '#fff', gold: c.goldInk, ghost: c.snow, danger: c.danger }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg },
        (variant === 'ghost' || variant === 'danger') && { borderWidth: 1, borderColor: variant === 'danger' ? c.danger : c.glassLine },
        variant === 'primary' && s.btnGlow,
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        (disabled || loading) && { opacity: 0.45 },
        style,
      ]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor="rgba(244,247,251,0.4)" {...props}
        style={[s.input, props.multiline && { minHeight: 120, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }}
      style={[s.chip, active && { backgroundColor: c.goldLight, borderColor: c.goldLight }]}>
      <Text style={[s.chipText, active && { color: c.goldInk }]}>{label}</Text>
    </Pressable>
  );
}

export function Glass({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.glass, style]}>{children}</View>;
}

/** Pantalla con la escena nocturna, contenido centrado con ancho máximo y nieve opcional. */
export function NightScreen({ children, snow = true, scroll = true, center = false, maxWidth = MAX_W }: {
  children: ReactNode; snow?: boolean; scroll?: boolean; center?: boolean; maxWidth?: number;
}) {
  const inner = <View style={{ width: '100%', maxWidth, alignSelf: 'center', gap: 16 }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: c.night }}>
      <Backdrop />
      <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
        {scroll ? (
          <ScrollView keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 18, paddingBottom: 48, flexGrow: 1, justifyContent: center ? 'center' : 'flex-start' }}>
            {inner}
          </ScrollView>
        ) : <View style={{ flex: 1, padding: 18, justifyContent: center ? 'center' : 'flex-start' }}>{inner}</View>}
      </SafeAreaView>
      {snow && <Snowfall />}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.night },
  pad: { padding: 20, gap: 16 },
  title: { fontFamily: font.display, fontSize: 40, color: c.goldLight, textAlign: 'center', textShadowColor: 'rgba(242,198,109,0.55)', textShadowRadius: 14 },
  h1: { fontFamily: font.display, fontSize: 32, color: c.goldLight },
  h2: { fontFamily: font.display, fontSize: 24, color: c.snow },
  body: { fontSize: 16, color: c.snow, lineHeight: 23 },
  muted: { fontSize: 14, color: c.snowMuted },
  label: { fontSize: 12, fontWeight: '700', color: c.goldLight, textTransform: 'uppercase', letterSpacing: 1 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: c.glassLine, borderRadius: 14,
    padding: 14, fontSize: 16, color: c.snow,
  },
  btn: { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  btnGlow: { shadowColor: '#FF5A4E', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  btnText: { fontSize: 16, fontWeight: '700' },
  glass: { backgroundColor: c.glassStrong, borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: c.glassLine },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.glassLine, backgroundColor: c.glass },
  chipText: { color: c.snow, fontWeight: '600' },
  // Pergamino (contenido de regalos)
  paper: { backgroundColor: c.bg, borderRadius: 20, padding: 20, gap: 12, borderWidth: 1, borderColor: '#EAD9B4' },
  paperBody: { fontSize: 18, color: c.ink, lineHeight: 27 },
  paperMuted: { fontSize: 14, color: c.muted },
  paperLabel: { fontSize: 12, fontWeight: '700', color: '#9A6B12', textTransform: 'uppercase', letterSpacing: 1 },
});
