import { Canvas, Fill, Group, Path, Points, Shader, Skia, vec, type SkPath } from '@shopify/react-native-skia';
import { createContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { Easing, makeMutable, runOnJS, useDerivedValue, useFrameCallback, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { rng } from '@/lib/mosaic';
import { seasonOfTheme, type ParticleShape } from '@/lib/seasons';
import { useTheme } from '@/lib/themes';
import { backdropShader } from '@/lib/shaders';

/** Fondo nocturno con luces desenfocadas y escarcha. Se dibuja una vez y solo cambia si cambia el tamaño. */
/**
 * Entrada coordinada: un valor 0→1 que mueve la vista que contiene la pantalla entera.
 * El fundido lo hace el compositor nativo sobre lo ya dibujado: Skia no redibuja en cada fotograma.
 */
export const EnterContext = createContext<SharedValue<number> | null>(null);

/**
 * Devuelve el valor de entrada y arranca la animación cuando `ready` pasa a true,
 * dejando antes un par de fotogramas para que Skia dibuje el contenido (sin tirones).
 */
export function useEnterTransition(ready: boolean, opts: { delay?: number; duration?: number; instantIfReady?: boolean } = {}) {
  const { delay = 260, duration = 900, instantIfReady = false } = opts;
  // Si el contenido ya está listo al montar y se pide, entra sin animación propia (la navegación ya hace el fundido)
  const [instant] = useState(() => instantIfReady && ready);
  const enter = useSharedValue(instant ? 1 : 0);
  const [done, setDone] = useState(instant);
  useEffect(() => {
    if (!ready || instant) return;
    // Espera a que el contenido esté montado y Skia haya dibujado (en el teléfono tarda más que en web)
    const t = setTimeout(() => {
      enter.value = withTiming(1, { duration, easing: Easing.bezier(0.22, 1, 0.36, 1) }, (fin) => {
        if (fin) runOnJS(setDone)(true);
      });
    }, delay);
    return () => clearTimeout(t);
  }, [ready, enter, instant, delay, duration]);
  return { enter, done };
}

export function Backdrop() {
  const size = useSharedValue({ width: 1, height: 1 });
  const theme = useTheme();
  // Transición suave de colores al cambiar de tema (no salta de golpe)
  const from = useRef(theme);
  const to = useRef(theme);
  const mix = useSharedValue(1);
  const [pair, setPair] = useState({ a: theme, b: theme });
  useEffect(() => {
    if (theme.id === to.current.id) return;
    from.current = to.current;
    to.current = theme;
    setPair({ a: from.current, b: theme });
    mix.value = 0;
    mix.value = withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) });
  }, [theme, mix]);
  const { a, b } = pair;
  const sa = seasonOfTheme(a.id).backdrop, sb = seasonOfTheme(b.id).backdrop;
  const fa = seasonOfTheme(a.id).gift.frostColor, fb = seasonOfTheme(b.id).gift.frostColor;
  const uniforms = useDerivedValue(() => {
    const m = mix.value;
    const lerp = (x: number[], y: number[]) => [x[0] + (y[0] - x[0]) * m, x[1] + (y[1] - x[1]) * m, x[2] + (y[2] - x[2]) * m];
    return {
      size: [Math.max(1, size.value.width), Math.max(1, size.value.height)],
      time: 3, top: lerp(a.top, b.top), bottom: lerp(a.bottom, b.bottom), glowTint: lerp(a.glow, b.glow),
      lightA: lerp(sa.lights[0], sb.lights[0]), lightB: lerp(sa.lights[1], sb.lights[1]), lightC: lerp(sa.lights[2], sb.lights[2]),
      frost: sa.frost + (sb.frost - sa.frost) * m, frostColor: lerp(fa, fb),
    };
  }, [a, b]);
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

/*
 * Estado global de la nieve (compartido por todas las pantallas, en el hilo de UI):
 * fase de caída, desplazamiento por viento e intensidad de tormenta suavizada.
 * Al cambiar de pantalla los copos siguen donde iban.
 */
const SNOW_PHASE = makeMutable(0);
const SNOW_WIND = makeMutable(0);
const SNOW_LAST = makeMutable(0);
const SNOW_STORM = makeMutable(0);
// Ráfaga de transición: segundos que quedan en el pico y su intensidad suavizada
const SNOW_GUST_HOLD = makeMutable(0);
const SNOW_GUST = makeMutable(0);
// Duración de la ráfaga respecto a la normal (la fija la temporada de la pantalla actual)
const SNOW_GUST_K = makeMutable(1);
// Cuántas pantallas están cargando ahora mismo (si hay alguna, tormenta)
const SNOW_LOADING = makeMutable(0);

/**
 * Tormenta mientras `active` (p. ej. mientras carga). Por defecto solo si dura más de 300 ms,
 * para no provocar ráfagas en cargas instantáneas. La nieve es global: la usa la nieve de la raíz.
 */
export function useStorm(active: boolean, delay = 300) {
  // Solo la pantalla visible puede pedir tormenta: una pantalla que quedó debajo
  // (p. ej. el calendario al abrir un regalo desde una notificación) no carga hasta enfocarse
  const focused = useIsFocused();
  const on = active && focused;
  useEffect(() => {
    if (!on) return;
    let added = false;
    const t = setTimeout(() => { SNOW_LOADING.value += 1; added = true; }, delay);
    return () => { clearTimeout(t); if (added) SNOW_LOADING.value = Math.max(0, SNOW_LOADING.value - 1); };
  }, [on, delay]);
}

/** Lanza una ráfaga de nieve (ventisca breve) que cubre la pantalla: se usa como transición. */
export function snowGust(hold = 0.32) {
  SNOW_GUST_HOLD.value = hold * SNOW_GUST_K.value;
}
/** Tiempo hasta el pico de la ráfaga (ms): momento para cambiar de pantalla sin que se note. */
export const GUST_PEAK_MS = 190;

/** Una capa de copos: un solo dibujo de puntos por fotograma (muy barato). */
function FlakeLayer({ flakes, radius, opacity, size, windK, color }: {
  flakes: Flake[]; radius: number; opacity: number | SharedValue<number>; color: string;
  size: { value: { width: number; height: number } }; windK: number;
}) {
  const points = useDerivedValue(() => {
    const t = SNOW_PHASE.value;
    const wind = SNOW_WIND.value * windK;
    const w = size.value.width, h = size.value.height + 20;
    return flakes.map((f) => {
      const y = ((f.y * h + t * f.speed) % h) - 10;
      const x = ((f.x * w + Math.sin(t * 0.6 + f.phase) * f.sway + wind) % w + w) % w;
      return vec(x, y);
    });
  });
  return <Points points={points} mode="points" color={color} opacity={opacity} strokeWidth={radius * 2} strokeCap="round" />;
}


/**
 * Dibujos para las partículas que no son un punto, en una caja de 32×32 centrada en (16, 16).
 * M mover · L línea · C curva cúbica · Z cerrar.
 */
type Cmd = ['M' | 'L', number, number] | ['C', number, number, number, number, number, number] | ['Z'];
const SHAPES: Record<Exclude<ParticleShape, 'dot'>, Cmd[]> = {
  heart: [['M', 16, 29], ['C', 3, 19, 2, 8, 9, 5.5], ['C', 13, 4.2, 16, 7, 16, 9.5], ['C', 16, 7, 19, 4.2, 23, 5.5], ['C', 30, 8, 29, 19, 16, 29], ['Z']],
  leaf: [['M', 16, 2], ['C', 29, 10, 28, 23, 16, 30], ['C', 4, 23, 3, 10, 16, 2], ['Z']],
  star: [['M', 16, 2], ['L', 19.8, 11.6], ['L', 30, 12.4], ['L', 22.2, 19], ['L', 24.6, 29], ['L', 16, 23.6], ['L', 7.4, 29], ['L', 9.8, 19], ['L', 2, 12.4], ['L', 12.2, 11.6], ['Z']],
  confetti: [['M', 12, 4], ['L', 20, 4], ['L', 20, 28], ['L', 12, 28], ['Z']],
};

type SpriteFlake = Flake & { spin: number };

/** Los dibujos de un color en una capa: se trazan todos en un solo camino por fotograma. */
function ShapePath({ flakes, shape, size: px, color, canvas, windK }: {
  flakes: SpriteFlake[]; shape: Exclude<ParticleShape, 'dot'>; size: number; color: string;
  canvas: { value: { width: number; height: number } }; windK: number;
}) {
  const cmds = SHAPES[shape];
  // En la web CanvasKit no libera solo los caminos: se guardan los últimos y se liberan los más antiguos
  // (si no, la memoria del motor gráfico se agota y la página aborta). En el teléfono los recoge el recolector.
  const isWeb = Platform.OS === 'web';
  const recent = useRef<SkPath[]>([]);
  useEffect(() => () => { const list = recent.current; while (list.length) list.shift()!.dispose(); }, []);
  const path = useDerivedValue(() => {
    const t = SNOW_PHASE.value;
    const wind = SNOW_WIND.value * windK;
    const w = canvas.value.width, h = canvas.value.height + 20;
    const k = px / 32;
    const out = Skia.PathBuilder.Make();
    for (const f of flakes) {
      const y = ((f.y * h + t * f.speed) % h) - 10;
      const x = ((f.x * w + Math.sin(t * 0.6 + f.phase) * f.sway + wind) % w + w) % w;
      const a = f.phase + t * f.spin, cos = Math.cos(a) * k, sin = Math.sin(a) * k;
      // Gira alrededor del centro del dibujo (16, 16) y lo coloca en (x, y)
      const X = (u: number, v: number) => x + cos * (u - 16) - sin * (v - 16);
      const Y = (u: number, v: number) => y + sin * (u - 16) + cos * (v - 16);
      for (const c of cmds) {
        if (c[0] === 'M') out.moveTo(X(c[1], c[2]), Y(c[1], c[2]));
        else if (c[0] === 'L') out.lineTo(X(c[1], c[2]), Y(c[1], c[2]));
        else if (c[0] === 'C') out.cubicTo(X(c[1], c[2]), Y(c[1], c[2]), X(c[3], c[4]), Y(c[3], c[4]), X(c[5], c[6]), Y(c[5], c[6]));
        else out.close();
      }
    }
    const built = out.build();
    if (isWeb) {
      out.dispose();
      const list = recent.current;
      list.push(built);
      while (list.length > 3) list.shift()!.dispose();
    }
    return built;
  });
  return <Path path={path} color={color} />;
}

/** Una capa de dibujos que giran mientras caen. Cada color es un camino aparte. */
function SpriteLayer({ flakes, shape, size, colors, opacity, canvas, windK }: {
  flakes: SpriteFlake[]; shape: Exclude<ParticleShape, 'dot'>; size: number; colors: string[]; opacity: number | SharedValue<number>;
  canvas: { value: { width: number; height: number } }; windK: number;
}) {
  return (
    <Group opacity={opacity}>
      {colors.map((color, k) => (
        <ShapePath key={color} flakes={flakes.filter((_, i) => i % colors.length === k)} shape={shape} size={size} color={color} canvas={canvas} windK={windK} />
      ))}
    </Group>
  );
}

/**
 * Nieve cayendo por encima de todo, sin bloquear los toques.
 * `storm` (0..1): tormenta de nieve (más rápida, densa y con viento), por ejemplo mientras carga.
 * La intensidad se suaviza: al bajar a 0, la tormenta se calma poco a poco.
 */
export function Snowfall({ density = 1, opacity, storm }: { density?: number; opacity?: SharedValue<number>; storm?: SharedValue<number> }) {
  const { particles } = seasonOfTheme(useTheme().id);
  const size = useSharedValue({ width: 1, height: 1 });
  const appear = useSharedValue(0);
  useEffect(() => { SNOW_GUST_K.value = particles.gust ?? 1; }, [particles.gust]);
  useEffect(() => { appear.value = withTiming(1, { duration: 300 }); }, [appear]);
  const alpha = useDerivedValue(() => appear.value * (opacity ? opacity.value : 1));

  useFrameCallback((info) => {
    const ts = info.timestamp;
    if (ts <= SNOW_LAST.value) return; // otra instancia ya avanzó este fotograma
    const dt = SNOW_LAST.value === 0 ? 1 / 60 : Math.min(0.05, (ts - SNOW_LAST.value) / 1000);
    SNOW_LAST.value = ts;
    // Ráfaga: sube muy rápido, se mantiene un instante y se calma
    if (SNOW_GUST_HOLD.value > 0) SNOW_GUST_HOLD.value = Math.max(0, SNOW_GUST_HOLD.value - dt);
    const gTarget = SNOW_GUST_HOLD.value > 0 ? 1 : 0;
    SNOW_GUST.value += (gTarget - SNOW_GUST.value) * Math.min(1, dt * (gTarget > SNOW_GUST.value ? 9 : 2.4 / SNOW_GUST_K.value));
    const target = Math.max(storm ? storm.value : 0, SNOW_LOADING.value > 0 ? 1 : 0, SNOW_GUST.value);
    SNOW_STORM.value += (target - SNOW_STORM.value) * Math.min(1, dt * (target > SNOW_STORM.value ? 9 : 1.2));
    const k = SNOW_STORM.value;
    SNOW_PHASE.value += dt * (1 + 2.6 * k);
    SNOW_WIND.value += dt * (12 + 230 * k);
  });

  const far = useMemo(() => makeFlakes(Math.round(40 * density), 1, [14, 26]), [density]);
  const near = useMemo(() => makeFlakes(Math.round(22 * density), 2, [30, 55]), [density]);
  const gust = useMemo(() => makeFlakes(Math.round(90 * density), 3, [70, 150]), [density]);
  const gustOpacity = useDerivedValue(() => SNOW_STORM.value * 0.75);
  const toSprites = (fl: Flake[], seed: number): SpriteFlake[] => {
    const r = rng(seed);
    return fl.map((f) => ({ ...f, spin: (r() - 0.5) * 1.6 }));
  };
  const farS = useMemo(() => toSprites(far, 11), [far, particles]); // eslint-disable-line react-hooks/exhaustive-deps
  const nearS = useMemo(() => toSprites(near, 12), [near, particles]); // eslint-disable-line react-hooks/exhaustive-deps
  const gustS = useMemo(() => toSprites(gust, 13), [gust, particles]); // eslint-disable-line react-hooks/exhaustive-deps
  // Neblina: leve durante la tormenta; casi blanca en el pico de una ráfaga (oculta el cambio de pantalla)
  const haze = useDerivedValue(() => SNOW_STORM.value * 0.07 + SNOW_GUST.value * 0.55);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill} onSize={size}>
      <Group opacity={alpha}>
        <Fill color={particles.colors[0]} opacity={haze} />
        {particles.shape === 'dot' ? (
          <>
            <FlakeLayer flakes={far} radius={1.6} opacity={0.55} size={size} windK={0.6} color={particles.colors[0]} />
            <FlakeLayer flakes={near} radius={2.8} opacity={0.85} size={size} windK={1} color={particles.colors[0]} />
            <FlakeLayer flakes={gust} radius={1.9} opacity={gustOpacity} size={size} windK={1.8} color={particles.colors[0]} />
          </>
        ) : (
          <>
            <SpriteLayer flakes={farS} shape={particles.shape} size={9} colors={particles.colors} opacity={0.6} canvas={size} windK={0.6} />
            <SpriteLayer flakes={nearS} shape={particles.shape} size={15} colors={particles.colors} opacity={0.9} canvas={size} windK={1} />
            <SpriteLayer flakes={gustS} shape={particles.shape} size={11} colors={particles.colors} opacity={gustOpacity} canvas={size} windK={1.8} />
          </>
        )}
      </Group>
    </Canvas>
    </View>
  );
}
