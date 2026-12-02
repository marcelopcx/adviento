import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftMosaic, type TileState } from '@/components/GiftMosaic';
import { EnterContext, GUST_PEAK_MS, useEnterTransition, useStorm, snowGust } from '@/components/Scene';
import { ScreenLayer } from '@/components/ScreenLayer';
import { layoutFor } from '@/lib/mosaic';
import { setLastTheme, useLastTheme } from '@/lib/lastTheme';
import { ThemeContext, themeOf } from '@/lib/themes';
import { scheduleDailyReminders } from '@/lib/notifications';
import { signedUrl, supabase } from '@/lib/supabase';
import { Image } from 'expo-image';
import { CalendarLogo } from '@/components/CalendarLogo';
import { Countdown } from '@/components/Countdown';
import { Icon } from '@/components/Icon';
import { Button, MAX_W, c } from '@/lib/theme';
import { seasonOfTheme } from '@/lib/seasons';
import type { Calendar, CalendarDay } from '@/lib/types';
import { go } from '@/lib/nav';
import { useSession } from '@/lib/useSession';
import { recipientOpenedDays } from '@/lib/preview';
import { markScroll } from '@/lib/scrollGuard';

function whenText(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  const h = Math.ceil(ms / 3_600_000);
  if (h <= 24) return `se abre en ${h} ${h === 1 ? 'hora' : 'horas'}`;
  const d = Math.ceil(h / 24);
  return `se abre en ${d} días`;
}

export default function RecipientCalendar() {
  // `theme` llega al venir de «Mis calendarios»: el fondo se pinta al instante, sin pasar por negro
  const { id, theme: themeParam, preview } = useLocalSearchParams<{ id: string; theme?: string; preview?: string }>();
  // Vista previa del creador: se ve como la persona que usó el código, sin registrar nada
  const isPreview = preview === '1';
  const [joined, setJoined] = useState(0);
  const [cal, setCal] = useState<Calendar | null>(null);
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [toast, setToast] = useState('');
  const [loaded, setLoaded] = useState(false);
  const lastSig = useRef('');
  const logoRef = useRef<string | null | undefined>(undefined);
  const [logoUri, setLogoUri] = useState<string | null>(null);
  // Fondo, nieve, mosaico y textos entran juntos una vez cargado y dibujado
  const { enter } = useEnterTransition(loaded);
  const sceneStyle = useAnimatedStyle(() => ({ opacity: enter.value }));

  const load = useCallback(async () => {
    const [{ data: calData }, { data: dayData }] = await Promise.all([
      supabase.from('calendars').select('*').eq('id', id).single(),
      supabase.rpc('calendar_days', { cal_id: id }),
    ]);
    // Logo: se descarga y decodifica antes de mostrar la pantalla (sin aparecer a medias)
    const logoPath = (calData as Calendar | null)?.logo_path ?? null;
    if (logoPath !== logoRef.current) {
      logoRef.current = logoPath;
      let uri: string | null = null;
      if (logoPath) {
        try { uri = await signedUrl(logoPath); await Image.prefetch(uri); } catch { uri = null; }
      }
      setLogoUri(uri);
    }
    // Solo actualizar si algo cambió: evita redibujar el mosaico al volver de un regalo
    let nextDays = (dayData as CalendarDay[]) ?? [];
    if (isPreview) {
      // «Abierto» según quien recibió el código, no según el creador
      const opened = await recipientOpenedDays(id);
      nextDays = nextDays.map((d) => ({ ...d, opened: opened.days.has(d.day) }));
      setJoined(opened.members);
    }
    const sig = JSON.stringify([calData, nextDays]);
    if (sig !== lastSig.current) {
      lastSig.current = sig;
      setCal(calData as Calendar);
      setDays(nextDays);
      // Reprogramar avisos solo cuando cambian los días (no en cada visita a la pantalla)
      if (!isPreview && calData && dayData) scheduleDailyReminders(id, calData.title, nextDays).catch(() => {});
    }
    setLoaded(true);
  }, [id, isPreview]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const specs = useMemo(() => (cal ? layoutFor(cal) : []), [cal]);
  const last = useLastTheme();
  // Mientras carga: el tema que llega por parámetro o el último visto; al cargar, el del calendario (con transición)
  const theme = cal ? themeOf(cal.theme) : themeParam ? themeOf(themeParam) : last;
  // El fondo global toma el tema de este calendario (con la transición de color)
  useEffect(() => { if (cal) setLastTheme(cal.theme); else if (themeParam) setLastTheme(themeParam); }, [cal, themeParam]);
  // Tormenta de nieve (global) mientras carga
  useStorm(!loaded, 0);
  const byDay = useMemo(() => new Map(days.map((d) => [d.day, d])), [days]);
  const stateOf = useCallback((day: number): TileState => {
    const d = byDay.get(day);
    if (!d || !d.unlocked) return 'locked';
    return d.opened ? 'opened' : 'ready';
  }, [byDay]);

  const ready = days.filter((d) => d.unlocked && d.has_gift && !d.opened).length;
  const next = days.find((d) => !d.unlocked);

  // Al ir a «Mis calendarios», el calendario vuelve arriba (oculto bajo la ventisca),
  // así al regresar siempre se empieza desde el inicio
  const navigation = useNavigation();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { isCreator } = useSession();
  function toMine() {
    // Con cuenta, «mis calendarios» es el panel; si venimos de él, basta con volver
    const state = navigation.getState();
    const prev = state && state.index > 0 ? state.routes[state.index - 1] : undefined;
    if (isCreator && prev?.name === 'creator/index') { snowGust(); setTimeout(() => router.back(), GUST_PEAK_MS); }
    else go.push(isCreator ? '/creator' : '/mine');
    setTimeout(() => scrollRef.current?.scrollTo({ y: 0, animated: false }), GUST_PEAK_MS + 60);
  }

  // En la vista previa, volver (botón, gesto o atrás) usa la misma transición de nieve que el resto
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(isPreview && !leaving, ({ data }) => {
    setLeaving(true);
    snowGust();
    setTimeout(() => navigation.dispatch(data.action), GUST_PEAK_MS);
  });

  function open(day: number) {
    const d = byDay.get(day);
    if (!d) return;
    if (!d.unlocked) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setToast(`El día ${day} ${whenText(d.unlocks_at)}. ¡Paciencia!`);
      return;
    }
    if (!d.has_gift) return setToast(`El día ${day} todavía no tiene regalo.`);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    go.push({ pathname: '/c/[id]/[day]', params: { id, day: String(day), ...(isPreview ? { preview: '1' } : {}) } });
  }


  return (
    <ThemeContext.Provider value={theme}>
    <EnterContext.Provider value={enter}>
    <ScreenLayer>
      {/* Fondo y calendario entran juntos cuando ya está cargado */}
      {loaded && (
      <Animated.View style={[{ flex: 1 }, sceneStyle]}>
      <View style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView ref={scrollRef} onScroll={markScroll} scrollEventThrottle={32} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never" contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 18, width: '100%', maxWidth: MAX_W, alignSelf: 'center' }}>
          {isPreview && (
            <View style={{ alignSelf: 'center', borderWidth: 1, borderColor: c.glassLine, backgroundColor: c.glass, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 14 }}>
              <Text style={{ color: c.goldLight, fontSize: 13, fontWeight: '600' }} numberOfLines={1} adjustsFontSizeToFit>
                Vista previa · {joined === 0 ? 'nadie ha entrado' : `${days.filter((d) => d.opened).length} abiertos`}
              </Text>
            </View>
          )}
          <View style={{ alignItems: 'center', marginTop: 8 }}>
            {logoUri && <CalendarLogo uri={logoUri} />}
            <Text style={{ fontFamily: seasonOfTheme(theme.id).fonts.display, fontSize: 40, color: theme.accent, textAlign: 'center',
              textShadowColor: theme.accent + '8C', textShadowRadius: 14 }}>
              {cal?.title ?? ' '}
            </Text>
            {!!cal?.recipient_name && (
              <Text style={{ fontFamily: seasonOfTheme(theme.id).fonts.regular, fontSize: 22, color: c.snow, opacity: 0.85 }}>Para {cal.recipient_name}</Text>
            )}
            {ready > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                <Icon name="sparkle" size={20} />
                <Text style={{ color: c.goldLight, fontSize: 16, fontWeight: '600' }}>
                  Tienes {ready} {ready === 1 ? 'regalo listo' : 'regalos listos'} para abrir
                </Text>
              </View>
            )}
          </View>
          {next ? (
            <Countdown target={next.unlocks_at} label={`El día ${next.day} se abre en`} onDone={load} />
          ) : days.length > 0 && ready === 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Icon name="gift" size={22} />
              <Text style={{ color: c.snow, fontSize: 16 }}>¡Ya se abrieron todos los días!</Text>
            </View>
          ) : null}
          <GiftMosaic specs={specs} stateOf={stateOf} onPress={open}
            hintOf={(d) => ({ locked: 'bloqueado', ready: 'listo para abrir', opened: 'abierto', empty: '', filled: '' })[stateOf(d)]} />
          {/* Al final de todos los regalos: volver para elegir otro calendario */}
          {<Button title={isPreview ? 'Volver al panel' : 'Ver mis calendarios'} icon="gift" variant="ghost"
            onPress={isPreview ? () => go.back() : toMine}
            style={{ marginTop: 8, alignSelf: 'center', paddingHorizontal: 28 }} />}
        </ScrollView>
      </SafeAreaView>
      </View>
      </Animated.View>
      )}

      {!!toast && (
        <Animated.View entering={FadeInDown} exiting={FadeOutDown} pointerEvents="none"
          style={{ position: 'absolute', bottom: 40, alignSelf: 'center', width: '90%', maxWidth: 480, padding: 14, borderRadius: 16,
            backgroundColor: 'rgba(10,30,22,0.92)', borderWidth: 1, borderColor: c.glassLine }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Icon name="lock" size={18} />
            <Text style={{ color: c.snow, textAlign: 'center', fontSize: 15, flexShrink: 1 }} accessibilityLiveRegion="polite">{toast}</Text>
          </View>
        </Animated.View>
      )}
    </ScreenLayer>
    </EnterContext.Provider>
    </ThemeContext.Provider>
  );
}
