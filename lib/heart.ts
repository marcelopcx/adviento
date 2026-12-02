/**
 * Corazón de los regalos y del sello. La misma forma (y la misma correspondencia con la caja) que usa
 * `sdHeart` en lib/shaders.ts: si se cambia una, hay que cambiar la otra.
 */

/** Caja del corazón en su espacio: ancho 1,208 y alto 1,1036, con un margen del 6 %. */
export const HEART_SX = 1.208 * 1.06;
export const HEART_SY = 1.1036 * 1.06;
export const HEART_OY = 0.0331;

/** Distancia con signo al corazón (negativa dentro). `x` crece a la derecha e `y` hacia arriba. */
export function sdHeart(x: number, y: number): number {
  const px = Math.abs(x);
  if (y + px > 1) return Math.hypot(px - 0.25, y - 0.75) - Math.SQRT2 / 4;
  const a = Math.hypot(px, y - 1);
  const m = 0.5 * Math.max(px + y, 0);
  const b = Math.hypot(px - m, y - m);
  return Math.min(a, b) * Math.sign(px - y);
}

/** Punto de una caja `w`×`h` (píxeles) a coordenadas del corazón. */
const toHeart = (px: number, py: number, w: number, h: number) => ({
  x: (px / w - 0.5) * HEART_SX,
  y: (1 - py / h) * HEART_SY - HEART_OY,
});

/** El contorno del corazón dentro de una caja `w`×`h`, como un camino SVG (para sombras y sellos). */
export function heartSvgPath(w: number, h: number, n = 96): string {
  // El corazón es «estrellado» respecto a su centro: se busca el borde sobre cada rayo
  const cx = w / 2, cy = h * 0.46;
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    let lo = 0, hi = Math.max(w, h);
    for (let k = 0; k < 22; k++) {
      const mid = (lo + hi) / 2;
      const p = toHeart(cx + dx * mid, cy + dy * mid, w, h);
      if (sdHeart(p.x, p.y) < 0) lo = mid; else hi = mid;
    }
    pts.push(`${(cx + dx * lo).toFixed(2)} ${(cy + dy * lo).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}
