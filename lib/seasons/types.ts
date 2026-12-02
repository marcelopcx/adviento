import type { AudioSource } from 'expo-audio';
import type { FontSource } from 'expo-font';

export type RGB = [number, number, number];

export type Theme = {
  /** Único en toda la app: el calendario guarda solo este identificador y de él se deduce su temporada */
  id: string;
  label: string;
  /** Colores del fondo (shader): arriba, abajo y resplandor superior, en RGB 0..1 */
  top: RGB;
  bottom: RGB;
  glow: RGB;
  /** Color sólido del fondo (mientras carga) y fondo de la apertura */
  night: string;
  deep: string;
  /** Color de acento (títulos, cuenta regresiva) */
  accent: string;
  /** Papeles que usa el diseño aleatorio (posiciones en `papers` de la temporada) */
  papers: number[];
};

/** Papeles de regalo. pattern: 0 rayas, 1 lunares, 2 escocés, 3 foil, 4 copos, 5 kraft, 6 corazones, 7 rombos */
export type Paper = { name: string; base: string; accent: string; ribbon: string; pattern: number };

/** Lo que cae por encima de la app y forma la ráfaga de transición. `dot` es un punto; el resto, un dibujo que gira. */
export type ParticleShape = 'dot' | 'heart' | 'leaf' | 'confetti' | 'star';

type Day = { m: number; d: number };


/** Todo lo que cambia de una época del año a otra. */
export type Season = {
  id: string;
  label: string;
  /** Fechas en que se propone para calendarios nuevos y para la app (puede cruzar el fin de año) */
  window: { from: Day; to: Day };
  /** El icono de la temporada (caja con su emblema, sin fondo), para el inicio */
  icon: number;
  themes: Theme[];
  /** El orden importa: los diseños guardados apuntan a cada papel por su posición. No se cambia una vez publicada. */
  papers: Paper[];
  /** Tipografía de títulos: nombres registrados y archivos que se cargan al abrir la app */
  fonts: { display: string; regular: string; files: Record<string, FontSource> };
  /** Música que suena al abrir (en bucle; `loopSeconds` es la duración del cuerpo del bucle) y sonido de apertura */
  sounds: { music: AudioSource; loopSeconds: number; open: AudioSource };
  /** `gust`: duración de la ráfaga de transición respecto a la normal (1 = normal; 0,5 = la mitad) */
  particles: { colors: string[]; shape: ParticleShape; gust?: number };
  /** Luces desenfocadas del fondo (tres colores) y cuánta escarcha hay en las esquinas (0..1) */
  backdrop: { lights: [RGB, RGB, RGB]; frost: number };
  /** Los regalos que aún esperan: color y grosor de la capa que los cubre (0 = ninguna) y de la escarcha.
   *  `hearts`: hay regalos en forma de corazón. `seal`: color del sello de cera (en forma de corazón) de las cartas. */
  gift: { cap: number; capColor: RGB; frost: number; frostColor: RGB; hearts?: boolean; seal?: string };
  texts: {
    defaultTitle: string;
    tagline: string;
    shareMessage: (code: string) => string;
    welcome: { title: string; text: string }[];
  };
  /** Calendario de ejemplo: título, los cuatro primeros regalos y los archivos que usan (fotos y audios libres) */
};
