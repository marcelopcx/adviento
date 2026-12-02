import { Canvas } from '@shopify/react-native-skia';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GiftSk } from '@/components/GiftMosaic';
import { Icon } from '@/components/Icon';
import { supabase } from '@/lib/supabase';
import { seasonOfTheme } from '@/lib/seasons';
import { SeasonLogo } from '@/components/SeasonLogo';
import { Button, Glass, H2, NightScreen, Title, c, s } from '@/lib/theme';
import type { Calendar } from '@/lib/types';
import { go } from '@/lib/nav';
import { niceDate } from '@/lib/dates';
import { loadReceived, ReceivedList, type Received } from '@/components/ReceivedCalendars';

export default function CreatorHome() {
  const [cals, setCals] = useState<Calendar[]>([]);
  const [received, setReceived] = useState<Received[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(() => {
    (async () => {
      const { data: me } = await supabase.auth.getUser();
      // Los propios por un lado; los que le hicieron otras personas, aparte
      const [{ data }, mine] = await Promise.all([
        supabase.from('calendars').select('*').eq('owner_id', me.user?.id ?? '').order('created_at', { ascending: false }),
        loadReceived(),
      ]);
      setCals((data as Calendar[]) ?? []);
      setReceived(mine);
      setLoaded(true);
    })();
  }, []);
  useFocusEffect(load);

  return (
    <NightScreen loading={!loaded} title="Mis calendarios" back={false} right={
      <Pressable onPress={async () => { await supabase.auth.signOut(); router.replace('/'); }} hitSlop={10}
        accessibilityRole="button" accessibilityLabel="Cerrar sesión">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="logout" size={18} />
          <Text style={{ color: c.goldLight, fontWeight: '600' }}>Salir</Text>
        </View>
      </Pressable>
    }>
      <SeasonLogo />
      {cals.map((cal, i) => (
        <Pressable key={cal.id} onPress={() => go.push({ pathname: '/creator/[id]', params: { id: cal.id, theme: cal.theme, title: cal.title } })}
          style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }]}>
          <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Canvas style={{ width: 64, height: 72 }}>
              <GiftSk w={64} h={64} paper={(i * 3) % 9} day={i + 1} season={seasonOfTheme(cal.theme)} />
            </Canvas>
            <View style={{ flex: 1, gap: 2 }}>
              <H2 numberOfLines={1}>{cal.title}</H2>
              <Text style={s.muted}>{cal.recipient_name ? `Para ${cal.recipient_name} · ` : ''}desde el {niceDate(cal.start_date)} · {cal.days} días</Text>
              <Text style={[s.muted, { marginTop: 4 }]}>Código <Text style={{ fontWeight: '800', color: c.goldLight, letterSpacing: 3 }}>{cal.share_code}</Text></Text>
            </View>
            <Icon name="chevron" size={20} />
          </Glass>
        </Pressable>
      ))}
      {cals.length === 0 && (
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
          <Title>Tu primer calendario</Title>
          <Text style={[s.muted, { textAlign: 'center' }]}>Crea un calendario y llena cada día con una carta, una foto, un video, un audio o un cupón.</Text>
        </View>
      )}
      <Button title="Nuevo calendario" icon="plus" variant="gold" onPress={() => go.push('/creator/new')} />
      {received.length > 0 && <Text style={[s.label, { marginTop: 12 }]}>Hechos para ti</Text>}
      <ReceivedList rows={received} onOpen={(cal) => go.push({ pathname: '/c/[id]', params: { id: cal.id, theme: cal.theme ?? undefined } })} />
      <Button title="Tengo un código" icon="gift" variant="ghost" onPress={() => go.push('/join')} />
    </NightScreen>
  );
}
