import { navidad } from './navidad';
import { sanvalentin } from './sanvalentin';
import type { Season, Theme } from './types';

export type { Paper, ParticleShape, RGB, Season, Theme } from './types';

/**
 * Las temporadas que hay. Para añadir una: crear su archivo en esta carpeta y ponerla aquí.
 * La primera es la de respaldo cuando ninguna coincide con la fecha.
 */
export const SEASONS: Season[] = [navidad, sanvalentin];

const FALLBACK = SEASONS[0];

export const THEMES: Record<string, Theme & { season: Season }> = Object.fromEntries(
  SEASONS.flatMap((s) => s.themes.map((t) => [t.id, { ...t, season: s }] as const)),
);
export const THEME_LIST = Object.values(THEMES);

/** Un tema por su identificador. Si no existe (por ejemplo, de una versión futura), el primero de la temporada de hoy. */
export function themeOf(id?: string | null): Theme & { season: Season } {
  return (id && THEMES[id]) || DEFAULT_THEME;
}

export const seasonOfTheme = (id?: string | null): Season => themeOf(id).season;

function within(w: Season['window'], date: Date) {
  const n = (date.getMonth() + 1) * 100 + date.getDate();
  const a = w.from.m * 100 + w.from.d;
  const b = w.to.m * 100 + w.to.d;
  return a <= b ? n >= a && n <= b : n >= a || n <= b;
}

/** La temporada que toca en una fecha. */
export function seasonForDate(date: Date = new Date()): Season {
  return SEASONS.find((s) => within(s.window, date)) ?? FALLBACK;
}

/** El tema con el que empieza un calendario nuevo que comienza en `date`. */
export function defaultThemeFor(date: Date = new Date()): Theme {
  return seasonForDate(date).themes[0];
}

/**
 * Temporada de la app (inicio y menús): la de hoy. Para probar otra sin esperar al calendario:
 * `EXPO_PUBLIC_SEASON=<id>` al arrancar.
 */
export const appSeason: Season = SEASONS.find((s) => s.id === process.env.EXPO_PUBLIC_SEASON) ?? seasonForDate();

/** Con lo que arranca la app antes de saber qué calendario se abre: el primer tema de la temporada de hoy. */
export const DEFAULT_THEME: Theme & { season: Season } = THEMES[appSeason.themes[0].id];

export const allFonts = Object.assign({}, ...SEASONS.map((s) => s.fonts.files)) as Record<string, import('expo-font').FontSource>;
