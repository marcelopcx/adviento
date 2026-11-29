import { Canvas, Fill, Points, Shader, useClock, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { rng } from '@/lib/mosaic';
import { backdropShader } from '@/lib/shaders';

/** Fondo nocturno con luces desenfocadas y escarcha. Se dibuja una vez y solo cambia si cambia el tamaño. */
export function Backdrop() {
  const size = useSharedValue({ width: 1, height: 1 });
  const uniforms = useDerivedValue(() => ({
    size: [Math.max(1, size.value.width), Math.max(1, size.value.height)],
    time: 3,
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill} onSize={size}>
      <Fill><Shader source={backdropShader()} uniforms={uniforms} /></Fill>
    </Canvas>
    </View>
  );
}

type Flake = { x: number; y: number; speed: number; sway: number; phase: number };

function makeFlakes(n: number, seed: number, speed: [number, number]): Flake[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({
    x: r(), y: r(), speed: speed[0] + r() * (speed[1] - speed[0]), sway: 6 + r() * 14, phase: r() * 6.28,
  }));
}

/** Una capa de copos: un solo dibujo de puntos por fotograma (muy barato). */
function FlakeLayer({ flakes, radius, opacity, size, clock }: {
  flakes: Flake[]; radius: number; opacity: number;
  size: { value: { width: number; height: number } }; clock: { value: number };
}) {
  const points = useDerivedValue(() => {
    const t = clock.value / 1000;
    const w = size.value.width, h = size.value.height + 20;
    return flakes.map((f) => {
      const y = ((f.y * h + t * f.speed) % h) - 10;
      const x = ((f.x * w + Math.sin(t * 0.6 + f.phase) * f.sway) % w + w) % w;
      return vec(x, y);
    });
  });
  return <Points points={points} mode="points" color="white" opacity={opacity} strokeWidth={radius * 2} strokeCap="round" />;
}

/** Nieve cayendo por encima de todo, sin bloquear los toques. */
export function Snowfall({ density = 1 }: { density?: number }) {
  const size = useSharedValue({ width: 1, height: 1 });
  const clock = useClock();
  const far = useMemo(() => makeFlakes(Math.round(40 * density), 1, [14, 26]), [density]);
  const near = useMemo(() => makeFlakes(Math.round(22 * density), 2, [30, 55]), [density]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill} onSize={size}>
      <FlakeLayer flakes={far} radius={1.6} opacity={0.55} size={size} clock={clock} />
      <FlakeLayer flakes={near} radius={2.8} opacity={0.85} size={size} clock={clock} />
    </Canvas>
    </View>
  );
}
