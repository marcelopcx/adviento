import { Canvas, Group, Path, RadialGradient, Skia, vec, BlurMask } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { heartSvgPath } from '@/lib/heart';

/** Mezcla un color #RRGGBB con blanco (t > 0) o negro (t < 0). */
function shade(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)));
  return `rgb(${ch.join(',')})`;
}

/** Sello de cera con forma de corazón y otro corazón en relieve: para cerrar las cartas. */
export function WaxSeal({ color = '#B3123A', size = 76 }: { color?: string; size?: number }) {
  const w = size * 0.9, h = size * 0.84;
  const outer = useMemo(() => Skia.Path.MakeFromSVGString(heartSvgPath(w, h))!, [w, h]);
  const iw = w * 0.5, ih = h * 0.47;
  const inner = useMemo(() => Skia.Path.MakeFromSVGString(heartSvgPath(iw, ih))!, [iw, ih]);
  const ox = (size - w) / 2, oy = (size - h) / 2 - 1;
  return (
    <Canvas style={{ width: size, height: size }} accessible={false}>
      <Group transform={[{ translateX: ox }, { translateY: oy }]}>
        <Group transform={[{ translateY: 3 }]}>
          <Path path={outer} color="rgba(0,0,0,0.35)"><BlurMask blur={3} style="normal" /></Path>
        </Group>
        <Path path={outer}>
          <RadialGradient c={vec(w * 0.36, h * 0.3)} r={w * 0.85} colors={[shade(color, 0.28), color, shade(color, -0.4)]} positions={[0, 0.5, 1]} />
        </Path>
        {/* Relieve: un corazón más claro arriba-izquierda y otro más oscuro abajo-derecha, como una huella en la cera */}
        <Group transform={[{ translateX: (w - iw) / 2 - 0.9 }, { translateY: (h - ih) / 2 - 0.9 }]}>
          <Path path={inner} color={shade(color, 0.35)} />
        </Group>
        <Group transform={[{ translateX: (w - iw) / 2 + 0.9 }, { translateY: (h - ih) / 2 + 0.9 }]}>
          <Path path={inner} color={shade(color, -0.5)} />
        </Group>
        <Group transform={[{ translateX: (w - iw) / 2 }, { translateY: (h - ih) / 2 }]}>
          <Path path={inner}>
            <RadialGradient c={vec(iw * 0.4, ih * 0.3)} r={iw * 0.9} colors={[shade(color, 0.05), shade(color, -0.22)]} />
          </Path>
        </Group>
      </Group>
    </Canvas>
  );
}
