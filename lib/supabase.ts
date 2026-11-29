import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { readFile } from './readFile';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refrescar el token solo mientras la app está en primer plano
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export const BUCKET = 'gifts';

export async function uploadMedia(calendarId: string, giftId: string, uri: string, mime: string, file?: Blob) {
  const ext = mime.split('/')[1]?.split(';')[0] ?? 'bin';
  const path = `${calendarId}/${giftId}/${Date.now()}.${ext}`;
  // En web el selector entrega un File; en el teléfono se lee la ruta local
  const body = file ?? await readFile(uri);
  const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: mime });
  if (error) throw error;
  return path;
}

export async function signedUrl(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}
