import { MountainsofChristmas_400Regular, MountainsofChristmas_700Bold } from '@expo-google-fonts/mountains-of-christmas';
import type { Season } from './types';

export const navidad: Season = {
  id: 'navidad',
  label: 'Navidad',
  // Desde mediados de noviembre (quien prepara un adviento empieza antes del 1 de diciembre) hasta Reyes
  window: { from: { m: 11, d: 15 }, to: { m: 1, d: 10 } },
  icon: require('@/assets/brand/mark-navidad.png'),
  themes: [
    {
      id: 'noche', label: 'Noche', top: [0.05, 0.16, 0.11], bottom: [0.015, 0.05, 0.04], glow: [0.10, 0.06, 0.02],
      night: '#0B2418', deep: '#03100A', accent: '#F2C66D', papers: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    },
    {
      id: 'nieve', label: 'Nieve', top: [0.06, 0.12, 0.23], bottom: [0.015, 0.035, 0.09], glow: [0.05, 0.08, 0.13],
      night: '#0E1C33', deep: '#040A16', accent: '#D6E6F7', papers: [4, 6, 7, 1, 3],
    },
    {
      id: 'chimenea', label: 'Chimenea', top: [0.21, 0.05, 0.05], bottom: [0.06, 0.012, 0.015], glow: [0.16, 0.08, 0.02],
      night: '#2A0A0B', deep: '#120304', accent: '#F5C36B', papers: [0, 2, 3, 5, 8],
    },
    {
      id: 'romantico', label: 'Romántico', top: [0.19, 0.06, 0.15], bottom: [0.06, 0.018, 0.05], glow: [0.15, 0.05, 0.09],
      night: '#2A0D20', deep: '#12040D', accent: '#F6B8C8', papers: [8, 0, 7, 6, 3],
    },
  ],
  papers: [
    { name: 'Rayas rojas', base: '#B3121D', accent: '#F3E9D8', ribbon: '#D6A73C', pattern: 0 },
    { name: 'Lunares verdes', base: '#1D5233', accent: '#EFE6D2', ribbon: '#C3141E', pattern: 1 },
    { name: 'Escocés', base: '#9E1620', accent: '#173F2A', ribbon: '#F1E7D2', pattern: 2 },
    { name: 'Foil dorado', base: '#C9973A', accent: '#F7DE96', ribbon: '#A3131B', pattern: 3 },
    { name: 'Noche nevada', base: '#18294A', accent: '#DDE7F2', ribbon: '#C8CED6', pattern: 4 },
    { name: 'Kraft', base: '#A8794B', accent: '#7B5531', ribbon: '#EDE2CC', pattern: 5 },
    { name: 'Foil plateado', base: '#A9B1BA', accent: '#F2F5F8', ribbon: '#1F5A37', pattern: 3 },
    { name: 'Bastón de caramelo', base: '#F2ECE1', accent: '#C0151F', ribbon: '#1F5A37', pattern: 0 },
    { name: 'Lunares rojos', base: '#8E1019', accent: '#E9C46A', ribbon: '#F2ECE1', pattern: 1 },
  ],
  fonts: {
    display: 'MountainsofChristmas_700Bold',
    regular: 'MountainsofChristmas_400Regular',
    files: { MountainsofChristmas_400Regular, MountainsofChristmas_700Bold },
  },
  sounds: {
    music: require('@/assets/sounds/music.wav'),
    loopSeconds: 51.428571, // lo imprime scripts/make_sounds.py
    open: require('@/assets/sounds/open.m4a'),
  },
  particles: { colors: ['#FFFFFF'], shape: 'dot' },
  backdrop: { lights: [[1.0, 0.72, 0.3], [1.0, 0.3, 0.25], [0.5, 0.9, 0.55]], frost: 1 },
  gift: { cap: 1, capColor: [0.95, 0.97, 1.0], frost: 1, frostColor: [0.86, 0.93, 1.0] },
  texts: {
    defaultTitle: 'Adviento',
    tagline: 'Una sorpresa cada día.',
    shareMessage: (code) => `Tienes un calendario de adviento esperándote 🎁 Abre la app Adviento y escribe el código ${code}`,
    welcome: [
      { title: 'Un regalo cada día', text: 'Cada día se abre una sorpresa nueva, y ninguna antes de tiempo. La espera también es parte del regalo.' },
      { title: '¿Te regalaron uno?', text: 'Escribe el código que te dieron y empieza a abrir tus regalos. No necesitas crear una cuenta.' },
      { title: 'Abre tu regalo', text: 'Entra con el código que te dieron, o crea el tuyo y llénalo de sorpresas para alguien especial.' },
    ],
  },
};
