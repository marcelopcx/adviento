import { router, type Href } from 'expo-router';
import { GUST_PEAK_MS, snowGust } from '@/components/Scene';

/**
 * Navegar con la transición de tormenta de nieve: sopla una ráfaga y, en su pico
 * (cuando la ventisca cubre la pantalla), se cambia de pantalla sin animación del sistema.
 */
export const go = {
  push(href: Href) { snowGust(); setTimeout(() => router.push(href), GUST_PEAK_MS); },
  replace(href: Href) { snowGust(); setTimeout(() => router.replace(href), GUST_PEAK_MS); },
  back() { if (router.canGoBack()) router.back(); else router.replace('/'); }, // la ráfaga la lanza la propia pantalla al salir (NightScreen)
};
