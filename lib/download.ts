import { Linking, Platform } from 'react-native';
import { BUCKET, supabase } from './supabase';

/** Nombre de archivo legible: el título del regalo (o «adviento») más la extensión original. */
function fileName(path: string, title: string | null) {
  const ext = path.split(/[?#]/)[0].split('.').pop()?.toLowerCase() || 'bin';
  const base = (title ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40);
  return `${base || 'adviento'}.${ext}`;
}

/**
 * Guarda en el dispositivo la foto, el video o el audio de un regalo.
 * Web: descarga directa. Teléfono: se abre la dirección de descarga en el navegador del sistema,
 * que guarda el archivo en el dispositivo. No usa módulos nativos nuevos, así que llega por actualización OTA.
 */
export async function downloadGiftMedia(path: string, title: string | null) {
  const name = fileName(path, title);
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 10, { download: name });
  if (error) throw error;
  const url = data.signedUrl;
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  // Teléfono: el navegador del sistema baja el archivo (la dirección fuerza la descarga) y lo deja en Descargas
  await Linking.openURL(url);
}
