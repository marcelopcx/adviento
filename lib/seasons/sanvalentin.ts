import { DancingScript_400Regular, DancingScript_700Bold } from '@expo-google-fonts/dancing-script';
import type { Season } from './types';

export const sanvalentin: Season = {
  id: 'sanvalentin',
  label: 'San Valentín',
  // Del 20 de enero (se prepara con tiempo) al 15 de febrero
  window: { from: { m: 1, d: 20 }, to: { m: 2, d: 15 } },
  icon: require('@/assets/brand/mark-sanvalentin.png'),
  themes: [
    {
      id: 'vino', label: 'Vino', top: [0.22, 0.04, 0.10], bottom: [0.07, 0.01, 0.03], glow: [0.18, 0.05, 0.07],
      night: '#2A0713', deep: '#12030A', accent: '#FFB3C7', papers: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    },
    {
      id: 'rosa', label: 'Rosa', top: [0.30, 0.08, 0.18], bottom: [0.10, 0.02, 0.07], glow: [0.22, 0.08, 0.12],
      night: '#3A0F24', deep: '#16050E', accent: '#FFC9D6', papers: [0, 1, 2, 3, 7, 8],
    },
    {
      id: 'medianoche', label: 'Medianoche', top: [0.10, 0.07, 0.22], bottom: [0.03, 0.02, 0.09], glow: [0.12, 0.06, 0.16],
      night: '#160F33', deep: '#07041A', accent: '#F5B7D0', papers: [4, 6, 3, 2, 1],
    },
    {
      id: 'atardecer', label: 'Atardecer', top: [0.27, 0.09, 0.14], bottom: [0.09, 0.03, 0.05], glow: [0.30, 0.14, 0.06],
      night: '#33101A', deep: '#14050A', accent: '#FFD08A', papers: [0, 5, 6, 8, 3],
    },
  ],
  papers: [
    { name: 'Corazones rojos', base: '#9E1B32', accent: '#F7C6D0', ribbon: '#F2E6D0', pattern: 6 },
    { name: 'Lunares rosa y oro', base: '#E8789A', accent: '#FBE3A6', ribbon: '#FFF3F6', pattern: 1 },
    { name: 'Rayas rosa', base: '#F4B6C6', accent: '#FFF4F6', ribbon: '#B3123A', pattern: 0 },
    { name: 'Foil rosado', base: '#D98BA5', accent: '#FBD9E3', ribbon: '#7A1230', pattern: 3 },
    { name: 'Noche de amor', base: '#2A1038', accent: '#E36A8C', ribbon: '#F2C66D', pattern: 6 },
    { name: 'Kraft y rojo', base: '#B88860', accent: '#7B5531', ribbon: '#B3123A', pattern: 5 },
    { name: 'Rombos vino', base: '#6B1228', accent: '#D9778F', ribbon: '#F2C66D', pattern: 7 },
    { name: 'Crema y cereza', base: '#F7EBDD', accent: '#C2183C', ribbon: '#6B1228', pattern: 0 },
    { name: 'Lunares crema', base: '#C2183C', accent: '#F7EBDD', ribbon: '#F2C66D', pattern: 1 },
  ],
  fonts: {
    display: 'DancingScript_700Bold',
    regular: 'DancingScript_400Regular',
    files: { DancingScript_400Regular, DancingScript_700Bold },
  },
  sounds: {
    music: require('@/assets/sounds/valentin-music.wav'),
    loopSeconds: 40, // lo imprime scripts/make_sounds.py
    open: require('@/assets/sounds/valentin-open.m4a'),
  },
  particles: { colors: ['#FF7A9C', '#FFB3C7', '#FFFFFF', '#E8456B'], shape: 'heart', gust: 0.5 },
  backdrop: { lights: [[1.0, 0.45, 0.6], [1.0, 0.75, 0.82], [0.95, 0.35, 0.45]], frost: 0.25 },
  gift: { cap: 0.35, capColor: [1.0, 0.88, 0.92], frost: 0.6, frostColor: [1.0, 0.82, 0.9], hearts: true, seal: '#B3123A' },
  texts: {
    defaultTitle: 'San Valentín',
    tagline: 'Un detalle cada día.',
    shareMessage: (code) => `Tienes un calendario de San Valentín esperándote 💌 Abre la app Adviento y escribe el código ${code}`,
    welcome: [
      { title: 'Un detalle cada día', text: 'Cada día se abre un detalle nuevo, y ninguno antes de tiempo. La espera también es parte del regalo.' },
      { title: '¿Te regalaron uno?', text: 'Escribe el código que te dieron y empieza a abrir tus regalos. No necesitas crear una cuenta.' },
      { title: 'Abre tu regalo', text: 'Entra con el código que te dieron, o crea el tuyo y llénalo de sorpresas para alguien especial.' },
    ],
  },
};
