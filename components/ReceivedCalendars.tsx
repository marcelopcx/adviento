import { Canvas } from '@shopify/react-native-skia';
import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';
import { GiftSk } from '@/components/GiftMosaic';
import { Icon } from '@/components/Icon';
import { signedUrl, supabase } from '@/lib/supabase';
import { seasonOfTheme } from '@/lib/seasons';
import { Glass, H2, s } from '@/lib/theme';
import type { Calendar } from '@/lib/types';

export type Received = Calendar & { logoUri: string | null };

/** Calendarios que le hicieron a este usuario (entró con su código), sin contar los propios. */
export async function loadReceived(): Promise<Received[]> {
  const { data: me } = await supabase.auth.getUser();
  const uid = me.user?.id ?? '';
  const { data: members } = await supabase.from('calendar_members').select('calendar_id, joined_at')
    .eq('user_id', uid).order('joined_at', { ascending: false });
  const ids = (members ?? []).map((m) => m.calendar_id);
  if (!ids.length) return [];
  const { data: cals } = await supabase.from('calendars').select('*').in('id', ids).neq('owner_id', uid);
  const byId = new Map(((cals ?? []) as Calendar[]).map((c) => [c.id, c]));
  // Logos descargados antes de mostrar la lista
  const list = await Promise.all(ids.map(async (cid) => {
    const cal = byId.get(cid);
    if (!cal) return null;
    let logoUri: string | null = null;
    if (cal.logo_path) {
      try { logoUri = await signedUrl(cal.logo_path); await Image.prefetch(logoUri); } catch { logoUri = null; }
    }
    return { ...cal, logoUri };
  }));
  return list.filter(Boolean) as Received[];
}

export function ReceivedList({ rows, onOpen }: { rows: Received[]; onOpen: (cal: Received) => void }) {
  return rows.map((cal, i) => (
    <Pressable key={cal.id} onPress={() => onOpen(cal)} accessibilityRole="button" accessibilityLabel={`Abrir ${cal.title}`}
      style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }]}>
      <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {cal.logoUri ? (
          <Image source={{ uri: cal.logoUri }} style={{ width: 64, height: 64 }} contentFit="contain" />
        ) : (
          <Canvas style={{ width: 64, height: 72 }}>
            <GiftSk w={64} h={64} paper={(i * 3 + 1) % 9} day={i + 2} season={seasonOfTheme(cal.theme)} />
          </Canvas>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <H2 numberOfLines={1}>{cal.title}</H2>
          {!!cal.recipient_name && <Text style={s.muted}>Para {cal.recipient_name}</Text>}
        </View>
        <Icon name="chevron" size={20} />
      </Glass>
    </Pressable>
  ));
}
