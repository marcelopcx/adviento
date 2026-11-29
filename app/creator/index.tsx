import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { Button, Field, c, s } from '@/lib/theme';
import type { Calendar } from '@/lib/types';

function nextDec1() {
  const now = new Date();
  const y = now.getMonth() === 11 ? now.getFullYear() + (now.getDate() > 1 ? 1 : 0) : now.getFullYear();
  return `${y}-12-01`;
}

export default function CreatorHome() {
  const [cals, setCals] = useState<Calendar[]>([]);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('Adviento 2026');
  const [recipient, setRecipient] = useState('');
  const [start, setStart] = useState(nextDec1());
  const [days, setDays] = useState('24');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    supabase.from('calendars').select('*').order('created_at', { ascending: false })
      .then(({ data }) => setCals((data as Calendar[]) ?? []));
  }, []);
  useFocusEffect(load);

  async function create() {
    setError('');
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { data, error } = await supabase.from('calendars')
      .insert({ title, recipient_name: recipient || null, start_date: start, days: Number(days), timezone: tz })
      .select().single();
    if (error) return setError(error.message);
    setCreating(false);
    router.push({ pathname: '/creator/[id]', params: { id: data.id } });
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.pad}>
      <Stack.Screen options={{
        headerRight: () => <Pressable onPress={async () => { await supabase.auth.signOut(); router.replace('/'); }}>
          <Text style={{ color: c.red }}>Salir</Text></Pressable>,
      }} />
      {cals.map((cal) => (
        <Pressable key={cal.id} style={s.card} onPress={() => router.push({ pathname: '/creator/[id]', params: { id: cal.id } })}>
          <Text style={s.h2}>{cal.title}</Text>
          <Text style={s.muted}>{cal.recipient_name ? `Para ${cal.recipient_name} · ` : ''}Desde el {cal.start_date} · {cal.days} días</Text>
          <Text style={[s.muted, { marginTop: 6 }]}>Código: <Text style={{ fontWeight: '700', color: c.ink, letterSpacing: 2 }}>{cal.share_code}</Text></Text>
        </Pressable>
      ))}
      {cals.length === 0 && !creating && (
        <Text style={[s.body, { color: c.muted }]}>Aún no tienes calendarios. Crea el primero y luego llena cada día con un regalo.</Text>
      )}
      {creating ? (
        <View style={[s.card, { gap: 14 }]}>
          <Field label="Título" value={title} onChangeText={setTitle} />
          <Field label="Para quién" value={recipient} onChangeText={setRecipient} placeholder="Nombre (opcional)" />
          <Field label="Primer día (AAAA-MM-DD)" value={start} onChangeText={setStart} autoCapitalize="none" />
          <Field label="Número de días" value={days} onChangeText={setDays} keyboardType="number-pad" maxLength={2} />
          {!!error && <Text style={{ color: c.red }}>{error}</Text>}
          <Button title="Crear calendario" onPress={create} disabled={!title || !/^\d{4}-\d{2}-\d{2}$/.test(start)} />
          <Button title="Cancelar" variant="ghost" onPress={() => setCreating(false)} />
        </View>
      ) : (
        <Button title="Nuevo calendario" onPress={() => setCreating(true)} />
      )}
    </ScrollView>
  );
}
