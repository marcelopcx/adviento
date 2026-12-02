import { markScroll } from '@/lib/scrollGuard';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle,
} from 'react-native';
import Animated, { FadeIn, useAnimatedStyle } from 'react-native-reanimated';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { setLastTheme, useLastTheme } from '@/lib/lastTheme';
import { ThemeContext, useFont, useTheme, type Theme } from '@/lib/themes';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { EnterContext, GUST_PEAK_MS, snowGust, useEnterTransition, useStorm } from '@/components/Scene';
import { ScreenLayer } from '@/components/ScreenLayer';
import { CardsSkeleton, MosaicSkeleton } from '@/components/Skeleton';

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
  /** Fondo neutro mientras aún no se conoce el tema del calendario */
  neutral: '#0C0E10',
  snow: '#F4F7FB',
  snowMuted: 'rgba(244,247,251,0.72)',
  goldLight: '#F2C66D',
  goldInk: '#3A2608',
  glass: 'rgba(255,255,255,0.08)',
  glassStrong: 'rgba(6,22,15,0.78)',
  glassLine: 'rgba(255,255,255,0.18)',
  danger: '#FF9C8F',
};

/** Títulos con la tipografía de la temporada del tema que se está mostrando. */
function Heading({ base, accent, style, ...props }: TextProps & { base: TextStyle; accent?: boolean }) {
  const f = useFont();
  const { accent: color } = useTheme();
  // Los títulos grandes toman el acento del tema; H2 conserva el color de texto
  const tone = accent ? { color, textShadowColor: color + '8C' } : null;
  return <Text {...props} style={[base, { fontFamily: f.display }, tone, style]} />;
}
export const Title = (p: TextProps) => <Heading base={s.title} accent {...p} />;
export const H1 = (p: TextProps) => <Heading base={s.h1} accent {...p} />;
export const H2 = (p: TextProps) => <Heading base={s.h2} {...p} />;

/** Ancho máximo del contenido para que en tablet y escritorio no se estire. */
export const MAX_W = 640;

export function Button({ title, onPress, variant = 'primary', loading, disabled, style, textColor, icon }: {
  title: string; onPress: () => void; variant?: 'primary' | 'gold' | 'ghost' | 'danger';
  loading?: boolean; disabled?: boolean; style?: ViewStyle; textColor?: string; icon?: IconName;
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
      {loading ? <ActivityIndicator color={fg} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon && <Icon name={icon} size={20} color={fg} />}
          <Text style={[s.btnText, { color: fg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Campo de texto con etiqueta. Si es una contraseña (`secureTextEntry`), lleva el ojito para verla u ocultarla. */
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const password = !!props.secureTextEntry;
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <View>
        {/* Foco propio: borde dorado y fondo un poco más claro. El contorno del navegador (naranja, con esquinas cuadradas) se apaga. */}
        <TextInput placeholderTextColor="rgba(244,247,251,0.4)" {...props} secureTextEntry={password && !shown}
          onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
          style={[s.input, props.multiline && { minHeight: 120, textAlignVertical: 'top' }, password && { paddingRight: 52 },
            focused && { borderColor: c.goldLight, backgroundColor: 'rgba(255,255,255,0.1)' }, { outlineStyle: 'none', outlineWidth: 0 } as object, props.style]} />
        {password && (
          <Pressable onPress={() => setShown(!shown)} hitSlop={8} accessibilityRole="button"
            accessibilityLabel={shown ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}
            style={({ pressed }) => [{ position: 'absolute', right: 6, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
            <Icon name={shown ? 'eyeOff' : 'eye'} size={22} color={shown ? c.goldLight : c.snowMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }}
      style={[s.chip, active && { backgroundColor: c.goldLight, borderColor: c.goldLight }]}>
      {icon && <Icon name={icon} size={18} color={active ? c.goldInk : c.goldLight} />}
      <Text style={[s.chipText, active && { color: c.goldInk }]}>{label}</Text>
    </Pressable>
  );
}

/** Color de los paneles y botones de cristal: el fondo del tema, oscurecido, con transparencia. */
export function panelTint(theme: Theme, alpha: number) {
  const mix = (i: number) => Math.round((parseInt(theme.night.slice(1 + i * 2, 3 + i * 2), 16) + parseInt(theme.deep.slice(1 + i * 2, 3 + i * 2), 16)) / 2);
  return `rgba(${mix(0)},${mix(1)},${mix(2)},${alpha})`;
}

export function Glass({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const theme = useTheme();
  return <View style={[s.glass, { backgroundColor: panelTint(theme, 0.78) }, style]}>{children}</View>;
}

/**
 * Esqueleto que solo aparece si la carga tarda más de `delay` ms (si es rápida, no hay parpadeo).
 * No incluye fondo: va encima del fondo de la pantalla, que nunca se vuelve a crear.
 */
export function DelayedSkeleton({ variant = 'cards', delay = 400 }: { variant?: 'cards' | 'mosaic'; delay?: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  if (!show) return null;
  return (
    <Animated.View entering={FadeIn.duration(350)} style={StyleSheet.absoluteFill} accessibilityLabel="Cargando" accessibilityRole="progressbar">
      {variant === 'mosaic' ? <MosaicSkeleton /> : <CardsSkeleton />}
    </Animated.View>
  );
}

/**
 * Pantalla con la escena nocturna, contenido centrado con ancho máximo y nieve opcional.
 * Mientras `loading`, el fondo ya está y encima va el esqueleto; al cargar entra el contenido.
 */
/** Barra superior transparente sobre la escena: botón de volver de cristal, título dorado y acción opcional. */
export function TopBar({ title, right, back = true }: { title?: string; right?: ReactNode; back?: boolean }) {
  // Si no hay pantalla anterior (p. ej. se abrió el enlace directamente), volver lleva al inicio
  const theme = useTheme();
  const { accent } = theme;
  const font = useFont();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <SafeAreaView edges={['top', 'left', 'right']}>
      <View style={st.bar}>
        <View style={st.barSide}>
          {back && (
            <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Volver"
              style={({ pressed }) => [st.barBtn, { backgroundColor: panelTint(theme, 0.55) }, pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] }]}>
              <View style={{ transform: [{ rotate: '180deg' }] }}>
                <Icon name="chevron" size={18} color={c.goldLight} />
              </View>
            </Pressable>
          )}
        </View>
        <Text style={[st.barTitle, { color: accent, fontFamily: font.display }]} numberOfLines={1} accessibilityRole="header">{title ?? ''}</Text>
        <View style={[st.barSide, { alignItems: 'flex-end' }]}>{right}</View>
      </View>
    </SafeAreaView>
  );
}

export function NightScreen({ children, snow = true, scroll = true, center = false, maxWidth = MAX_W, loading = false, title, right, back = true, bar = true, theme, enterDelay = 30, enterDuration = 380 }: {
  children?: ReactNode; snow?: boolean; scroll?: boolean; center?: boolean; maxWidth?: number;
  loading?: boolean;
  /** @deprecated ya no hay esqueletos: mientras carga hay tormenta de nieve */
  loadingVariant?: 'cards' | 'mosaic';
  /** Barra superior propia (transparente). `bar={false}` para pantallas sin barra. */
  title?: string; right?: ReactNode; back?: boolean; bar?: boolean;
  /** Tema del calendario. Si no se indica (o aún no se conoce), se usa el último tema visto. */
  theme?: Theme;
  /** @deprecated el fondo usa el último tema mientras carga y cambia con transición */
  waitForTheme?: boolean;
  /** Pantallas pesadas (mosaico de Skia): esperar a que el contenido esté dibujado antes del fundido de entrada. */
  enterDelay?: number; enterDuration?: number;
}) {
  const last = useLastTheme();
  const own = theme;
  const th = own ?? last;
  // Menús: si no hay nada que cargar, el contenido está desde el primer fotograma (solo el fundido de la navegación);
  // si carga, entra con un fundido corto
  const { enter } = useEnterTransition(!loading, { delay: enterDelay, duration: enterDuration, instantIfReady: true });

  // Tormenta de nieve (global) solo si la carga tarda (> 0,3 s); al terminar se calma poco a poco
  useStorm(loading);
  // El fondo global toma el color del tema de esta pantalla (con transición)
  useEffect(() => { if (own) setLastTheme(own.id); }, [own?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al volver (flecha o gesto), el contenido se desvanece antes de salir: sin cortes secos
  const navigation = useNavigation();
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(!leaving, ({ data }) => {
    setLeaving(true);
    // Transición de tormenta: ráfaga de nieve y, en su pico, se cambia de pantalla
    snowGust();
    setTimeout(() => navigation.dispatch(data.action), GUST_PEAK_MS);
  });

  // Con barra superior el contenido va justo debajo (centrarlo lo dejaba lejos del título en pantallas altas o anchas);
  // sin barra (el inicio) sí se centra
  const middle = center && !bar;
  const top = center && bar;
  const fadeStyle = useAnimatedStyle(() => ({ opacity: enter.value }));
  const inner = (
    <View style={{ width: '100%', maxWidth, alignSelf: 'center', gap: 16, ...(scroll ? {} : { flex: 1 }) }}>{children}</View>
  );
  return (
    <ThemeContext.Provider value={th}>
    <EnterContext.Provider value={enter}>
      <ScreenLayer>
        {bar ? <TopBar title={title} right={right} back={back} /> : <SafeAreaView edges={['top']} />}
        {!loading && (
          <Animated.View style={[{ flex: 1 }, fadeStyle]}>
            {/* Con el teclado abierto el contenido se encoge y el campo activo queda a la vista
                (Android es edge-to-edge: el sistema ya no redimensiona la ventana por nosotros) */}
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Platform.OS === 'android'}>
            <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
              {scroll ? (
                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" bounces={false} overScrollMode="never"
                  automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive"
                  onScroll={markScroll} scrollEventThrottle={32}
                  contentContainerStyle={{ padding: 18, paddingBottom: 48, flexGrow: 1, justifyContent: middle ? 'center' : 'flex-start', paddingTop: top ? 28 : 18 }}>
                  {inner}
                </ScrollView>
              ) : <View style={{ flex: 1, padding: 18, justifyContent: middle ? 'center' : 'flex-start', paddingTop: top ? 28 : 18 }}>{inner}</View>}
            </SafeAreaView>
            </KeyboardAvoidingView>
          </Animated.View>
        )}
      </ScreenLayer>
    </EnterContext.Provider>
    </ThemeContext.Provider>
  );
}

const st = StyleSheet.create({
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 },
  barSide: { width: 84, justifyContent: 'center' },
  barBtn: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(6,22,15,0.55)', borderWidth: 1, borderColor: 'rgba(242,198,109,0.35)',
  },
  barTitle: {
    flex: 1, textAlign: 'center', fontSize: 24, color: c.goldLight,
    textShadowColor: 'rgba(242,198,109,0.45)', textShadowRadius: 10,
  },
});

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.night },
  pad: { padding: 20, gap: 16 },
  title: { fontSize: 40, color: c.goldLight, textAlign: 'center', textShadowColor: 'rgba(242,198,109,0.55)', textShadowRadius: 14 },
  h1: { fontSize: 32, color: c.goldLight },
  h2: { fontSize: 24, color: c.snow },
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: c.glassLine, backgroundColor: c.glass },
  chipText: { color: c.snow, fontWeight: '600' },
  // Pergamino (contenido de regalos)
  paper: { backgroundColor: c.bg, borderRadius: 20, padding: 20, gap: 12, borderWidth: 1, borderColor: '#EAD9B4' },
  paperBody: { fontSize: 18, color: c.ink, lineHeight: 27 },
  paperMuted: { fontSize: 14, color: c.muted },
  paperLabel: { fontSize: 12, fontWeight: '700', color: '#9A6B12', textTransform: 'uppercase', letterSpacing: 1 },
});
