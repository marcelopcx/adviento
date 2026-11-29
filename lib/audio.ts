import type { AudioPlayer } from 'expo-audio';

// expo-audio se controla asignando propiedades del reproductor; se agrupan aquí
// para no mutar valores devueltos por hooks dentro de los componentes.
export function setVolume(player: AudioPlayer, v: number) {
  player.volume = Math.max(0, Math.min(1, v));
}
export function playLoop(player: AudioPlayer, volume: number) {
  player.loop = true;
  player.volume = volume;
  player.play();
}
export function playOnce(player: AudioPlayer, volume: number) {
  player.seekTo(0);
  player.volume = volume;
  player.play();
}
