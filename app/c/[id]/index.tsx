import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftMosaic, type TileState } from '@/components/GiftMosaic';
import { Backdrop, Snowfall } from '@/components/Scene';
import { layoutFor } from '@/lib/mosaic';
import { scheduleDailyReminders } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';
import { Countdown } from '@/components/Countdown';
import { MAX_W, c, font } from '@/lib/theme';
import type { Calendar, CalendarDay } from '@/lib/types';

function whenText(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  const h = Math.ceil(ms / 3_600_000);
  if (h <= 24) return `se abre en ${h} ${h === 1 ? 'hora' : 'horas'}`;
  const d = Math.ceil(h / 24);
  return `se abre en ${d} días`;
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
    if (calData && dayData) scheduleDailyReminders(id, calData.title, dayData as CalendarDay[]).catch(() => {});
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const specs = useMemo(() => (cal ? layoutFor(cal) : []), [cal]);
  const byDay = useMemo(() => new Map(days.map((d) => [d.day, d])), [days]);
  const stateOf = useCallback((day: number): TileState => {
    const d = byDay.get(day);
    if (!d || !d.unlocked) return 'locked';
    return d.opened ? 'opened' : 'ready';
  }, [byDay]);

  const ready = days.filter((d) => d.unlocked && d.has_gift && !d.opened).length;
  const next = days.find((d) => !d.unlocked);

  function open(day: number) {
    const d = byDay.get(day);
    if (!d) return;
    if (!d.unlocked) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setToast(`El día ${day} ${whenText(d.unlocks_at)}. ¡Paciencia! 🎄`);
      return;
    }
    if (!d.has_gift) return setToast(`El día ${day} todavía no tiene regalo.`);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push({ pathname: '/c/[id]/[day]', params: { id, day: String(day) } });
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.night }}>
      <Backdrop />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 18, width: '100%', maxWidth: MAX_W, alignSelf: 'center' }}
          refreshControl={<RefreshControl tintColor={c.goldLight} refreshing={refreshing}
            onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
          <View style={{ alignItems: 'center', marginTop: 8 }}>
            <Text style={{ fontFamily: font.display, fontSize: 40, color: c.goldLight, textAlign: 'center',
              textShadowColor: 'rgba(242,198,109,0.55)', textShadowRadius: 14 }}>
              {cal?.title ?? ' '}
            </Text>
            {!!cal?.recipient_name && (
              <Text style={{ fontFamily: font.displayRegular, fontSize: 22, color: c.snow, opacity: 0.85 }}>Para {cal.recipient_name}</Text>
            )}
            {ready > 0 && (
              <Text style={{ color: c.goldLight, marginTop: 6, fontSize: 16, fontWeight: '600' }}>
                Tienes {ready} {ready === 1 ? 'regalo listo' : 'regalos listos'} para abrir ✨
              </Text>
            )}
          </View>
          {next ? (
            <Countdown target={next.unlocks_at} label={`El día ${next.day} se abre en`} onDone={load} />
          ) : days.length > 0 && ready === 0 ? (
            <Text style={{ color: c.snow, textAlign: 'center', fontSize: 16 }}>¡Feliz Navidad! 🎄</Text>
          ) : null}
          <GiftMosaic specs={specs} stateOf={stateOf} onPress={open}
            hintOf={(d) => ({ locked: 'bloqueado', ready: 'listo para abrir', opened: 'abierto', empty: '', filled: '' })[stateOf(d)]} />
        </ScrollView>
      </SafeAreaView>
      <Snowfall />
      {!!toast && (
        <Animated.View entering={FadeInDown} exiting={FadeOutDown} pointerEvents="none"
          style={{ position: 'absolute', bottom: 40, alignSelf: 'center', width: '90%', maxWidth: 480, padding: 14, borderRadius: 16,
            backgroundColor: 'rgba(10,30,22,0.92)', borderWidth: 1, borderColor: c.glassLine }}>
          <Text style={{ color: c.snow, textAlign: 'center', fontSize: 15 }} accessibilityLiveRegion="polite">{toast}</Text>
        </Animated.View>
      )}
    </View>
  );
}
