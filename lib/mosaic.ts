import { themeOf, type Paper } from './seasons';

// Mosaico de regalos: tamaños, papeles y colocación en una cuadrícula de COLS columnas.

export const COLS = 4;

/** `shape: 'heart'`: regalo en forma de corazón (cuadrado: 1×1 o 2×2). Si para llenar la cuadrícula hay que estirarlo, se muestra como un regalo normal. */
export type TileSpec = { day: number; w: number; h: number; paper: number; shape?: 'heart' };
export type PlacedTile = TileSpec & { x: number; y: number };

export const SIZES: { w: number; h: number; label: string }[] = [
  { w: 1, h: 1, label: '1×1' },
  { w: 2, h: 1, label: '2×1' },
  { w: 1, h: 2, label: '1×2' },
  { w: 2, h: 2, label: '2×2' },
];

export type { Paper };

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
export function randomLayout(days: number, seed: number, papers: number[], hearts = false): TileSpec[] {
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
    let k = Math.floor(r() * papers.length);
    for (let tries = 0; tries < papers.length && recent.includes(papers[k]); tries++) k = (k + 1) % papers.length;
    const paper = papers[k];
    recent.push(paper);
    if (recent.length > 3) recent.shift();
    // Solo se consulta el azar si la temporada tiene corazones: los diseños de las demás no cambian
    const heart = hearts && size.w === size.h && r() < 0.4;
    return heart ? { day, w: size.w, h: size.h, paper, shape: 'heart' as const } : { day, w: size.w, h: size.h, paper };
  });
}

/**
 * Coloca las casillas en orden, cada una en el primer hueco donde quepa
 * (de arriba abajo y de izquierda a derecha). Así los huecos los rellenan casillas pequeñas.
 * Después estira las casillas hacia la derecha y hacia abajo para no dejar espacios.
 */
function packOnce(specs: TileSpec[]): { tiles: PlacedTile[]; rows: number; holes: [number, number][] } {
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
  const holes: [number, number][] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < COLS; x++) if (free(x, y)) holes.push([x, y]);
  return { tiles, rows, holes };
}

/**
 * Igual que `packOnce`, pero sin dejar nunca un espacio vacío: si queda un hueco que ninguna casilla puede
 * ocupar, se encoge a 1×1 la casilla más grande de las que lo rodean y se vuelve a empezar. Es determinista,
 * así que el mismo calendario siempre se ve igual; con todas en 1×1 siempre queda lleno.
 */
export function pack(specs: TileSpec[]): { tiles: PlacedTile[]; rows: number } {
  const { tiles, rows } = packFilled(specs);
  // Un corazón estirado queda deforme: si no pudo seguir siendo cuadrado, se muestra como un regalo normal
  return { tiles: tiles.map((t) => (t.shape === 'heart' && t.w !== t.h ? { ...t, shape: undefined } : t)), rows };
}

function packFilled(specs: TileSpec[]): { tiles: PlacedTile[]; rows: number } {
  let work = specs;
  for (let guard = 0; guard <= specs.length; guard++) {
    const { tiles, rows, holes } = packOnce(work);
    if (!holes.length) return { tiles, rows };
    const [hx, hy] = holes[0];
    const around = tiles.filter((t) =>
      [[hx - 1, hy], [hx + 1, hy], [hx, hy - 1], [hx, hy + 1]].some(([x, y]) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h));
    const biggest = (list: PlacedTile[]) => list.filter((t) => t.w * t.h > 1).sort((a, b) => b.w * b.h - a.w * a.h)[0];
    const victim = biggest(around) ?? biggest(tiles);
    if (!victim) return { tiles, rows };
    work = work.map((t) => (t.day === victim.day ? { ...t, w: 1, h: 1 } : t));
  }
  return packOnce(work);
}

/** El diseño efectivo de un calendario. */
export function layoutFor(cal: { days: number; layout_mode: 'random' | 'manual'; layout_seed: number; layout: TileSpec[] | null; theme?: string | null }): TileSpec[] {
  const theme = themeOf(cal.theme);
  const papers = theme.papers, hearts = !!theme.season.gift.hearts;
  if (cal.layout_mode === 'manual' && cal.layout?.length) {
    // Asegurar que estén todos los días (por si cambió el número de días)
    const have = new Set(cal.layout.map((t) => t.day));
    const extra = randomLayout(cal.days, cal.layout_seed, papers, hearts).filter((t) => !have.has(t.day));
    return [...cal.layout.filter((t) => t.day <= cal.days), ...extra];
  }
  return randomLayout(cal.days, cal.layout_seed, papers, hearts);
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
