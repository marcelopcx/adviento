import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { DEFAULT_THEME, THEMES, seasonOfTheme, themeOf, type Season, type Theme } from './seasons';

// Último tema visto o elegido (se guarda en el teléfono): la app entera —menús, inicio, cuenta— conserva
// la estética del último calendario abierto. Antes de abrir alguno, la temporada de hoy.
const KEY = 'adviento:lastTheme';
let current: string = DEFAULT_THEME.id;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Se resuelve al leer el tema guardado (el arranque espera a esto). */
export const lastThemeReady: Promise<void> = AsyncStorage.getItem(KEY)
  .then((v) => { if (v && v in THEMES) { current = v; emit(); } })
  .catch(() => {});

export function setLastTheme(id?: string | null) {
  const t = themeOf(id).id;
  if (t === current) return;
  current = t;
  AsyncStorage.setItem(KEY, t).catch(() => {});
  emit();
}

export function useLastTheme(): Theme {
  const id = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => current, () => current);
  return THEMES[id];
}

/** La temporada del último calendario abierto: da el icono, la tipografía y los textos de los menús. */
export function useLastSeason(): Season {
  return seasonOfTheme(useLastTheme().id);
}
