import { useAudioPlayer, type AudioSource } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';
import { setVolume } from './audio';

/**
 * Música en bucle sin corte. El archivo trae el cuerpo del bucle (`loopSeconds`) seguido de
 * una cola de resonancia. En vez del bucle del reproductor (que deja un pequeño hueco),
 * dos reproductores se relevan: el siguiente arranca justo al terminar el cuerpo,
 * mientras el anterior todavía suena su cola.
 */
export function useSeamlessLoop(source: AudioSource, loopSeconds: number) {
  const a = useAudioPlayer(source);
  const b = useAudioPlayer(source);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volume = useRef(0);
  const running = useRef(false);

  const stop = useCallback(() => {
    running.current = false;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    a.pause();
    b.pause();
  }, [a, b]);

  const start = useCallback(() => {
    if (running.current) return;
    running.current = true;
    const t0 = Date.now();
    let n = 0;
    const kick = () => {
      if (!running.current) return;
      const p = n % 2 ? b : a;
      p.seekTo(0);
      setVolume(p, volume.current);
      p.play();
      n++;
      // Programar la siguiente vuelta contra el reloj absoluto para que no se acumule desfase
      const next = t0 + n * loopSeconds * 1000;
      timer.current = setTimeout(kick, Math.max(0, next - Date.now()));
    };
    kick();
  }, [a, b, loopSeconds]);

  const setLoopVolume = useCallback((v: number) => {
    volume.current = v;
    setVolume(a, v);
    setVolume(b, v);
  }, [a, b]);

  useEffect(() => () => stop(), [stop]);

  return { start, stop, setVolume: setLoopVolume, getVolume: () => volume.current, isLoaded: () => a.isLoaded && b.isLoaded };
}
