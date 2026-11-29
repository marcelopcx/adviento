import { Canvas, Fill, Shader, useClock } from '@shopify/react-native-skia';
import { useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, FadeIn, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftSk } from '@/components/GiftMosaic';
import { GiftView } from '@/components/GiftView';
import { Snowfall } from '@/components/Scene';
import { playLoop, playOnce, setVolume } from '@/lib/audio';
import { layoutFor } from '@/lib/mosaic';
import { burstShader } from '@/lib/shaders';
import { supabase } from '@/lib/supabase';
import { c, font, s } from '@/lib/theme';
import type { Calendar, Gift } from '@/lib/types';

type Phase = 'loading' | 'missing' | 'closed' | 'opening' | 'open';

// Momentos de la animación (ms), alineados con el sonido: redoble → arpegio (tapa) → acorde (tarjeta)
const T_POP = 1050;
const T_CARD = 1300;
const T_MUSIC = 2600;

export default function OpenGift() {
  const { id, day } = useLocalSearchParams<{ id: string; day: string }>();
  const { width, height } = useWindowDimensions();
  const [gift, setGift] = useState<Gift | null>(null);
  const [paper, setPaper] = useState(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const [muted, setMuted] = useState(false);
  const [seenBefore, setSeenBefore] = useState(false);

  const sfx = useAudioPlayer(require('@/assets/sounds/open.m4a'));
  const music = useAudioPlayer(require('@/assets/sounds/music.wav'));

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
  const rayY = useSharedValue(bodyTop);

  useEffect(() => {
    (async () => {
      const [{ data: g }, { data: cal }] = await Promise.all([
        supabase.from('gifts').select('*').eq('calendar_id', id).eq('day', Number(day)).maybeSingle(),
        supabase.from('calendars').select('*').eq('id', id).single(),
      ]);
      if (cal) setPaper(layoutFor(cal as Calendar).find((t) => t.day === Number(day))?.paper ?? 0);
      if (!g) return setPhase('missing');
      setGift(g as Gift);
      const { data: me } = await supabase.auth.getUser();
      const { data: seen } = await supabase.from('gift_opens').select('gift_id').eq('gift_id', g.id).eq('user_id', me.user?.id ?? '').maybeSingle();
      setSeenBefore(!!seen);
      setPhase('closed');
    })();
  }, [id, day]);

  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [bob]);

  // --- Música: entra con un fundido suave ---
  const fadeTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const target = gift?.kind === 'audio' || gift?.kind === 'video' ? 0.12 : 0.42;

  function fadeMusic(to: number, ms: number, then?: () => void) {
    if (fadeTimer.current) clearInterval(fadeTimer.current);
    const from = music.volume;
    const steps = 30;
    let i = 0;
    fadeTimer.current = setInterval(() => {
      i++;
      setVolume(music, from + (to - from) * (i / steps));
      if (i >= steps) { clearInterval(fadeTimer.current!); fadeTimer.current = null; then?.(); }
    }, ms / steps);
  }

  function startMusic() {
    if (muted) return;
    playLoop(music, 0);
    fadeMusic(target, 2500);
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    if (next) fadeMusic(0, 400, () => music.pause());
    else { playLoop(music, 0); fadeMusic(target, 1200); }
  }

  useEffect(() => () => {
    if (fadeTimer.current) clearInterval(fadeTimer.current);
    timers.current.forEach(clearTimeout);
  }, []);

  const later = (ms: number, fn: () => void) => { timers.current.push(setTimeout(fn, ms)); };

  async function markOpened() {
    if (!gift || seenBefore) return;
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
    later(T_CARD, () => {
      setPhase('open');
      card.value = withSpring(1, { damping: 15, stiffness: 110, mass: 0.9 });
    });
    later(T_CARD + 250, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

    // 4) Música de fondo cuando termina la fanfarria; los rayos dejan de girar
    later(T_MUSIC, startMusic);
    later(T_MUSIC + 1400, () => { live.value = 0; });
  }

  // --- Estilos animados ---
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
  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, card.value * 1.6),
    transform: [{ translateY: (bodyTop - height / 2) * (1 - card.value) }, { scale: 0.2 + 0.8 * card.value }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  return (
    <View style={{ flex: 1, backgroundColor: '#03100A' }}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill color="#03100A" />
          <Fill><Shader source={burstShader()} uniforms={burstUniforms} /></Fill>
        </Canvas>
      </View>
      <Snowfall density={0.7} />

      {phase !== 'loading' && phase !== 'missing' && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, boxStyle]}>
          <View style={{ position: 'absolute', left: cx - S / 2, top: bodyTop, width: S, height: bodyH + 14 }}>
            <Canvas style={{ width: S, height: bodyH + 14 }}>
              <GiftSk w={S} h={bodyH} paper={paper} day={Number(day)} mode={1} />
            </Canvas>
          </View>
          <Animated.View style={[{ position: 'absolute', left: cx - lidW / 2, top: lidTop, width: lidW, height: lidH }, lidStyle]}>
            <Canvas style={{ width: lidW, height: lidH }}>
              <GiftSk w={lidW} h={lidH} paper={paper} day={Number(day)} mode={2} shadow={false} />
            </Canvas>
          </Animated.View>
        </Animated.View>
      )}

      {phase === 'closed' && (
        <Pressable onPress={open} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={`Abrir el regalo del día ${day}`}>
          <Animated.View entering={FadeIn.delay(300)} style={{ position: 'absolute', top: bodyTop + bodyH + 36, left: 0, right: 0, alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: font.display, fontSize: 36, color: c.goldLight }}>Día {day}</Text>
            <Text style={s.muted}>{seenBefore ? 'Toca el regalo para abrirlo otra vez' : 'Toca el regalo para abrirlo'}</Text>
          </Animated.View>
        </Pressable>
      )}

      {phase === 'loading' && <ActivityIndicator color={c.goldLight} style={{ marginTop: height * 0.45 }} />}
      {phase === 'missing' && (
        <Text style={[s.body, { textAlign: 'center', marginTop: height * 0.42, paddingHorizontal: 32 }]}>Este regalo aún no está disponible.</Text>
      )}

      {phase === 'open' && gift && (
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20, paddingTop: 84, paddingBottom: 40 }}>
          <Animated.View style={[s.paper, st.cardGlow, { width: '100%', maxWidth: 520, alignSelf: 'center' }, cardStyle]}>
            <Text style={{ fontFamily: font.display, fontSize: 22, color: c.red, textAlign: 'center' }}>Día {day}</Text>
            <GiftView gift={gift} />
          </Animated.View>
        </ScrollView>
      )}

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFF1CC' }, flashStyle]} />

      <SafeAreaView pointerEvents="box-none" style={st.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cerrar" style={st.round}>
          <Text style={st.roundText}>✕</Text>
        </Pressable>
        {phase === 'open' && (
          <Pressable onPress={toggleMute} hitSlop={12} accessibilityRole="button"
            accessibilityLabel={muted ? 'Activar música' : 'Silenciar música'} style={st.round}>
            <Text style={st.roundText}>{muted ? '🔇' : '🎵'}</Text>
          </Pressable>
        )}
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  roundText: { color: c.snow, fontSize: 18 },
  cardGlow: { shadowColor: '#FFCF6B', shadowOpacity: 0.5, shadowRadius: 36, shadowOffset: { width: 0, height: 0 }, elevation: 14 },
});
