import { Canvas } from '@shopify/react-native-skia';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GiftSk } from '@/components/GiftMosaic';
import { supabase } from '@/lib/supabase';
import { Button, Field, Glass, NightScreen, c, s } from '@/lib/theme';
import type { Calendar } from '@/lib/types';

function nextDec1() {
  const now = new Date();
  const y = now.getMonth() === 11 ? now.getFullYear() + (now.getDate() > 1 ? 1 : 0) : now.getFullYear();
  return `${y}-12-01`;
}

function niceDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es', { day: 'numeric', month: 'long' });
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
    <NightScreen>
      <Stack.Screen options={{
        headerRight: () => (
          <Pressable onPress={async () => { await supabase.auth.signOut(); router.replace('/'); }} hitSlop={10}>
            <Text style={{ color: c.goldLight, fontWeight: '600' }}>Salir</Text>
          </Pressable>
        ),
      }} />
      {cals.map((cal, i) => (
        <Pressable key={cal.id} onPress={() => router.push({ pathname: '/creator/[id]', params: { id: cal.id } })}
          style={({ pressed }) => [pressed && { transform: [{ scale: 0.98 }] }]}>
          <Glass style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Canvas style={{ width: 64, height: 72 }}>
              <GiftSk w={64} h={64} paper={(i * 3) % 9} day={i + 1} />
            </Canvas>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.h2} numberOfLines={1}>{cal.title}</Text>
              <Text style={s.muted}>{cal.recipient_name ? `Para ${cal.recipient_name} · ` : ''}desde el {niceDate(cal.start_date)} · {cal.days} días</Text>
              <Text style={[s.muted, { marginTop: 4 }]}>Código <Text style={{ fontWeight: '800', color: c.goldLight, letterSpacing: 3 }}>{cal.share_code}</Text></Text>
            </View>
            <Text style={{ color: c.goldLight, fontSize: 22 }}>›</Text>
          </Glass>
        </Pressable>
      ))}
      {cals.length === 0 && !creating && (
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
          <Text style={s.title}>Tu primer calendario</Text>
          <Text style={[s.muted, { textAlign: 'center' }]}>Crea un calendario y llena cada día con una carta, una foto, un video, un audio o un cupón.</Text>
        </View>
      )}
      {creating ? (
        <Glass style={{ gap: 14 }}>
          <Text style={s.h2}>Nuevo calendario</Text>
          <Field label="Título" value={title} onChangeText={setTitle} />
          <Field label="Para quién" value={recipient} onChangeText={setRecipient} placeholder="Nombre (opcional)" />
          <Field label="Primer día (AAAA-MM-DD)" value={start} onChangeText={setStart} autoCapitalize="none" />
          <Field label="Número de días" value={days} onChangeText={setDays} keyboardType="number-pad" maxLength={2} />
          {!!error && <Text style={{ color: c.danger }}>{error}</Text>}
          <Button title="Crear calendario" onPress={create} disabled={!title || !/^\d{4}-\d{2}-\d{2}$/.test(start)} />
          <Button title="Cancelar" variant="ghost" onPress={() => setCreating(false)} />
        </Glass>
      ) : (
        <Button title="＋ Nuevo calendario" variant="gold" onPress={() => setCreating(true)} />
      )}
    </NightScreen>
  );
}
