import * as Haptics from 'expo-haptics';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { GiftMosaic, type TileState } from '@/components/GiftMosaic';
import { PAPERS, SIZES, layoutFor, type TileSpec } from '@/lib/mosaic';
import { supabase } from '@/lib/supabase';
import { Button, Chip, Glass, NightScreen, c, s } from '@/lib/theme';
import type { Calendar, Gift } from '@/lib/types';

export default function CreatorCalendar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [cal, setCal] = useState<Calendar | null>(null);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [opens, setOpens] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Guardar cambios de diseño con un pequeño retraso para no escribir en cada toque
  const persist = useCallback((patch: Partial<Calendar>) => {
    setCal((prev) => (prev ? { ...prev, ...patch } : prev));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      supabase.from('calendars').update(patch).eq('id', id).then(({ error }) => { if (error) console.warn(error.message); });
    }, 500);
  }, [id]);
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  const specs = useMemo(() => (cal ? layoutFor(cal) : []), [cal]);
  const byDay = useMemo(() => new Map(gifts.map((g) => [g.day, g])), [gifts]);
  const stateOf = useCallback((day: number): TileState => {
    const g = byDay.get(day);
    if (!g) return 'empty';
    return opens.has(g.id) ? 'opened' : 'filled';
  }, [byDay, opens]);

  if (!cal) return <View style={{ flex: 1, backgroundColor: c.night }} />;

  const sel = selected != null ? specs.find((t) => t.day === selected) : undefined;
  const setManual = (next: TileSpec[]) => persist({ layout_mode: 'manual', layout: next });

  function onTile(day: number) {
    if (!editing) {
      router.push({ pathname: '/creator/gift', params: { calendarId: id, day: String(day) } });
      return;
    }
    Haptics.selectionAsync();
    setSelected(selected === day ? null : day);
  }

  /** Mover un regalo a la posición de otro (los demás se desplazan). */
  function move(from: number, to: number) {
    const next = specs.map((t) => ({ ...t }));
    const a = next.findIndex((t) => t.day === from);
    const b = next.findIndex((t) => t.day === to);
    const [item] = next.splice(a, 1);
    next.splice(b, 0, item);
    setManual(next);
  }

  function sortByDay() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setManual([...specs].sort((a, b) => a.day - b.day));
  }

  function updateSelected(patch: Partial<TileSpec>) {
    if (selected == null) return;
    setManual(specs.map((t) => (t.day === selected ? { ...t, ...patch } : { ...t })));
  }

  return (
    <NightScreen snow={false}>
      <Stack.Screen options={{ title: cal.title }} />
      <View style={st.top}>
        <Glass style={{ flex: 1, minWidth: 260 }}>
          <Text style={s.label}>Código para compartir</Text>
          <Text style={{ fontSize: 34, fontWeight: '800', letterSpacing: 8, color: c.goldLight }}>{cal.share_code}</Text>
          <Text style={s.muted}>{gifts.length} de {cal.days} días con regalo · {opens.size} abiertos</Text>
          <Button title="Compartir código" variant="ghost" onPress={() => Share.share({
            message: `Tienes un calendario de adviento esperándote 🎁 Abre la app Adviento y escribe el código ${cal.share_code}`,
          })} />
        </Glass>

        <Glass style={{ flex: 1, minWidth: 260 }}>
          <Text style={s.label}>Diseño del mosaico</Text>
          <View style={st.row}>
            <Chip label="🎲 Aleatorio" active={cal.layout_mode === 'random' && !editing}
              onPress={() => { persist({ layout_mode: 'random', layout_seed: Math.floor(Math.random() * 1e6) }); setEditing(false); setSelected(null); }} />
            <Chip label="🔢 Por día" onPress={sortByDay} />
            <Chip label={editing ? '✓ Listo' : '✋ Editar'} active={editing}
              onPress={() => { if (!editing && cal.layout_mode !== 'manual') setManual(specs); setEditing(!editing); setSelected(null); }} />
          </View>
          <Text style={s.muted}>
            {editing
              ? sel ? `Día ${sel.day}: elige su tamaño y su papel. Mantén pulsado y arrastra para moverlo.`
                : 'Mantén pulsado un regalo y arrástralo para moverlo. Tócalo para cambiar su tamaño o su papel.'
              : cal.layout_mode === 'random' ? 'Toca «Aleatorio» otra vez para mezclar.' : 'Diseño a mano.'}
          </Text>
          {editing && sel && (
            <>
              <View style={st.row}>
                {SIZES.map((z) => (
                  <Chip key={z.label} label={z.label} active={sel.w === z.w && sel.h === z.h} onPress={() => updateSelected({ w: z.w, h: z.h })} />
                ))}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {PAPERS.map((p, i) => (
                  <Pressable key={p.name} onPress={() => updateSelected({ paper: i })} accessibilityLabel={`Papel ${p.name}`}
                    style={[st.swatch, { backgroundColor: p.base, borderColor: sel.paper === i ? c.goldLight : 'transparent' }]}>
                    <View style={{ width: 8, height: '100%', backgroundColor: p.ribbon }} />
                    <View style={{ position: 'absolute', width: '100%', height: 8, backgroundColor: p.ribbon }} />
                    <View style={[st.swatchDot, { backgroundColor: p.accent }]} />
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
        </Glass>
      </View>

      <GiftMosaic specs={specs} stateOf={stateOf} onPress={onTile} selectedDay={editing ? selected : null}
        draggable={editing} onMove={move} hintOf={(d) => (byDay.has(d) ? 'con regalo' : 'vacío')} />
      {!editing && <Text style={[s.muted, { textAlign: 'center' }]}>Toca un regalo para añadir o editar su contenido.</Text>}
    </NightScreen>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 46, height: 46, borderRadius: 8, borderWidth: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  swatchDot: { position: 'absolute', top: 6, left: 6, width: 8, height: 8, borderRadius: 4 },
});
