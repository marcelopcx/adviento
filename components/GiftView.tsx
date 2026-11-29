import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { signedUrl } from '@/lib/supabase';
import { Button, c, font, s } from '@/lib/theme';
import type { Gift } from '@/lib/types';

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={{ width: '100%', maxHeight: 600, aspectRatio: 9 / 16, borderRadius: 16, alignSelf: 'center' }} nativeControls contentFit="contain" />;
}

function Audio({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  return (
    <View style={{ backgroundColor: '#F3E7CC', borderRadius: 16, padding: 16, alignItems: 'center', gap: 12 }}>
      <Text style={{ fontSize: 48 }}>🎧</Text>
      <Button title={status.playing ? 'Pausar' : 'Escuchar'} onPress={() => {
        if (status.playing) player.pause();
        else { if (status.didJustFinish || status.currentTime >= status.duration) player.seekTo(0); player.play(); }
      }} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

/** Foto que se mueve sutilmente: acercamiento lento (Ken Burns) y una leve inclinación en 3D. */
function DriftingPhoto({ uri, onError }: { uri: string; onError: (e: string) => void }) {
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  useEffect(() => {
    a.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true);
    b.value = withRepeat(withTiming(1, { duration: 6300, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [a, b]);
  const card = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { rotateX: `${(b.value - 0.5) * 5}deg` },
      { rotateY: `${(0.5 - a.value) * 7}deg` },
      { translateY: (b.value - 0.5) * 6 },
    ],
  }));
  const img = useAnimatedStyle(() => ({
    transform: [{ scale: 1.08 + 0.1 * a.value }, { translateX: -10 + 20 * a.value }, { translateY: 8 - 16 * b.value }],
  }));
  return (
    <Animated.View style={[st.photoCard, card]}>
      <Animated.View style={[StyleSheet.absoluteFill, img]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" onError={(e) => onError(e.error)} />
      </Animated.View>
    </Animated.View>
  );
}

/** Cupón con aspecto de boleto dorado. */
function Coupon({ text, uri, onError }: { text: string | null; uri?: string; onError: (e: string) => void }) {
  return (
    <View style={st.ticket}>
      {uri && <DriftingPhoto uri={uri} onError={onError} />}
      <View style={st.perforation}>
        <View style={[st.notch, { left: -12 }]} />
        <View style={st.dashes} />
        <View style={[st.notch, { right: -12 }]} />
      </View>
      <View style={{ alignItems: 'center', gap: 4, paddingVertical: 6 }}>
        <Text style={s.paperLabel}>Vale por</Text>
        <Text style={{ fontFamily: font.display, fontSize: 30, color: '#7A1C12', textAlign: 'center', lineHeight: 36 }}>{text || '…'}</Text>
      </View>
    </View>
  );
}

/** Muestra el contenido de un regalo. `localUri` permite previsualizar antes de subir. */
export function GiftView({ gift, localUri }: { gift: Pick<Gift, 'kind' | 'title' | 'message' | 'media_path' | 'coupon_code'>; localUri?: string }) {
  const [remote, setRemote] = useState<{ path: string; uri?: string; err?: string } | null>(null);
  const [imgErr, setImgErr] = useState('');
  const path = gift.media_path;

  useEffect(() => {
    if (!path || localUri) return;
    let alive = true;
    signedUrl(path)
      .then((u) => { if (alive) setRemote({ path, uri: u }); })
      .catch((e) => { if (alive) setRemote({ path, err: String(e?.message ?? e) }); });
    return () => { alive = false; };
  }, [path, localUri]);

  const current = remote && remote.path === path ? remote : null;
  const uri = localUri ?? current?.uri;
  const err = imgErr || current?.err || '';
  const setErr = setImgErr;

  const needsMedia = gift.kind === 'photo' || gift.kind === 'video' || gift.kind === 'audio';

  return (
    <View style={{ gap: 16 }}>
      {!!gift.title && <Text style={{ fontFamily: font.display, fontSize: 34, color: c.ink, textAlign: 'center', lineHeight: 40 }}>{gift.title}</Text>}
      {(needsMedia || gift.kind === 'coupon') && !uri && gift.media_path && !err && <ActivityIndicator color={c.red} />}
      {!!err && <Text style={{ color: c.red }}>No se pudo cargar el archivo: {err}</Text>}
      {needsMedia && !uri && !gift.media_path && !localUri && <Text style={s.paperMuted}>Este regalo no tiene archivo guardado.</Text>}
      {gift.kind === 'photo' && uri && (
        <Image source={{ uri }} style={{ width: '100%', maxHeight: 560, aspectRatio: 3 / 4, borderRadius: 16, alignSelf: 'center' }} contentFit="cover" onError={(e) => setErr(e.error)} />
      )}
      {gift.kind === 'video' && uri && <Video uri={uri} />}
      {gift.kind === 'audio' && uri && <Audio uri={uri} />}
      {gift.kind === 'coupon' && <Coupon text={gift.coupon_code} uri={uri} onError={setErr} />}
      {!!gift.message && <Text style={s.paperBody}>{gift.message}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  ticket: {
    backgroundColor: '#FFF3D1', borderRadius: 18, padding: 14, gap: 12, borderWidth: 2, borderColor: '#D9A93F',
    shadowColor: '#8A5A00', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5,
  },
  photoCard: {
    width: '100%', aspectRatio: 4 / 3, borderRadius: 12, overflow: 'hidden', backgroundColor: '#E8D9B5',
    borderWidth: 4, borderColor: '#fff',
  },
  perforation: { height: 16, justifyContent: 'center', marginHorizontal: -14 },
  dashes: { marginHorizontal: 20, borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#D9A93F' },
  notch: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: '#FBF4E4', top: -4, borderWidth: 2, borderColor: '#D9A93F' },
});
