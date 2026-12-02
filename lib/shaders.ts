import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

// Funciones de ruido compartidas por todos los shaders (SkSL)
const NOISE = `
float hash(float2 p) {
  p = fract(p * float2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float a = hash(i);
  float b = hash(i + float2(1.0, 0.0));
  float c = hash(i + float2(0.0, 1.0));
  float d = hash(i + float2(1.0, 1.0));
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(float2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}
`;

/** Compila el shader la primera vez que se usa (en web, CanvasKit carga después que los módulos). */
function make(src: string) {
  let effect: SkRuntimeEffect | null = null;
  return () => {
    if (!effect) {
      effect = Skia.RuntimeEffect.Make(src);
      if (!effect) throw new Error('No se pudo compilar un shader');
    }
    return effect;
  };
}

/**
 * Un regalo envuelto: papel con patrón y grano, luz, cinta satinada, moño, nieve y escarcha.
 * mode: 0 cerrado desde arriba · 1 frente de la caja · 2 tapa de frente con moño · 3 abierto desde arriba
 */
export const giftShader = make(`
uniform float2 size;
uniform float3 base;
uniform float3 accent;
uniform float3 ribbon;
uniform float pattern;
uniform float seed;
uniform float time;
uniform float frost;
uniform float opened;
uniform float snow;
uniform float mode;
uniform float3 capColor;
uniform float3 iceColor;
uniform float heart;
${NOISE}

float ellipseDist(float2 p, float2 c, float2 r, float ang) {
  float2 d = p - c;
  float cs = cos(ang); float sn = sin(ang);
  d = float2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y);
  return (length(d / r) - 1.0) * min(r.x, r.y);
}
float segDist(float2 p, float2 a, float2 b) {
  float2 pa = p - a; float2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
float3 satin(float3 c, float t, float along) {
  float sheen = 0.78 + 0.32 * (1.0 - t * t) + 0.28 * pow(max(0.0, 1.0 - abs(t + 0.35) * 2.2), 3.0);
  float stri = 0.96 + 0.04 * sin(t * 40.0) + 0.03 * noise(float2(t * 8.0, along * 0.05));
  float edge = smoothstep(0.82, 1.0, abs(t));
  return c * sheen * stri * (1.0 - 0.35 * edge);
}

// Distancia a un corazón de ancho aprox. 1 (y hacia arriba, de 0 a 1)
float sdHeart(float2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.0) return length(p - float2(0.25, 0.75)) - sqrt(2.0) / 4.0;
  float2 a = p - float2(0.0, 1.0);
  float2 b = p - 0.5 * max(p.x + p.y, 0.0);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
}

float3 paperAt(float2 p) {
  float2 uv = p / size;
  float2 q = p + seed * 53.0;
  float3 col = base;
  if (pattern < 0.5) {
    float s = sin((q.x + q.y) * 0.16);
    col = mix(base, accent, smoothstep(0.25, 0.4, s));
  } else if (pattern < 1.5) {
    float2 g = q / 17.0;
    g.x += 0.5 * step(1.0, mod(floor(g.y), 2.0));
    float d = length(fract(g) - 0.5);
    col = mix(base, accent, 1.0 - smoothstep(0.16, 0.2, d));
  } else if (pattern < 2.5) {
    float bx = smoothstep(0.55, 0.6, fract(q.x / 30.0)) * (1.0 - smoothstep(0.9, 0.95, fract(q.x / 30.0)));
    float by = smoothstep(0.55, 0.6, fract(q.y / 30.0)) * (1.0 - smoothstep(0.9, 0.95, fract(q.y / 30.0)));
    col = mix(col, accent, 0.55 * bx);
    col = mix(col, accent, 0.55 * by);
    float lx = 1.0 - smoothstep(0.0, 1.2, abs(fract(q.x / 30.0) - 0.3) * 30.0);
    float ly = 1.0 - smoothstep(0.0, 1.2, abs(fract(q.y / 30.0) - 0.3) * 30.0);
    col = mix(col, float3(0.95, 0.88, 0.62), 0.45 * max(lx, ly));
    col *= 0.94 + 0.06 * sin((q.x - q.y) * 1.6);
  } else if (pattern < 3.5) {
    float crinkle = fbm(q * 0.035);
    float sheen = pow(abs(sin((uv.x * 1.2 + uv.y) * 5.0 + crinkle * 5.0 + time * 0.35)), 4.0);
    col = mix(base * (0.8 + 0.3 * crinkle), accent, sheen * 0.85);
  } else if (pattern < 4.5) {
    float2 g = q / 26.0;
    float2 cell = floor(g);
    float2 f = fract(g) - 0.5 + (float2(hash(cell), hash(cell + 3.1)) - 0.5) * 0.35;
    float r = length(f);
    float a = atan(f.y, f.x);
    float arms = 1.0 - smoothstep(0.0, 0.03, abs(sin(a * 3.0)) * r);
    float flake = max(arms * (1.0 - smoothstep(0.2, 0.24, r)), 1.0 - smoothstep(0.035, 0.05, r));
    float dots = 1.0 - smoothstep(0.0, 0.06, length(fract(g * 2.0 + 0.25) - 0.5));
    col = mix(base, accent, max(flake, dots * 0.5 * step(0.6, hash(floor(g * 2.0)))));
  } else if (pattern < 5.5) {
    float fib = fbm(q * float2(0.05, 0.6));
    col = base * (0.86 + 0.24 * fib);
    col = mix(col, accent, step(0.985, hash(floor(q / 1.5))) * 0.8);
  } else if (pattern < 6.5) {
    // Corazones en hileras alternas
    float2 g = q / 24.0;
    g.x += 0.5 * step(1.0, mod(floor(g.y), 2.0));
    float2 f = fract(g) - 0.5;
    float d = sdHeart(float2(f.x * 1.9, -f.y * 1.9 + 0.55));
    col = mix(base, accent, 1.0 - smoothstep(-0.02, 0.04, d));
  } else {
    // Rombos con un fino filete
    float2 f = fract(q / 30.0) - 0.5;
    float dm = abs(f.x) + abs(f.y);
    col = mix(base, accent, 0.55 * (1.0 - smoothstep(0.26, 0.29, dm)));
    col = mix(col, accent, 0.85 * (1.0 - smoothstep(0.0, 0.025, abs(dm - 0.43))));
  }
  col *= 0.95 + 0.07 * noise(p * 0.9);
  col *= 0.9 + 0.17 * fbm(p * 0.012 + seed);
  return col;
}

float snowCap(float2 p, float minS, float top) {
  float2 q = p + seed * 53.0;
  float hs = (4.0 + 7.0 * noise(float2(q.x * 0.045, seed)) + 3.0 * noise(float2(q.x * 0.21, 1.0))) * snow * clamp(minS / 70.0, 0.6, 1.4);
  return 1.0 - smoothstep(top + hs - 1.5, top + hs + 0.5, p.y);
}
float3 snowCol(float2 p) {
  return capColor * (0.88 + 0.12 * noise(p * 0.35));
}

// Moño visto de frente (para la tapa): devuelve color y cobertura en .a
half4 frontBow(float2 p, float2 c, float bw) {
  float2 rad = float2(bw * 0.62, bw * 0.36);
  float dl = ellipseDist(p, c + float2(-bw * 0.62, -bw * 0.34), rad, 0.5);
  float dr = ellipseDist(p, c + float2(bw * 0.62, -bw * 0.34), rad, -0.5);
  float d = min(dl, dr);
  float dk = length(p - c) - bw * 0.26;
  float cov = max(1.0 - smoothstep(-1.0, 1.0, d), 1.0 - smoothstep(-1.0, 1.0, dk));
  float inner = smoothstep(-bw * 0.22, -bw * 0.04, d);
  float lit = 0.75 + 0.45 * smoothstep(bw * 0.2, -bw * 0.7, p.y - c.y);
  float3 col = ribbon * lit * mix(0.55, 1.1, inner);
  if (dk < 1.0) {
    float2 n = (p - c) / (bw * 0.26);
    col = ribbon * (0.7 + 0.5 * (1.0 - length(n - float2(-0.3, -0.45))));
  }
  return half4(half3(col * cov), cov);
}

half4 main(float2 p) {
  float2 uv = p / size;
  float minS = min(size.x, size.y);
  float2 c = size * 0.5;
  float rw = clamp(minS * 0.14, 7.0, 22.0);
  float e = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
  // Regalo en forma de corazón: el borde es el del corazón (misma forma que lib/heart.ts)
  float mask = 1.0;
  if (heart > 0.5) {
    float2 hp = float2((p.x / size.x - 0.5) * 1.2804, (1.0 - p.y / size.y) * 1.1698 - 0.0331);
    float d = sdHeart(hp);
    float pxk = min(size.x / 1.2804, size.y / 1.1698);
    e = max(0.0, -d * pxk);
    mask = 1.0 - smoothstep(-0.7, 0.7, d * pxk);
    if (mask <= 0.0) return half4(0.0);
  }

  // ===== Modo 2: tapa vista de frente, con el moño encima (con transparencia) =====
  if (mode > 1.5 && mode < 2.5) {
    float bowH = size.y * 0.42;
    float bw = min(size.x * 0.19, bowH * 0.95);
    if (p.y < bowH) {
      return frontBow(p, float2(c.x, bowH + 1.0), bw);
    }
    float2 lp = float2(p.x, p.y - bowH);
    float lidH = size.y - bowH;
    float3 col = paperAt(p);
    float rwf = size.x * 0.1;
    if (abs(p.x - c.x) < rwf * 0.5) col = satin(ribbon, (p.x - c.x) / (rwf * 0.5), p.y);
    col *= 0.8 + 0.35 * (1.0 - lp.y / lidH);
    col *= 1.0 - 0.4 * smoothstep(lidH - 5.0, lidH, lp.y);
    col *= 0.75 + 0.25 * smoothstep(0.0, 6.0, min(p.x, size.x - p.x));
    float sm = snowCap(float2(p.x, lp.y), size.x, 0.0) * step(abs(p.x - c.x), size.x);
    col = mix(col, snowCol(p), sm * 0.95);
    half4 bow = frontBow(p, float2(c.x, bowH + 1.0), bw);
    col = mix(col, float3(bow.rgb) / max(float(bow.a), 0.001), float(bow.a));
    return half4(half3(col), 1.0);
  }

  float3 col = paperAt(p);

  if (mode < 0.5) {
    // ===== Modo 0: cerrado, visto desde arriba =====
    float dx = abs(p.x - c.x);
    float dy = abs(p.y - c.y);
    float rs = min(dx, dy) - rw * 0.5;
    col *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 5.0, rs)) * step(0.0, rs);
    if (dy < rw * 0.5) col = satin(ribbon * 0.92, (p.y - c.y) / (rw * 0.5), p.x);
    if (dx < rw * 0.5) col = satin(ribbon, (p.x - c.x) / (rw * 0.5), p.y);
    float bw = clamp(minS * 0.2, 12.0, 44.0);
    float2 L = c + float2(-bw * 0.55, -bw * 0.12);
    float2 R = c + float2(bw * 0.55, -bw * 0.12);
    float2 rad = float2(bw * 0.58, bw * 0.34);
    float dLoop = min(ellipseDist(p, L, rad, -0.35), ellipseDist(p, R, rad, 0.35));
    float dTail = min(segDist(p, c, c + float2(-bw * 0.55, bw * 0.95)), segDist(p, c, c + float2(bw * 0.6, bw * 0.9)));
    float shadowD = min(min(ellipseDist(p - float2(3.0, 4.0), L, rad, -0.35), ellipseDist(p - float2(3.0, 4.0), R, rad, 0.35)), dTail - rw * 0.38 - 4.0);
    col *= 1.0 - 0.35 * (1.0 - smoothstep(-2.0, 6.0, shadowD));
    if (dTail < rw * 0.38) col = satin(ribbon * 0.9, clamp(dTail / (rw * 0.38), 0.0, 1.0), p.y);
    if (dLoop < 0.0) {
      float inner = smoothstep(-bw * 0.2, -bw * 0.05, dLoop);
      float lit = 0.75 + 0.45 * smoothstep(bw * 0.4, -bw * 0.4, p.y - c.y);
      col = mix(ribbon * 0.6, ribbon * lit * mix(0.55, 1.1, inner), 1.0 - smoothstep(-2.5, -0.5, dLoop));
    }
    float dk = length(p - c) - bw * 0.24;
    if (dk < 0.0) {
      float2 n = (p - c) / (bw * 0.24);
      col = ribbon * (0.7 + 0.5 * (1.0 - length(n - float2(-0.3, -0.4))));
    }
  } else if (mode < 1.5) {
    // ===== Modo 1: frente de la caja (bajo la tapa) =====
    float rwf = size.x * 0.1;
    if (abs(p.x - c.x) < rwf * 0.5) col = satin(ribbon, (p.x - c.x) / (rwf * 0.5), p.y);
    col *= 0.7 + 0.4 * (1.0 - uv.y);
    col *= 0.72 + 0.28 * smoothstep(0.0, size.x * 0.12, min(p.x, size.x - p.x));
    col *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 12.0, p.y));
    return half4(half3(col), 1.0);
  } else {
    // ===== Modo 3: caja abierta vista desde arriba =====
    float b = clamp(minS * 0.1, 5.0, 14.0);
    float depth = clamp(minS * 0.16, 7.0, 24.0);
    // Corazón: borde y paredes más finos, para que el interior siga la silueta
    if (heart > 0.5) { b = clamp(minS * 0.05, 3.0, 7.0); depth = clamp(minS * 0.08, 4.0, 11.0); }
    if (e > b) {
      float ei = e - b;
      // Paredes interiores de cartón, iluminadas desde arriba a la izquierda
      float3 card = float3(0.78, 0.62, 0.45) * (0.95 + 0.1 * noise(p * 0.5));
      float wallLight = (p.y - b < ei + 0.5) ? 1.0 : ((p.x - b < ei + 0.5) ? 0.8 : ((size.x - p.x - b < ei + 0.5) ? 0.55 : 0.45));
      if (heart > 0.5) wallLight = 0.62 + 0.38 * (1.0 - uv.y);
      col = card * wallLight * (0.7 + 0.3 * (ei / depth));
      // Papel de seda arrugado que asoma (con borde irregular)
      float edgeN = depth * (0.35 + 0.9 * noise(p * 0.07 + seed));
      // Corazones y cajas muy alargadas: borde limpio y simétrico (el irregular se leía como una mancha)
      if (heart > 0.5 || max(size.x, size.y) > 1.7 * min(size.x, size.y)) edgeN = depth * 0.7;
      if (ei > edgeN) {
        float folds = fbm(p * 0.045 + seed);
        float ridge = 1.0 - abs(fbm(p * 0.09 + seed * 3.0) * 2.0 - 1.0);
        float3 tissue = mix(float3(1.0, 0.97, 0.93), ribbon, 0.22);
        float shade = 0.8 + 0.22 * folds + 0.18 * pow(ridge, 2.0);
        if (max(size.x, size.y) > 1.7 * min(size.x, size.y) && heart < 0.5) { shade = 0.9 + 0.1 * folds - 0.06 * ridge; }
        if (heart > 0.5) {
          // Papel de seda rosado y liso, con un pliegue suave (nada de manchas claras)
          tissue = mix(float3(1.0, 0.9, 0.93), accent, 0.35);
          shade = 0.9 + 0.1 * folds - 0.06 * ridge;
        }
        shade *= 0.7 + 0.3 * smoothstep(0.0, depth * 0.6, ei - edgeN);
        col = tissue * shade;
        // Confeti dorado
        float2 cc = floor(p / 4.0);
        float conf = step(0.985, hash(cc + seed));
        col = mix(col, mix(float3(1.0, 0.82, 0.35), ribbon, step(0.5, hash(cc + 7.0))), conf);
      }
    } else {
      col *= 1.08;
    }
  }

  // ===== Luz y volumen (modos 0 y 3) =====
  col *= 0.82 + 0.3 * (1.0 - (uv.x * 0.35 + uv.y * 0.65));
  col *= 0.65 + 0.35 * smoothstep(0.0, 6.0, e);
  col += 0.12 * (1.0 - smoothstep(0.0, 3.0, min(p.x, p.y)));

  // Nieve sobre el borde superior
  float sm = snowCap(p, minS, 0.0);
  if (mode > 2.5) sm *= step(p.y, clamp(minS * 0.1, 5.0, 14.0) + 2.0);
  col = mix(col, snowCol(p) * (0.85 + 0.15 * smoothstep(8.0, 0.0, p.y)), sm);

  // Escarcha (bloqueado)
  if (frost > 0.0) {
    float fr = fbm(p * 0.07 + seed);
    float ridge = 1.0 - abs(fbm(p * 0.05 + 7.0) * 2.0 - 1.0);
    float m = (1.0 - smoothstep(0.0, minS * 0.2, e - (fr - 0.35) * minS * 0.22)) * frost;
    float3 ice = iceColor * (0.88 + 0.2 * pow(ridge, 3.0));
    col = mix(col, ice, clamp(m * 0.85, 0.0, 0.85));
    col = mix(col, iceColor * 0.94, 0.12 * frost);
    col += step(0.995, hash(floor(p / 2.0) + 11.0)) * m * 0.7;
  }
  return half4(half3(col * mask), mask);
}
`);

/** Fondo: degradado nocturno, luces desenfocadas y escarcha en las esquinas. */
export const backdropShader = make(`
uniform float2 size;
uniform float time;
uniform float3 top;
uniform float3 bottom;
uniform float3 glowTint;
uniform float3 lightA;
uniform float3 lightB;
uniform float3 lightC;
uniform float frost;
uniform float3 frostColor;
${NOISE}

half4 main(float2 p) {
  float2 uv = p / size;
  float3 col = mix(top, bottom, uv.y);
  col += glowTint * (1.0 - smoothstep(0.0, 0.9, length(uv - float2(0.5, 0.05))));

  // Luces de bokeh
  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    float2 c = float2(hash(float2(fi, 1.0)), hash(float2(fi, 2.0)) * 0.75) * size;
    c.y += sin(time * 0.15 + fi) * 12.0;
    float r = mix(18.0, 56.0, hash(float2(fi, 3.0)));
    float d = length(p - c);
    float disk = (1.0 - smoothstep(r * 0.82, r, d)) * (0.75 + 0.25 * smoothstep(r * 0.5, r * 0.95, d));
    float tw = 0.55 + 0.45 * sin(time * (0.6 + hash(float2(fi, 4.0))) + fi * 2.0);
    float k = hash(float2(fi, 5.0));
    float3 lc = k < 0.5 ? lightA : (k < 0.75 ? lightB : lightC);
    col += lc * disk * tw * 0.09;
  }

  // Viñeta
  col *= 1.0 - 0.45 * pow(length(uv - 0.5) * 1.25, 2.0);

  // Escarcha en las esquinas
  float2 cd = min(uv, 1.0 - uv) * size;
  float corner = (1.0 - smoothstep(0.0, 150.0, length(cd))) + 0.5 * (1.0 - smoothstep(0.0, 28.0, min(cd.x, cd.y)));
  if (corner > 0.0) {
    float fr = fbm(p * 0.045);
    float ridge = 1.0 - abs(fbm(p * 0.03 + 3.0) * 2.0 - 1.0);
    float m = smoothstep(0.45, 1.0, corner + (fr - 0.5) * 0.6);
    col = mix(col, frostColor * (0.75 + 0.3 * pow(ridge, 6.0)), m * 0.55 * frost);
  }
  return half4(half3(col), 1.0);
}
`);

/** Nieve cayendo, en varias capas con profundidad. Sale con transparencia. */
export const snowShader = make(`
uniform float2 size;
uniform float time;
${NOISE}

half4 main(float2 p) {
  float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float scale = 34.0 + fi * 22.0;
    float speed = 18.0 + fi * 14.0;
    float2 g = p / scale;
    g.y -= time * speed / scale;
    g.x += sin(time * 0.4 + g.y * 0.8 + fi) * 0.25;
    float2 cell = floor(g);
    float2 f = fract(g);
    float2 pos = float2(hash(cell + fi * 7.0), hash(cell + fi * 13.0)) * 0.8 + 0.1;
    float r = mix(0.025, 0.07, hash(cell + 5.0)) * (0.7 + fi * 0.15);
    float d = length(f - pos);
    float show = step(0.45 - fi * 0.08, hash(cell + 9.0));
    a += (1.0 - smoothstep(r * 0.4, r, d)) * show * (0.45 + fi * 0.15);
  }
  a = clamp(a, 0.0, 0.9);
  return half4(half3(a), a);
}
`);

/** Rayos de luz y destellos al abrir el regalo. Sale con transparencia. */
export const burstShader = make(`
uniform float2 size;
uniform float2 center;
uniform float time;
uniform float glow;
uniform float burst;
${NOISE}

half4 main(float2 p) {
  float2 d = p - center;
  float r = length(d);
  float ang = atan(d.y, d.x);
  float minS = min(size.x, size.y);

  float rays = pow(abs(sin(ang * 7.0 + time * 0.6)), 10.0) + 0.6 * pow(abs(sin(ang * 11.0 - time * 0.4)), 14.0);
  float fall = exp(-r / (minS * (0.22 + 0.3 * clamp(glow - 0.3, 0.0, 1.0))));
  float3 gold = float3(1.0, 0.82, 0.42);
  float3 col = gold * rays * fall * glow * 0.55;
  col += gold * exp(-r / (minS * 0.12)) * (0.45 * glow + 2.2 * burst * (1.0 - burst));

  float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
  return half4(half3(min(col, float3(1.0))), alpha);
}
`);
