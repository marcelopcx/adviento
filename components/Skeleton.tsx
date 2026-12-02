import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

// Un solo reloj para todos los bloques: el brillo recorre la pantalla como una ola
const Clock = createContext<SharedValue<number> | null>(null);

function ShimmerProvider({ children }: { children: ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.linear }), -1, false);
  }, [t]);
  return <Clock.Provider value={t}>{children}</Clock.Provider>;
}

/** Bloque que brilla suavemente. `order` desfasa la ola para que no parpadee todo a la vez. */
export function Bone({ style, order = 0, round = 12 }: { style?: ViewStyle; order?: number; round?: number }) {
  const t = useContext(Clock);
  const anim = useAnimatedStyle(() => {
    const p = t ? t.value : 0;
    return { opacity: 0.45 + 0.4 * (0.5 + 0.5 * Math.sin((p - order * 0.06) * Math.PI * 2)) };
  });
  return <Animated.View style={[st.bone, { borderRadius: round }, style, anim]} />;
}

/**
 * Silueta del regalo mientras se prepara la apertura. Usa la misma geometría que el shader
 * (modo 2 de giftShader): mismas lazadas, nudo, tapa, cinta y caja, en el mismo sitio.
 */
export function GiftSkeleton({ cx, bodyTop, width, bodyH, lidTop, lidW, lidH }: {
  cx: number; bodyTop: number; width: number; bodyH: number; lidTop: number; lidW: number; lidH: number;
}) {
  const bowH = lidH * 0.42;
  const bw = Math.min(lidW * 0.19, bowH * 0.95);
  const knotY = lidTop + bowH + 1;
  const rx = bw * 0.62, ry = bw * 0.36;
  const loop = (side: -1 | 1) => ({
    position: 'absolute' as const,
    width: rx * 2, height: ry * 2,
    left: cx + side * bw * 0.62 - rx, top: knotY - bw * 0.34 - ry,
    transform: [{ rotate: `${side * -28.6}deg` }],
  });
  const ribbonW = width * 0.1;
  const lidBandTop = lidTop + bowH;
  const lidBandH = lidH - bowH;
  return (
    <ShimmerProvider>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {/* Caja y tapa */}
        <Bone order={3} round={3} style={{ position: 'absolute', left: cx - width / 2, top: bodyTop, width, height: bodyH }} />
        <Bone order={2} round={3} style={{ position: 'absolute', left: cx - lidW / 2, top: lidBandTop, width: lidW, height: lidBandH }} />
        {/* Cinta vertical (un poco más luminosa, como la cinta satinada) */}
        <Bone order={2} round={2} style={{ position: 'absolute', left: cx - ribbonW / 2, top: lidBandTop, width: ribbonW, height: bodyTop - lidBandTop + bodyH, opacity: 0.6 }} />
        {/* Moño: dos lazadas inclinadas hacia arriba y el nudo */}
        <Bone order={0} round={ry} style={loop(-1)} />
        <Bone order={0} round={ry} style={loop(1)} />
        <Bone order={1} round={bw} style={{ position: 'absolute', left: cx - bw * 0.26, top: knotY - bw * 0.26, width: bw * 0.52, height: bw * 0.52 }} />
        {/* Título y texto */}
        <Bone order={4} round={8} style={{ position: 'absolute', left: cx - width * 0.25, top: bodyTop + bodyH + 40, width: width * 0.5, height: 30 }} />
        <Bone order={5} round={8} style={{ position: 'absolute', left: cx - width * 0.4, top: bodyTop + bodyH + 82, width: width * 0.8, height: 16 }} />
      </View>
    </ShimmerProvider>
  );
}

// Patrón fijo de casillas (columna, fila, ancho, alto) para el esqueleto del mosaico
const TILES: [number, number, number, number][] = [
  [0, 0, 2, 1], [2, 0, 1, 1], [3, 0, 1, 2], [0, 1, 1, 1], [1, 1, 2, 2], [0, 2, 1, 2],
  [3, 2, 1, 1], [1, 3, 1, 1], [2, 3, 2, 1], [0, 4, 2, 2], [2, 4, 1, 1], [3, 4, 1, 1], [2, 5, 2, 1],
];

/** Pantalla de carga con la forma del calendario: título, cuenta regresiva y mosaico. */
export function MosaicSkeleton({ maxWidth = 640 }: { maxWidth?: number }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width - 32, maxWidth);
  const gap = 10;
  const cell = (w - gap * 3) / 4;
  return (
    <View style={{ flex: 1 }}>
      <ShimmerProvider>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ width: w, alignSelf: 'center', paddingTop: 16, gap: 18, alignItems: 'center' }}>
            <Bone order={0} style={{ width: w * 0.6, height: 40 }} />
            <Bone order={1} style={{ width: w * 0.3, height: 18 }} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[0, 1, 2, 3].map((i) => <Bone key={i} order={2 + i} round={14} style={{ width: 62, height: 60 }} />)}
            </View>
            <View style={{ width: w, height: cell * 6 + gap * 5 }}>
              {TILES.map(([x, y, tw, th], i) => (
                <Bone key={i} order={4 + x + y} round={8} style={{
                  position: 'absolute', left: x * (cell + gap), top: y * (cell + gap),
                  width: tw * cell + (tw - 1) * gap, height: th * cell + (th - 1) * gap,
                }} />
              ))}
            </View>
          </View>
        </SafeAreaView>
      </ShimmerProvider>
    </View>
  );
}

/** Pantalla de carga genérica con tarjetas (listas y formularios). */
export function CardsSkeleton({ maxWidth = 640 }: { maxWidth?: number }) {
  return (
    <View style={{ flex: 1 }}>
      <ShimmerProvider>
        <View style={{ padding: 18, gap: 16, width: '100%', maxWidth, alignSelf: 'center' }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[st.card, { flexDirection: 'row', gap: 16, alignItems: 'center' }]}>
              <Bone order={i * 2} round={8} style={{ width: 64, height: 64 }} />
              <View style={{ flex: 1, gap: 8 }}>
                <Bone order={i * 2 + 1} style={{ width: '70%', height: 20 }} />
                <Bone order={i * 2 + 2} style={{ width: '45%', height: 14 }} />
              </View>
            </View>
          ))}
          <Bone order={7} round={14} style={{ height: 52 }} />
        </View>
      </ShimmerProvider>
    </View>
  );
}

const st = StyleSheet.create({
  // Neutro: se ve igual de bien sobre el negro de carga que sobre cualquier tema
  bone: { backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
  card: { backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
});
