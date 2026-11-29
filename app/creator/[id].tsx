import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Share, Text, View } from 'react-native';
import { DayGrid } from '@/components/DayGrid';
import { supabase } from '@/lib/supabase';
import { Button, c, s } from '@/lib/theme';
import type { Calendar, Gift } from '@/lib/types';

export default function CreatorCalendar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [cal, setCal] = useState<Calendar | null>(null);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [opens, setOpens] = useState<Set<string>>(new Set());

  const load = useCallback(() => {
    supabase.from('calendars').select('*').eq('id', id).single().then(({ data }) => setCal(data as Calendar));
    supabase.from('gifts').select('*').eq('calendar_id', id).then(({ data }) => {
      const g = (data as Gift[]) ?? [];
      setGifts(g);
      if (g.length) supabase.from('gift_opens').select('gift_id').in('gift_id', g.map((x) => x.id))
        .then(({ data }) => setOpens(new Set((data ?? []).map((o) => o.gift_id))));
    });
  }, [id]);
  useFocusEffect(load);

  if (!cal) return null;
  const byDay = new Map(gifts.map((g) => [g.day, g]));
  const filled = gifts.length;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Stack.Screen options={{ title: cal.title }} />
      <View style={s.card}>
        <Text style={s.label}>Código para compartir</Text>
        <Text style={{ fontSize: 34, fontWeight: '800', letterSpacing: 8, color: c.red, marginVertical: 6 }}>{cal.share_code}</Text>
        <Text style={s.muted}>{filled} de {cal.days} días con regalo · {opens.size} abiertos</Text>
        <Button title="Compartir código" variant="ghost" style={{ marginTop: 12 }} onPress={() => Share.share({
          message: `Tienes un calendario de adviento esperándote 🎁 Abre la app Adviento y escribe el código ${cal.share_code}`,
        })} />
      </View>
      <DayGrid
        cells={Array.from({ length: cal.days }, (_, i) => {
          const g = byDay.get(i + 1);
          return { day: i + 1, state: g ? 'filled' : 'empty', hint: g ? (opens.has(g.id) ? 'abierto' : 'listo') : 'vacío' };
        })}
        onPress={(day) => router.push({ pathname: '/creator/gift', params: { calendarId: id, day: String(day) } })}
      />
      <Text style={[s.muted, { textAlign: 'center' }]}>Toca un día para añadir o editar su regalo.</Text>
    </ScrollView>
  );
}
