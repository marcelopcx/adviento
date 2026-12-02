import { Canvas, Fill, Points, Shader, vec } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, Easing, useAnimatedReaction, useDerivedValue, useFrameCallback, withDelay, useAnimatedScrollHandler, runOnJS, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { GiftSk } from '@/components/GiftMosaic';
import { snowGust } from '@/components/Scene';
import { burstShader } from '@/lib/shaders';
import { NightScreen, Title, c, s } from '@/lib/theme';
import { useLastSeason } from '@/lib/lastTheme';
import { markWelcomed } from '@/lib/welcome';
import type { Season } from '@/lib/seasons';

const LOOKS = [{ paper: 0, day: 1 }, { paper: 3, day: 12 }, { paper: 1, day: 24 }];

type Step = { paper: number; day: number; title: string; text: string };

/** Una página del recorrido: el regalo se acerca y se endereza al llegar, y se aleja girando al irse. */
function Slide({ step, index, x, w, season, onOpen, k, gone }: { step: Step; index: number; x: SharedValue<number>; w: number; season: Season; onOpen?: (center: { x: number; y: number }) => void; k: SharedValue<number>; gone: SharedValue<number> }) {
  const shake = useSharedValue(0);
  const gift = useAnimatedStyle(() => {
    const p = (x.value - index * w) / w; // -1 llega por la derecha, 0 centrado, 1 se va por la izquierda
    return {
      opacity: interpolate(Math.abs(p), [0, 0.8], [1, 0], Extrapolation.CLAMP) * (1 - gone.value),
      transform: [
        { translateX: -p * w * 0.35 }, // se mueve más lento que el texto: da profundidad
        { scale: interpolate(Math.abs(p), [0, 1], [1, 0.55], Extrapolation.CLAMP) * (1 + 0.14 * gone.value) },
        { rotate: `${p * -28 + shake.value + Math.sin(k.value * Math.PI * 14) * 4 * k.value}deg` },
      ],
    };
  });
  const words = useAnimatedStyle(() => {
    const p = (x.value - index * w) / w;
    return { opacity: interpolate(Math.abs(p), [0, 0.6], [1, 0], Extrapolation.CLAMP) * (1 - k.value), transform: [{ translateY: Math.abs(p) * 24 }] };
  });
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const wiggle = () => {
    if (onOpen) { box.current?.measureInWindow((bx, by, bw, bh) => onOpen({ x: bx + bw / 2, y: by + bh / 2 })); return; }
    shake.value = withSequence(withTiming(-10, { duration: 90 }), withTiming(8, { duration: 110 }), withTiming(-4, { duration: 110 }), withTiming(0, { duration: 140 })); snowGust(); };
  return (
    <View style={{ width: w, alignItems: 'center', gap: 16, paddingHorizontal: 8 }}>
      <Animated.View style={gift}>
        <Pressable ref={box} onPress={wiggle} accessibilityRole="button" accessibilityLabel={onOpen ? 'Abrir el regalo y empezar' : 'Sacudir el regalo'}>
          <Canvas style={{ width: 170, height: 182 }}>
            <GiftSk w={170} h={170} paper={step.paper} day={step.day} season={season} />
          </Canvas>
        </Pressable>
      </Animated.View>
      <Animated.View style={[{ alignItems: 'center', gap: 12 }, words]}>
        <Title>{step.title}</Title>
        <Text style={[s.body, { textAlign: 'center', opacity: 0.88, minHeight: 90 }]}>{step.text}</Text>
      </Animated.View>
    </View>
  );
}

/** Explicación de cómo funciona; solo aparece la primera vez que se abre la app. Se recorre deslizando. */
export default function Welcome() {
  const season = useLastSeason();
  const STEPS: Step[] = LOOKS.map((look, i) => ({ ...look, ...season.texts.welcome[i] }));
  const [w, setW] = useState(0);
  const [page, setPage] = useState(0);
  const [opening, setOpening] = useState(false);
  const x = useSharedValue(0);
  // La página actual sale del propio desplazamiento (en la web los eventos de «fin de arrastre» no siempre llegan)
  useAnimatedReaction(() => (w ? Math.round(x.value / w) : 0), (p, prev) => { if (p !== prev) runOnJS(setPage)(p); }, [w]);
  const last = page === STEPS.length - 1;

  const onScroll = useAnimatedScrollHandler({ onScroll: (e) => { x.value = e.contentOffset.x; } });

  // Apertura, como la de un día del calendario: tiembla y brilla, la luz escapa en rayos y chispas y el regalo se desvanece
  const { width, height } = useWindowDimensions();
  const k = useSharedValue(0);      // anticipación: temblor y brillo crecientes
  const burst = useSharedValue(0);  // la luz sale disparada
  const glow = useSharedValue(0);
  const gone = useSharedValue(0);   // el regalo se disuelve en luz
  const clock = useSharedValue(0);
  const origin = useSharedValue({ x: 0, y: 0 });
  useFrameCallback((f) => { if (opening) clock.value += (f.timeSincePreviousFrame ?? 16) / 1000; });

  function open(center: { x: number; y: number }) {
    if (opening) return;
    origin.value = center;
    setOpening(true);
    markWelcomed();
    k.value = withTiming(1, { duration: 650, easing: Easing.in(Easing.quad) });
    glow.value = withSequence(withTiming(1, { duration: 650, easing: Easing.in(Easing.quad) }), withTiming(1.5, { duration: 200 }), withDelay(500, withTiming(0.2, { duration: 900 })));
    burst.value = withDelay(650, withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }));
    gone.value = withDelay(650, withTiming(1, { duration: 420, easing: Easing.in(Easing.quad) }));
    snowGust();
    setTimeout(() => router.replace('/'), 2000);
  }

  const sparks = useMemo(() => Array.from({ length: 36 }, (_, i) => {
    const h = (n: number) => { const v = Math.sin((i + 1) * n) * 10000; return v - Math.floor(v); };
    return { a: h(1.7) * Math.PI * 2, sp: 0.25 + 0.5 * h(2.3) };
  }), []);
  const sparkPts = useDerivedValue(() => {
    const e = 1 - Math.pow(1 - burst.value, 3);
    const S = Math.min(width, height);
    return sparks.map((p) => vec(origin.value.x + Math.cos(p.a) * p.sp * S * e, origin.value.y + Math.sin(p.a) * p.sp * S * e + 120 * burst.value * burst.value));
  });
  const sparkOpacity = useDerivedValue(() => (burst.value > 0 && burst.value < 1 ? 1 - burst.value : 0.002));
  const sparkHalo = useDerivedValue(() => sparkOpacity.value * 0.25);
  const uniforms = useDerivedValue(() => ({ size: [width, height], center: [origin.value.x, origin.value.y], time: clock.value, glow: glow.value, burst: burst.value }));
  // Pista y puntos se apagan al abrir
  const chrome = useAnimatedStyle(() => ({ opacity: 1 - k.value }));

  return (
    <View style={{ flex: 1 }}>
    <NightScreen center maxWidth={440} bar={false}>
      <View style={{ width: '100%' }} onLayout={(e) => { setW(e.nativeEvent.layout.width); }}>
        {w > 0 && (
          <Animated.ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={onScroll}
>
            {STEPS.map((step, i) => <Slide key={i} step={step} index={i} x={x} w={w} season={season} onOpen={i === STEPS.length - 1 ? open : undefined} k={k} gone={gone} />)}
          </Animated.ScrollView>
        )}
      </View>
      <Animated.View style={[{ gap: 16 }, chrome]}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {STEPS.map((_, n) => <Dot key={n} index={n} x={x} w={w} />)}
        </View>
        <Hint last={last} />
      </Animated.View>
    </NightScreen>
    {opening && (
      <View style={[StyleSheet.absoluteFill, { zIndex: 50, elevation: 50 }]} pointerEvents="none">
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill><Shader source={burstShader()} uniforms={uniforms} /></Fill>
          <Points points={sparkPts} mode="points" color={c.goldLight} opacity={sparkHalo} strokeWidth={14} strokeCap="round" />
          <Points points={sparkPts} mode="points" color={c.goldLight} opacity={sparkOpacity} strokeWidth={7} strokeCap="round" />
          <Points points={sparkPts} mode="points" color="#FFF8E6" opacity={sparkOpacity} strokeWidth={3.5} strokeCap="round" />
        </Canvas>
      </View>
    )}
    </View>
  );
}

/** El punto de la página actual se estira y se ilumina a medida que se desliza. */
function Dot({ index, x, w }: { index: number; x: SharedValue<number>; w: number }) {
  const st = useAnimatedStyle(() => {
    const near = w ? interpolate(Math.abs(x.value / w - index), [0, 1], [1, 0], Extrapolation.CLAMP) : index === 0 ? 1 : 0;
    return { width: 8 + 14 * near, backgroundColor: near > 0.5 ? c.goldLight : c.glassLine };
  });
  return <Animated.View style={[{ height: 8, borderRadius: 4 }, st]} />;
}

/** Pista de qué hacer: una flecha que invita a deslizar y, al final, a tocar el regalo. */
function Hint({ last }: { last: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true); }, [t]);
  const nudge = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * t.value, transform: [{ translateX: last ? 0 : 10 * t.value }, { translateY: last ? -4 * t.value : 0 }] }));
  return (
    <Animated.View style={[{ alignItems: 'center', minHeight: 30 }, nudge]} pointerEvents="none">
      <Text style={{ color: c.goldLight, fontSize: 17, fontWeight: '600' }}>{last ? 'Toca el regalo para abrirlo' : 'Desliza  →'}</Text>
    </Animated.View>
  );
}
