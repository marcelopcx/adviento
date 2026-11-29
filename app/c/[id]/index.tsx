import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DayGrid, type Cell } from '@/components/DayGrid';
import { supabase } from '@/lib/supabase';
import { c, s } from '@/lib/theme';
import type { Calendar, CalendarDay } from '@/lib/types';

function whenText(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  const h = Math.ceil(ms / 3_600_000);
  if (h <= 24) return `Se abre en ${h} ${h === 1 ? 'hora' : 'horas'}`;
  const d = Math.ceil(h / 24);
  return `Se abre en ${d} días`;
}

export default function RecipientCalendar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [cal, setCal] = useState<Calendar | null>(null);
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [toast, setToast] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [{ data: calData }, { data: dayData }] = await Promise.all([
      supabase.from('calendars').select('*').eq('id', id).single(),
      supabase.rpc('calendar_days', { cal_id: id }),
    ]);
    setCal(calData as Calendar);
    setDays((dayData as CalendarDay[]) ?? []);
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const cells: Cell[] = days.map((d) => ({
    day: d.day,
    state: !d.unlocked ? 'locked' : d.opened ? 'opened' : 'ready',
    hint: !d.unlocked ? 'bloqueado' : d.opened ? 'abierto' : 'listo para abrir',
  }));

  function open(day: number) {
    const d = days.find((x) => x.day === day)!;
    if (!d.unlocked) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setToast(`Día ${day}: ${whenText(d.unlocks_at)}. ¡Paciencia! 🎄`);
      return;
    }
    if (!d.has_gift) return setToast(`El día ${day} no tiene regalo todavía.`);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push({ pathname: '/c/[id]/[day]', params: { id, day: String(day) } });
  }

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.pad}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <Text style={[s.h1, { textAlign: 'center', marginTop: 8 }]}>{cal?.title ?? ' '}</Text>
        {!!cal?.recipient_name && <Text style={[s.body, { textAlign: 'center', color: c.muted }]}>Para {cal.recipient_name}</Text>}
        <DayGrid cells={cells} onPress={open} />
        {!!toast && <Text style={[s.body, { textAlign: 'center', color: c.muted }]} accessibilityLiveRegion="polite">{toast}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}
