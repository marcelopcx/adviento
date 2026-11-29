// Mosaico de regalos: tamaños, papeles y colocación en una cuadrícula de COLS columnas.

export const COLS = 4;

export type TileSpec = { day: number; w: number; h: number; paper: number };
export type PlacedTile = TileSpec & { x: number; y: number };

export const SIZES: { w: number; h: number; label: string }[] = [
  { w: 1, h: 1, label: '1×1' },
  { w: 2, h: 1, label: '2×1' },
  { w: 1, h: 2, label: '1×2' },
  { w: 2, h: 2, label: '2×2' },
];

/** Papeles de regalo. pattern: 0 rayas, 1 lunares, 2 escocés, 3 foil, 4 copos, 5 kraft */
export type Paper = { name: string; base: string; accent: string; ribbon: string; pattern: number };
export const PAPERS: Paper[] = [
  { name: 'Rayas rojas', base: '#B3121D', accent: '#F3E9D8', ribbon: '#D6A73C', pattern: 0 },
  { name: 'Lunares verdes', base: '#1D5233', accent: '#EFE6D2', ribbon: '#C3141E', pattern: 1 },
  { name: 'Escocés', base: '#9E1620', accent: '#173F2A', ribbon: '#F1E7D2', pattern: 2 },
  { name: 'Foil dorado', base: '#C9973A', accent: '#F7DE96', ribbon: '#A3131B', pattern: 3 },
  { name: 'Noche nevada', base: '#18294A', accent: '#DDE7F2', ribbon: '#C8CED6', pattern: 4 },
  { name: 'Kraft', base: '#A8794B', accent: '#7B5531', ribbon: '#EDE2CC', pattern: 5 },
  { name: 'Foil plateado', base: '#A9B1BA', accent: '#F2F5F8', ribbon: '#1F5A37', pattern: 3 },
  { name: 'Bastón de caramelo', base: '#F2ECE1', accent: '#C0151F', ribbon: '#1F5A37', pattern: 0 },
  { name: 'Lunares rojos', base: '#8E1019', accent: '#E9C46A', ribbon: '#F2ECE1', pattern: 1 },
];

/** Generador pseudoaleatorio con semilla (mulberry32): el mismo calendario siempre se ve igual. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Diseño aleatorio: mezcla el orden de los días, elige tamaños y papeles. */
export function randomLayout(days: number, seed: number): TileSpec[] {
  const r = rng(seed);
  const order = Array.from({ length: days }, (_, i) => i + 1);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const recent: number[] = [];
  return order.map((day) => {
    const roll = r();
    // Mayoría 1×1, algunos rectangulares y pocos grandes; el 24 suele ser grande
    const size = day === days && r() < 0.7 ? SIZES[3]
      : roll < 0.55 ? SIZES[0] : roll < 0.73 ? SIZES[1] : roll < 0.9 ? SIZES[2] : SIZES[3];
    let paper = Math.floor(r() * PAPERS.length);
    while (recent.includes(paper)) paper = (paper + 1) % PAPERS.length;
    recent.push(paper);
    if (recent.length > 3) recent.shift();
    return { day, w: size.w, h: size.h, paper };
  });
}

/**
 * Coloca las casillas en orden, cada una en el primer hueco donde quepa
 * (de arriba abajo y de izquierda a derecha). Así los huecos los rellenan casillas pequeñas.
 * Al final, estira las casillas de la última fila para no dejar huecos a la derecha.
 */
export function pack(specs: TileSpec[]): { tiles: PlacedTile[]; rows: number } {
  const grid: boolean[][] = [];
  const free = (x: number, y: number) => !grid[y]?.[x];
  const fits = (x: number, y: number, w: number, h: number) => {
    if (x + w > COLS) return false;
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) if (!free(x + dx, y + dy)) return false;
    return true;
  };
  const mark = (x: number, y: number, w: number, h: number) => {
    for (let dy = 0; dy < h; dy++) {
      grid[y + dy] ??= Array(COLS).fill(false);
      for (let dx = 0; dx < w; dx++) grid[y + dy][x + dx] = true;
    }
  };

  const tiles: PlacedTile[] = [];
  for (const spec of specs) {
    const w = Math.min(spec.w, COLS);
    search: for (let y = 0; ; y++) {
      for (let x = 0; x < COLS; x++) {
        if (fits(x, y, w, spec.h)) {
          mark(x, y, w, spec.h);
          tiles.push({ ...spec, w, x, y });
          break search;
        }
      }
    }
  }

  // Rellenar huecos: estirar hacia la derecha las casillas que tengan espacio libre al lado
  for (const t of tiles) {
    while (t.x + t.w < COLS) {
      let ok = true;
      for (let dy = 0; dy < t.h; dy++) if (!free(t.x + t.w, t.y + dy)) ok = false;
      if (!ok) break;
      mark(t.x + t.w, t.y, 1, t.h);
      t.w++;
    }
  }
  // Y hacia abajo en la última fila irregular
  const rows = grid.length;
  for (const t of tiles) {
    while (t.y + t.h < rows) {
      let ok = true;
      for (let dx = 0; dx < t.w; dx++) if (!free(t.x + dx, t.y + t.h)) ok = false;
      if (!ok) break;
      mark(t.x, t.y + t.h, t.w, 1);
      t.h++;
    }
  }
  return { tiles, rows };
}

/** El diseño efectivo de un calendario. */
export function layoutFor(cal: { days: number; layout_mode: 'random' | 'manual'; layout_seed: number; layout: TileSpec[] | null }): TileSpec[] {
  if (cal.layout_mode === 'manual' && cal.layout?.length) {
    // Asegurar que estén todos los días (por si cambió el número de días)
    const have = new Set(cal.layout.map((t) => t.day));
    const extra = randomLayout(cal.days, cal.layout_seed).filter((t) => !have.has(t.day));
    return [...cal.layout.filter((t) => t.day <= cal.days), ...extra];
  }
  return randomLayout(cal.days, cal.layout_seed);
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
