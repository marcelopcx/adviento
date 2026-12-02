import { Canvas, Fill, Group, Points, Shader, useClock, vec } from '@shopify/react-native-skia';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { GUST_PEAK_MS, snowGust } from '@/components/Scene';
import { recipientOpenedDays } from '@/lib/preview';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, FadeIn, interpolateColor, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GiftSk } from '@/components/GiftMosaic';
import { Icon, MusicIcon } from '@/components/Icon';
import { GiftView } from '@/components/GiftView';
import { GiftSkeleton } from '@/components/Skeleton';
import { playOnce } from '@/lib/audio';
import { useSeamlessLoop } from '@/lib/useSeamlessLoop';
import { layoutFor } from '@/lib/mosaic';
import { setLastTheme, useLastTheme } from '@/lib/lastTheme';
import { seasonOfTheme } from '@/lib/seasons';
import { ThemeContext, themeOf, type Theme } from '@/lib/themes';
import { burstShader } from '@/lib/shaders';
import { signedUrl, supabase } from '@/lib/supabase';
import { c, s } from '@/lib/theme';
import type { Calendar, Gift } from '@/lib/types';

type Phase = 'loading' | 'missing' | 'closed' | 'opening' | 'open';

// Momentos de la animación (ms), alineados con el sonido: redoble → arpegio (tapa) → acorde (tarjeta)
const T_POP = 1050;
const T_CARD = 1300;
const T_MUSIC = 2600;
export default function OpenGift() {
  const { id, day, preview } = useLocalSearchParams<{ id: string; day: string; preview?: string }>();
  const isPreview = preview === '1';
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [gift, setGift] = useState<Gift | null>(null);
  const [paper, setPaper] = useState(0);
  const [shape, setShape] = useState<'heart' | undefined>();
  const [themeState, setTheme] = useState<Theme | null>(null);
  const last = useLastTheme();
  const theme = themeState ?? last;
  // Las partículas y el fondo globales toman la temporada de este calendario (también al entrar directo a un regalo)
  useEffect(() => { if (themeState) setLastTheme(themeState.id); }, [themeState]);
  // Del negro neutro al color del tema con una transición suave (vista y lienzo de Skia)
  const themeMix = useSharedValue(0);
  useEffect(() => { if (themeState) themeMix.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.quad) }); }, [themeState, themeMix]);
  const deepColor = theme.deep;
  const [startColor] = useState(last.deep);
  const bgColor = useDerivedValue(() => interpolateColor(themeMix.value, [0, 1], [startColor, deepColor]));
  const bgStyle = useAnimatedStyle(() => ({ backgroundColor: bgColor.value }));
  const [stage, setPhase] = useState<Phase>('loading');
  const [muted, setMuted] = useState(false);
  const [seenBefore, setSeenBefore] = useState(false);
  const [dataReady, setDataReady] = useState(false);
  const [mediaUri, setMediaUri] = useState<string | undefined>();

  // Los sonidos son los de la temporada del calendario (el calendario ya dejó su tema como el último visto)
  const { sounds, fonts: font } = seasonOfTheme(theme.id);
  const sfx = useAudioPlayer(sounds.open);
  const music = useSeamlessLoop(sounds.music, sounds.loopSeconds);
  const sfxStatus = useAudioPlayerStatus(sfx);

  // --- Geometría de la caja vista de frente ---
  const S = Math.min(width * 0.55, 240, height * 0.3);
  const bodyH = S * 0.78;
  const lidW = S * 1.1;
  const lidH = (S * 0.24) / 0.58; // incluye el espacio del moño
  const cx = width / 2;
  const cy = height * 0.48;
  const bodyTop = cy - bodyH / 2 + lidH * 0.35;
  const lidTop = bodyTop - lidH + 6;

  // --- Valores animados ---
  const clock = useClock();
  const live = useSharedValue(0);
  const bob = useSharedValue(0);
  const shake = useSharedValue(0);
  const lid = useSharedValue(0);
  const bodyOut = useSharedValue(0);
  const card = useSharedValue(0);
  const glow = useSharedValue(0.25);
  const burst = useSharedValue(0);
  const flash = useSharedValue(0);
  const leave = useSharedValue(0);
  const rayY = useSharedValue(bodyTop);

  useEffect(() => {
    (async () => {
      const [{ data: g }, { data: cal }] = await Promise.all([
        supabase.from('gifts').select('*').eq('calendar_id', id).eq('day', Number(day)).maybeSingle(),
        supabase.from('calendars').select('*').eq('id', id).single(),
      ]);
      if (cal) {
        const look = layoutFor(cal as Calendar).find((t) => t.day === Number(day));
        setPaper(look?.paper ?? 0);
        setShape(look?.shape);
        setTheme(themeOf((cal as Calendar).theme));
      }
      if (!g) return setPhase('missing');
      setGift(g as Gift);
      const { data: me } = await supabase.auth.getUser();
      const { data: seen } = await supabase.from('gift_opens').select('gift_id').eq('gift_id', g.id).eq('user_id', me.user?.id ?? '').maybeSingle();
      const wasSeen = isPreview ? (await recipientOpenedDays(id)).days.has(Number(day)) : !!seen;
      setSeenBefore(wasSeen);
      // Ya abierto antes: sin ceremonia, la caja ya no está y la tarjeta queda en su sitio
      if (wasSeen) { bodyOut.value = 1; lid.value = 1; card.value = 1; glow.value = 0.55; }
      // Precargar la foto (o la del cupón) para que nada aparezca a medio cargar
      if (g.media_path && (g.kind === 'photo' || g.kind === 'coupon' || g.kind === 'physical')) {
        try {
          const u = await signedUrl(g.media_path);
          await Image.prefetch(u);
          setMediaUri(u);
        } catch { /* si falla, GiftView mostrará el error */ }
      }
      setDataReady(true);
    })();
  }, [id, day, isPreview, bodyOut, card, glow, lid]);

  // Mostrar la caja solo cuando los datos y el sonido de apertura estén listos (máx. 4 s de espera por el sonido)
  const [soundTimeout, setSoundTimeout] = useState(false);
  // El esqueleto solo aparece si la carga tarda; si es rápida no hay parpadeo
  const [showSkel, setShowSkel] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShowSkel(true), 400); return () => clearTimeout(t); }, []);
  useEffect(() => { const t = setTimeout(() => setSoundTimeout(true), 4000); return () => clearTimeout(t); }, []);
  const ready = dataReady && (sfxStatus.isLoaded || soundTimeout);
  // La caja aparece cuando todo está listo
  // Si ya lo abrió antes, se muestra directamente abierto (la animación solo la primera vez)
  const phase: Phase = stage === 'loading' && ready && gift ? (seenBefore ? 'open' : 'closed') : stage;

  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [bob]);

  // --- Música: entra con un fundido suave ---
  const fadeTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const target = gift?.kind === 'audio' || gift?.kind === 'video' ? 0.12 : 0.42;

  function fadeMusic(to: number, ms: number, then?: () => void) {
    if (fadeTimer.current) clearInterval(fadeTimer.current);
    const from = music.getVolume();
    const steps = 30;
    let i = 0;
    fadeTimer.current = setInterval(() => {
      i++;
      music.setVolume(from + (to - from) * (i / steps));
      if (i >= steps) { clearInterval(fadeTimer.current!); fadeTimer.current = null; then?.(); }
    }, ms / steps);
  }

  // Mientras suena el video o el audio del regalo, la música de fondo calla
  const [mediaPlaying, setMediaPlaying] = useState(false);
  const mediaRef = useRef(false);
  useEffect(() => {
    if (mediaRef.current === mediaPlaying) return;
    mediaRef.current = mediaPlaying;
    if (!muted) fadeMusic(mediaPlaying ? 0 : target, mediaPlaying ? 350 : 1500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaPlaying]);

  function startMusic() {
    if (muted) return;
    music.setVolume(0);
    music.start();
    if (!mediaRef.current) fadeMusic(target, 2500);
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    if (next) fadeMusic(0, 400, () => music.stop());
    else { music.setVolume(0); music.start(); if (!mediaRef.current) fadeMusic(target, 1200); }
  }

  // Regalo ya visto: la música entra sola al mostrarlo
  const directOpen = phase === 'open' && stage === 'loading';
  useEffect(() => {
    if (!directOpen) return;
    const t = setTimeout(startMusic, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directOpen]);

  useEffect(() => () => {
    if (fadeTimer.current) clearInterval(fadeTimer.current);
    timers.current.forEach(clearTimeout);
  }, []);

  const later = (ms: number, fn: () => void) => { timers.current.push(setTimeout(fn, ms)); };

  // Al cerrar: la música se desvanece y la pantalla se va con la ráfaga de nieve
  const [leaving, setLeaving] = useState(false);
  // También con el botón atrás de Android o el gesto de volver: primero la ráfaga
  usePreventRemove(!leaving, () => close());

  function close() {
    if (leaving) return;
    setLeaving(true);
    timers.current.forEach(clearTimeout);
    // La tormenta cubre la pantalla y en su pico se vuelve al calendario
    snowGust();
    leave.value = withTiming(1, { duration: GUST_PEAK_MS, easing: Easing.out(Easing.quad) });
    fadeMusic(0, GUST_PEAK_MS, () => { music.stop();
      // Sin historial (recarga o enlace directo): ir al calendario
      if (router.canGoBack()) router.back(); else router.replace({ pathname: '/c/[id]', params: { id, ...(isPreview ? { preview: '1' } : {}) } });
    });
  }

  async function markOpened() {
    if (!gift || seenBefore || isPreview) return;
    await supabase.from('gift_opens').upsert({ gift_id: gift.id }, { onConflict: 'gift_id,user_id', ignoreDuplicates: true });
  }

  function open() {
    if (phase !== 'closed') return;
    setPhase('opening');
    markOpened();
    live.value = 1;
    playOnce(sfx, 0.85);

    // 1) Anticipación: tiembla cada vez más y empieza a brillar
    shake.value = withTiming(1, { duration: T_POP, easing: Easing.in(Easing.quad) });
    glow.value = withTiming(1, { duration: T_POP, easing: Easing.in(Easing.quad) });
    [0, 260, 480, 660, 810, 930].forEach((t, i) =>
      later(t, () => Haptics.impactAsync(i < 3 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium)));

    // 2) La tapa sale disparada y la luz escapa de la caja
    later(T_POP, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
    lid.value = withDelay(T_POP, withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) }));
    burst.value = withDelay(T_POP, withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }));
    flash.value = withDelay(T_POP, withSequence(withTiming(0.35, { duration: 80 }), withTiming(0, { duration: 500 })));
    glow.value = withDelay(T_POP, withSequence(withTiming(1.4, { duration: 200 }), withDelay(900, withTiming(0.55, { duration: 1400 }))));

    // 3) La tarjeta sube desde la caja hasta el centro, y la caja se desvanece
    bodyOut.value = withDelay(T_CARD, withTiming(1, { duration: 550, easing: Easing.in(Easing.quad) }));
    rayY.value = withDelay(T_CARD, withTiming(height * 0.4, { duration: 900, easing: Easing.inOut(Easing.quad) }));
    card.value = withDelay(T_CARD, withSpring(1, { damping: 15, stiffness: 110, mass: 0.9 }));
    // Re-render (habilitar toques en la tarjeta y botón de música) cuando la animación ya terminó
    later(T_CARD + 1100, () => setPhase('open'));
    later(T_CARD + 250, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

    // 4) Música de fondo cuando termina la fanfarria; los rayos dejan de girar
    later(T_MUSIC, startMusic);
    later(T_MUSIC + 1400, () => { live.value = 0; });
  }

  // --- Estilos animados ---
  // Destellos: ~36 partículas que salen disparadas desde la caja (un solo dibujo por fotograma)
  const sparks = useMemo(() => Array.from({ length: 36 }, (_, i) => {
    const r = Math.sin(i * 12.9898) * 43758.5453;
    const h = (n: number) => { const v = Math.sin((i + 1) * n) * 10000; return v - Math.floor(v); };
    return { a: h(1.7) * Math.PI * 2, sp: 0.25 + 0.5 * h(2.3), big: h(3.1) > 0.6, ph: r % 6 };
  }), []);
  const sparkPts = useDerivedValue(() => {
    const t = burst.value;
    const S2 = Math.min(width, height);
    const e = 1 - Math.pow(1 - t, 3);
    return sparks.map((p) => vec(cx + Math.cos(p.a) * p.sp * S2 * e, bodyTop + Math.sin(p.a) * p.sp * S2 * e + 120 * t * t));
  });
  const sparkOpacity = useDerivedValue(() => (burst.value > 0 && burst.value < 1 ? 1 - burst.value : 0.002));
  const sparkHalo = useDerivedValue(() => sparkOpacity.value * 0.25);

  const burstUniforms = useDerivedValue(() => ({
    size: [width, height], center: [cx, rayY.value], time: live.value ? clock.value / 1000 : 0, glow: glow.value, burst: burst.value,
  }));
  const boxStyle = useAnimatedStyle(() => {
    const k = shake.value;
    return {
      opacity: 1 - bodyOut.value,
      transform: [
        { translateY: -5 * bob.value * (1 - k) + 30 * bodyOut.value },
        { rotate: `${Math.sin(k * Math.PI * 14) * 3.5 * k}deg` },
        { scaleX: 1 + 0.035 * Math.sin(k * Math.PI * 20) * k },
        { scaleY: 1 - 0.035 * Math.sin(k * Math.PI * 20) * k },
        { scale: 1 - 0.1 * bodyOut.value },
      ],
    };
  });
  const lidStyle = useAnimatedStyle(() => {
    const k = shake.value, l = lid.value;
    const jiggle = Math.abs(Math.sin(k * Math.PI * 16)) * 7 * k;
    return {
      opacity: 1 - Math.max(0, l - 0.55) / 0.45,
      transform: [
        { translateX: l * S * 0.45 },
        { translateY: -jiggle - l * S * 1.5 },
        { rotate: `${-6 * Math.sin(k * Math.PI * 9) * k + l * 38}deg` },
      ],
    };
  });
  const cardStyle = useAnimatedStyle(() => {
    // En Android la sombra (elevation) la pinta el sistema y no se atenúa con la opacidad:
    // solo existe mientras la tarjeta está del todo visible y se quita en cuanto empieza el cierre.
    const glowOn = card.value > 0.97 && leave.value === 0;
    return {
      opacity: Math.min(1, card.value * 1.6),
      transform: [{ translateY: (bodyTop - height / 2) * (1 - card.value) }, { scale: 0.2 + 0.8 * card.value }],
      elevation: glowOn ? 14 : 0,
      shadowOpacity: glowOn ? 0.5 : 0,
    };
  });
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  const leaveStyle = useAnimatedStyle(() => ({ opacity: 1 - leave.value }));
  const skiaOpacity = useDerivedValue(() => 1 - leave.value);
  const boxSkiaOpacity = useDerivedValue(() => (1 - bodyOut.value) * (1 - leave.value));
  const lidSkiaOpacity = useDerivedValue(() => (1 - Math.max(0, lid.value - 0.55) / 0.45) * (1 - bodyOut.value) * (1 - leave.value));

  return (
    <ThemeContext.Provider value={theme}>
    <Animated.View style={[{ flex: 1 }, bgStyle, leaveStyle]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Canvas style={StyleSheet.absoluteFill}>
          {/* En Android, Skia no hereda la opacidad de la vista: el fundido de salida se hace aquí */}
          <Group opacity={skiaOpacity}>
          <Fill color={bgColor} />
          <Fill><Shader source={burstShader()} uniforms={burstUniforms} /></Fill>
          <Points points={sparkPts} mode="points" color="#F2C66D" opacity={sparkHalo} strokeWidth={14} strokeCap="round" />
          <Points points={sparkPts} mode="points" color="#F2C66D" opacity={sparkOpacity} strokeWidth={7} strokeCap="round" />
          <Points points={sparkPts} mode="points" color="#FFF8E6" opacity={sparkOpacity} strokeWidth={3.5} strokeCap="round" />
          </Group>
        </Canvas>
      </View>

      {phase !== 'loading' && phase !== 'missing' && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, boxStyle]}>
          {shape === 'heart' ? (
            // Un corazón de una sola pieza: tiembla, brilla y se desvanece al abrirse (sin tapa que salte)
            <View style={{ position: 'absolute', left: cx - S * 0.62, top: (lidTop + bodyTop + bodyH) / 2 - S * 0.62, width: S * 1.24, height: S * 1.24 + 14 }}>
              <Canvas style={{ width: S * 1.24, height: S * 1.24 + 14 }}>
                <Group opacity={boxSkiaOpacity}>
                  <GiftSk w={S * 1.24} h={S * 1.24} paper={paper} day={Number(day)} state="ready" mode={0} glow={false} shape="heart" season={seasonOfTheme(theme.id)} />
                </Group>
              </Canvas>
            </View>
          ) : (
            <>
              <View style={{ position: 'absolute', left: cx - S / 2, top: bodyTop, width: S, height: bodyH + 14 }}>
                <Canvas style={{ width: S, height: bodyH + 14 }}>
                  <Group opacity={boxSkiaOpacity}>
                    <GiftSk w={S} h={bodyH} paper={paper} day={Number(day)} state="ready" mode={1} season={seasonOfTheme(theme.id)} />
                  </Group>
                </Canvas>
              </View>
              <Animated.View style={[{ position: 'absolute', left: cx - lidW / 2, top: lidTop, width: lidW, height: lidH }, lidStyle]}>
                <Canvas style={{ width: lidW, height: lidH }}>
                  <Group opacity={lidSkiaOpacity}>
                    <GiftSk w={lidW} h={lidH} paper={paper} day={Number(day)} state="ready" mode={2} shadow={false} season={seasonOfTheme(theme.id)} />
                  </Group>
                </Canvas>
              </Animated.View>
            </>
          )}
        </Animated.View>
      )}

      {phase === 'closed' && (
        <Pressable onPress={open} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={`Abrir el regalo del día ${day}`}>
          <Animated.View entering={FadeIn.delay(300)} style={{ position: 'absolute', top: bodyTop + bodyH + 36, left: 0, right: 0, alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: font.display, fontSize: 36, color: theme.accent }}>Día {day}</Text>
            <Text style={s.muted}>Toca el regalo para abrirlo</Text>
          </Animated.View>
        </Pressable>
      )}

      {phase === 'loading' && showSkel && (
        <GiftSkeleton cx={cx} bodyTop={bodyTop} width={S} bodyH={bodyH} lidTop={lidTop} lidW={lidW} lidH={lidH} />
      )}
      {phase === 'missing' && (
        <Text style={[s.body, { textAlign: 'center', marginTop: height * 0.42, paddingHorizontal: 32 }]}>Este regalo aún no está disponible.</Text>
      )}

      {gift && phase !== 'loading' && (
        // La tarjeta se monta antes de abrir (foto ya decodificada) pero no recibe toques hasta entonces.
        // En Android, ScrollView ignora pointerEvents: por eso va dentro de una View.
        <Animated.View entering={seenBefore ? FadeIn.duration(450) : undefined}
          style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents={phase === 'open' ? 'auto' : 'none'}>
          {/* La tarjeta cabe siempre entre los botones y el borde inferior; si el contenido es largo, se desplaza por dentro */}
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20, paddingTop: insets.top + 66, paddingBottom: insets.bottom + 16 }}>
            <Animated.View style={[s.paper, st.cardGlow, { width: '100%', maxWidth: 520, maxHeight: '100%', flexShrink: 1, alignSelf: 'center', paddingHorizontal: 0, paddingVertical: 12 }, cardStyle]}>
              <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false}
                scrollEnabled={phase === 'open'} bounces={false} overScrollMode="never"
                style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 12 }}>
                <Text style={{ fontFamily: font.display, fontSize: 22, color: c.red, textAlign: 'center' }}>Día {day}</Text>
                <GiftView gift={gift} preloadedUri={mediaUri} onMediaPlaying={setMediaPlaying} />
              </ScrollView>
            </Animated.View>
          </View>
        </Animated.View>
      )}

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFF1CC' }, flashStyle]} />

      <SafeAreaView pointerEvents="box-none" style={st.topBar}>
        <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cerrar" style={st.round}>
          <Icon name="close" size={20} color={c.snow} />
        </Pressable>
        {phase === 'open' && (
          <Pressable onPress={toggleMute} hitSlop={12} accessibilityRole="button"
            accessibilityLabel={muted ? 'Activar música' : 'Silenciar música'} style={st.round}>
            <MusicIcon on={!muted} size={20} color={c.snow} />
          </Pressable>
        )}
      </SafeAreaView>
    </Animated.View>
    </ThemeContext.Provider>
  );
}

const st = StyleSheet.create({
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  roundText: { color: c.snow, fontSize: 18 },
  cardGlow: { shadowColor: '#FFCF6B', shadowRadius: 36, shadowOffset: { width: 0, height: 0 } },
});
