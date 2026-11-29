import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

// Skia en web usa CanvasKit (WebAssembly) y lo lee al importarse,
// así que la app solo se carga (con require) cuando CanvasKit ya está listo.
LoadSkiaWeb({ locateFile: (file) => `/${file}` }).then(() => {
  require('expo-router/entry');
});
