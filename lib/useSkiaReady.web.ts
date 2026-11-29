import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import { useEffect, useState } from 'react';

let loading: Promise<void> | null = null;

/** En web, Skia usa CanvasKit (WebAssembly), que hay que descargar antes de dibujar. */
export function useSkiaReady() {
  const [ready, setReady] = useState(typeof globalThis.CanvasKit !== 'undefined');
  useEffect(() => {
    if (ready) return;
    loading ??= LoadSkiaWeb({ locateFile: (file: string) => `/${file}` });
    loading.then(() => setReady(true));
  }, [ready]);
  return ready;
}
