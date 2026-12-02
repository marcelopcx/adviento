import { createContext, useContext } from 'react';
import { DEFAULT_THEME, THEMES, THEME_LIST, seasonOfTheme, themeOf, type Season, type Theme } from './seasons';

export { THEMES, THEME_LIST, seasonOfTheme, themeOf };
export type { Theme };

const rgb = (c: [number, number, number]) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
/** Colores CSS del degradado del fondo (para muestras en la interfaz) */
export const themeSwatch = (t: Theme) => ({ top: rgb(t.top), bottom: rgb(t.bottom) });

export const ThemeContext = createContext<Theme>(DEFAULT_THEME);
export const useTheme = () => useContext(ThemeContext);
/** La temporada del tema que se está mostrando (la de cada calendario, no la de hoy). */
export const useSeason = (): Season => seasonOfTheme(useContext(ThemeContext).id);
/** Tipografía de títulos de la temporada actual. */
export const useFont = () => useSeason().fonts;
