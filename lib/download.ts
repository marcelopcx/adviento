import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { BUCKET, supabase } from './supabase';

/** Nombre de archivo legible: el título del regalo (o «adviento») más la extensión original. */
function fileName(path: string, title: string | null) {
  const ext = path.split(/[?#]/)[0].split('.').pop()?.toLowerCase() || 'bin';
  const base = (title ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40);
  return `${base || 'adviento'}.${ext}`;
}

/**
 * Guarda en el dispositivo la foto, el video o el audio de un regalo.
 * Web: descarga directa. Teléfono: baja el archivo y abre el menú de compartir,
 * donde está «Guardar imagen/video» o «Guardar en Archivos».
 */
export async function downloadGiftMedia(path: string, title: string | null, uri?: string) {
  // Los calendarios de ejemplo no están en el servidor: su archivo viene incluido en la app
  const demo = path.startsWith('demo/') && !!uri;
  const name = fileName(demo ? uri! : path, title);
  let url = uri ?? '';
  if (!demo) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 10, { download: name });
    if (error) throw error;
    url = data.signedUrl;
  }
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  const saved = await File.downloadFileAsync(url, file);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Este dispositivo no permite guardar archivos.');
  await Sharing.shareAsync(saved.uri, { dialogTitle: 'Guardar' });
}
