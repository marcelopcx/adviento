import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useFrameCallback, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { claimCoupon } from '@/lib/claim';
import { downloadGiftMedia } from '@/lib/download';
import { signedUrl } from '@/lib/supabase';
import { c, s } from '@/lib/theme';
import { useFont, useSeason } from '@/lib/themes';
import { WaxSeal } from '@/components/WaxSeal';
import type { Gift } from '@/lib/types';

/**
 * Postal pegada en la tarjeta: marco blanco, leve inclinación y dos tiras de cinta adhesiva.
 * El contenido conserva su proporción real (sin bandas negras ni márgenes vacíos).
 */
function Postcard({ aspect, tilt = -1.4, maxHeight = 420, children }: { aspect: number; tilt?: number; maxHeight?: number; children: React.ReactNode }) {
  // El alto nunca pasa de `maxHeight` (más bajo cuando debajo hay un texto largo)
  const maxWidth = Math.round(maxHeight * aspect) + 20;
  return (
    <View style={{ alignItems: 'center', paddingTop: 18, paddingBottom: 6 }}>
      <View style={[st.postcard, { maxWidth, transform: [{ rotate: `${tilt}deg` }] }]}>
        <View style={{ width: '100%', aspectRatio: aspect, overflow: 'hidden', backgroundColor: '#E9E1CF' }}>{children}</View>
        <View style={[st.tape, { left: -18, transform: [{ rotate: '-38deg' }] }]} />
        <View style={[st.tape, { right: -18, transform: [{ rotate: '38deg' }] }]} />
      </View>
    </View>
  );
}

function Photo({ uri, onError, compact }: { uri: string; onError: (e: string) => void; compact?: boolean }) {
  const [aspect, setAspect] = useState(4 / 3);
  return (
    <Postcard aspect={aspect} maxHeight={compact ? 260 : 420}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover"
        onLoad={(e) => { const { width, height } = e.source; if (width && height) setAspect(width / height); }}
        onError={(e) => onError(e.error)} />
    </Postcard>
  );
}

function Video({ uri, onPlaying }: { uri: string; onPlaying?: (playing: boolean) => void }) {
  const player = useVideoPlayer(uri);
  useEffect(() => {
    const sub = player.addListener('playingChange', ({ isPlaying }) => onPlaying?.(isPlaying));
    return () => { sub.remove(); onPlaying?.(false); };
  }, [player, onPlaying]);
  const [aspect, setAspect] = useState(16 / 9);
  useEffect(() => {
    const apply = (w?: number, h?: number) => { if (w && h) setAspect(w / h); };
    const t = player.videoTrack?.size;
    apply(t?.width, t?.height);
    const a = player.addListener('videoTrackChange', ({ videoTrack }) => apply(videoTrack?.size.width, videoTrack?.size.height));
    const b = player.addListener('sourceLoad', ({ availableVideoTracks }) => {
      const s0 = availableVideoTracks?.[0]?.size; apply(s0?.width, s0?.height);
    });
    return () => { a.remove(); b.remove(); };
  }, [player]);
  return (
    <Postcard aspect={aspect} tilt={0}>
      {/* Ancho y alto explícitos: en la web un <video> no se estira solo con top/left/right/bottom */}
      <VideoView player={player} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} nativeControls contentFit="contain"
        surfaceType="textureView" />
    </Postcard>
  );
}

/** Un carrete del casete: gira mientras suena y la cinta enrollada crece o se vacía. */
function Reel({ rot, tape }: { rot: SharedValue<number>; tape: number }) {
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  const d = 34 + 22 * tape; // diámetro de la cinta enrollada
  return (
    <View style={st.reelSlot}>
      <View style={{ position: 'absolute', width: d, height: d, borderRadius: d / 2, backgroundColor: '#5A3A22' }} />
      <Animated.View style={[st.reel, spin]}>
        {[0, 60, 120].map((r) => <View key={r} style={[st.spoke, { transform: [{ rotate: `${r}deg` }] }]} />)}
        <View style={st.hub} />
      </Animated.View>
    </View>
  );
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Audio con forma de casete: los carretes giran al reproducir y la cinta pasa de un lado a otro. */
function Audio({ uri, title, onPlaying }: { uri: string; title: string | null; onPlaying?: (playing: boolean) => void }) {
  const font = useFont();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  useEffect(() => {
    if (!status.playing) return;
    onPlaying?.(true);
    return () => onPlaying?.(false);
  }, [status.playing, onPlaying]);
  const rot = useSharedValue(0);
  const playing = useSharedValue(0);
  useEffect(() => { playing.value = status.playing ? 1 : 0; }, [status.playing, playing]);
  useFrameCallback((f) => { if (playing.value) rot.value = (rot.value + (f.timeSincePreviousFrame ?? 16) * 0.2) % 360; });
  const dur = status.duration || 0;
  const p = dur ? Math.min(1, status.currentTime / dur) : 0;
  function toggle() {
    if (status.playing) player.pause();
    else { if (status.didJustFinish || (dur && status.currentTime >= dur)) player.seekTo(0); player.play(); }
  }
  return (
    <View style={{ alignItems: 'center', gap: 14, paddingTop: 4 }}>
      <View style={[st.cassette, { transform: [{ rotate: '-1deg' }] }]}>
        <View style={st.screw} /><View style={[st.screw, { right: 8, left: undefined }]} />
        <View style={st.label}>
          <View style={st.labelStripe} />
          <Text numberOfLines={1} style={{ fontFamily: font.display, fontSize: 20, color: '#3A2210', paddingHorizontal: 12 }}>
            {title || 'Para ti'}
          </Text>
          <View style={st.window}>
            <Reel rot={rot} tape={1 - p} />
            <View style={st.tapeLine} />
            <Reel rot={rot} tape={p} />
          </View>
          <Text style={st.side}>A</Text>
        </View>
        <View style={st.bottomPlate}>
          {[0, 1, 2, 3].map((i) => <View key={i} style={st.plateHole} />)}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' }}>
        <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={status.playing ? 'Pausar' : 'Reproducir'}
          style={({ pressed }) => [st.playBtn, pressed && { transform: [{ scale: 0.94 }] }]}>
          {status.playing
            ? <View style={{ flexDirection: 'row', gap: 5 }}><View style={st.bar} /><View style={st.bar} /></View>
            : <View style={st.triangle} />}
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={st.track}><View style={[st.trackFill, { width: `${p * 100}%` }]} /></View>
          <Text style={{ fontSize: 13, color: c.muted }}>{fmt(status.currentTime || 0)} / {fmt(dur)}</Text>
        </View>
      </View>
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
  const font = useFont();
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
/** Regalo físico: etiqueta de papel kraft con cordel, foto que se mueve suavemente y dónde encontrarlo. */
function PhysicalGift({ what, hint, uri, onError }: { what: string | null; hint: string | null; uri?: string; onError: (e: string) => void }) {
  const font = useFont();
  return (
    <View style={st.tagWrap}>
      <View style={st.string} />
      <View style={st.tag}>
        <View style={st.tagHole} />
        {uri && <DriftingPhoto uri={uri} onError={onError} />}
        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text style={st.tagLabel}>Tu regalo</Text>
          <Text style={{ fontFamily: font.display, fontSize: 30, color: '#4A2C14', textAlign: 'center', lineHeight: 36 }}>{what || '…'}</Text>
        </View>
        {!!hint && (
          <View style={st.hintBox}>
            <Icon name="gift" size={22} color="#7A1C12" />
            <View style={{ flex: 1 }}>
              <Text style={st.tagLabel}>Dónde encontrarlo</Text>
              <Text style={{ fontSize: 17, color: '#3A2210', lineHeight: 24 }}>{hint}</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

/** Etiqueta de papel kraft, como las del regalo: invita a quedarse con el recuerdo. */
function DownloadButton({ path, title, uri, kind }: { path: string; title: string | null; uri: string; kind: 'photo' | 'video' | 'audio' }) {
  const font = useFont();
  const seal = useSeason().gift.seal || '#B3261E';
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const pop = useSharedValue(1);
  useEffect(() => {
    if (state === 'done') pop.value = withSequence(withTiming(1.08, { duration: 120 }), withSpring(1, { damping: 5, stiffness: 200 }));
  }, [state, pop]);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ rotate: '-1.5deg' }, { scale: pop.value }] }));
  const what = kind === 'photo' ? 'esta foto' : kind === 'video' ? 'este video' : 'este audio';
  async function run() {
    if (state === 'busy') return;
    setState('busy');
    try {
      await downloadGiftMedia(path, title);
      setState('done');
    } catch (e) {
      setState('idle');
      const msg = `No se pudo guardar: ${(e as Error)?.message ?? e}`;
      if (Platform.OS === 'web') window.alert(msg); else Alert.alert('Guardar recuerdo', msg);
    }
  }
  return (
    <Animated.View style={[{ alignItems: 'center' }, popStyle]}>
      <Pressable onPress={run} accessibilityRole="button" accessibilityLabel={`Guardar ${what} en tu dispositivo`}
        style={({ pressed }) => [st.keep, pressed && { transform: [{ scale: 0.97 }] }]}>
        <View style={{ position: 'absolute', left: 9, top: '50%', marginTop: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: '#FBF4E4', borderWidth: 2, borderColor: '#B8935A' }} />
        <View style={[st.keepBadge, { backgroundColor: seal }]}>
          {state === 'busy' ? <ActivityIndicator size="small" color="#FFF8E8" /> : <Icon name={state === 'done' ? 'check' : kind} size={20} color="#FFF8E8" />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.display, fontSize: 22, lineHeight: 28, color: '#3A2210' }}>
            {state === 'done' ? '¡Ya es tuyo!' : 'Guarda este recuerdo'}
          </Text>
          <Text style={{ fontSize: 13, color: '#7A4A1C' }}>
            {state === 'done' ? 'Quedó guardado en tu dispositivo.' : `Llévate ${what} contigo para siempre.`}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Etiqueta para reclamar un cupón: abre WhatsApp con el mensaje listo para mandárselo a quien lo regaló. */
function ClaimButton({ gift }: { gift: Pick<Gift, 'title' | 'coupon_code'> }) {
  const font = useFont();
  const seal = useSeason().gift.seal || '#B3261E';
  const [busy, setBusy] = useState(false);
  async function run() {
    if (busy) return;
    setBusy(true);
    try { await claimCoupon(gift); }
    catch (e) {
      const msg = `No se pudo abrir WhatsApp: ${(e as Error)?.message ?? e}`;
      if (Platform.OS === 'web') window.alert(msg); else Alert.alert('Reclamar cupón', msg);
    }
    setBusy(false);
  }
  return (
    <View style={{ alignItems: 'center', transform: [{ rotate: '1.2deg' }] }}>
      <Pressable onPress={run} accessibilityRole="button" accessibilityLabel="Reclamar el cupón por WhatsApp"
        style={({ pressed }) => [st.keep, pressed && { transform: [{ scale: 0.97 }] }]}>
        <View style={{ position: 'absolute', left: 9, top: '50%', marginTop: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: '#FBF4E4', borderWidth: 2, borderColor: '#B8935A' }} />
        <View style={[st.keepBadge, { backgroundColor: seal }]}>
          {busy ? <ActivityIndicator size="small" color="#FFF8E8" /> : <Icon name="coupon" size={20} color="#FFF8E8" />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.display, fontSize: 22, lineHeight: 28, color: '#3A2210' }}>Reclamar cupón</Text>
          <Text style={{ fontSize: 13, color: '#7A4A1C' }}>Avísale por WhatsApp que quieres usarlo.</Text>
        </View>
      </Pressable>
    </View>
  );
}

export function GiftView({ gift, localUri, preloadedUri, onMediaPlaying }: {
  gift: Pick<Gift, 'kind' | 'title' | 'message' | 'media_path' | 'coupon_code'> & { hint?: string | null };
  localUri?: string; preloadedUri?: string;
  /** Avisa cuando el video o el audio del regalo empieza o deja de sonar. */
  onMediaPlaying?: (playing: boolean) => void;
}) {
  const font = useFont();
  const seal = useSeason().gift.seal;
  const [remote, setRemote] = useState<{ path: string; uri?: string; err?: string } | null>(null);
  const [imgErr, setImgErr] = useState('');
  const path = gift.media_path;

  useEffect(() => {
    if (!path || localUri || preloadedUri) return;
    let alive = true;
    signedUrl(path)
      .then((u) => { if (alive) setRemote({ path, uri: u }); })
      .catch((e) => { if (alive) setRemote({ path, err: String(e?.message ?? e) }); });
    return () => { alive = false; };
  }, [path, localUri, preloadedUri]);

  const current = remote && remote.path === path ? remote : null;
  const uri = localUri ?? preloadedUri ?? current?.uri;
  const err = imgErr || current?.err || '';
  const setErr = setImgErr;

  const needsMedia = gift.kind === 'photo' || gift.kind === 'video' || gift.kind === 'audio';

  return (
    <View style={{ gap: 16 }}>
      {gift.kind === 'text' && !!seal && (
        <View style={{ alignItems: 'center', marginBottom: -8 }}>
          <WaxSeal color={seal} />
        </View>
      )}
      {!!gift.title && <Text style={{ fontFamily: font.display, fontSize: 34, color: c.ink, textAlign: 'center', lineHeight: 46 }}>{gift.title}</Text>}
      {(needsMedia || gift.kind === 'coupon' || gift.kind === 'physical') && !uri && gift.media_path && !err && <ActivityIndicator color={c.red} />}
      {!!err && <Text style={{ color: c.red }}>No se pudo cargar el archivo: {err}</Text>}
      {needsMedia && !uri && !gift.media_path && !localUri && <Text style={s.paperMuted}>Este regalo no tiene archivo guardado.</Text>}
      {gift.kind === 'photo' && uri && (
        <Photo uri={uri} onError={setErr} compact={(gift.message?.length ?? 0) > 220} />
      )}
      {gift.kind === 'video' && uri && <Video uri={uri} onPlaying={onMediaPlaying} />}
      {gift.kind === 'audio' && uri && <Audio uri={uri} title={gift.title} onPlaying={onMediaPlaying} />}
      {needsMedia && !!uri && !!path && !localUri && <DownloadButton path={path} title={gift.title} uri={uri} kind={gift.kind as 'photo' | 'video' | 'audio'} />}
      {gift.kind === 'coupon' && <Coupon text={gift.coupon_code} uri={uri} onError={setErr} />}
      {gift.kind === 'coupon' && !localUri && <ClaimButton gift={gift} />}
      {gift.kind === 'physical' && <PhysicalGift what={gift.coupon_code} hint={gift.hint ?? null} uri={uri} onError={setErr} />}
      {!!gift.message && <Text style={s.paperBody}>{gift.message}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  postcard: {
    width: '100%', backgroundColor: '#FFFDF7', padding: 10, paddingBottom: 14, borderRadius: 3,
    shadowColor: '#3A2210', shadowOpacity: 0.28, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 6,
  },
  tape: { position: 'absolute', top: -6, width: 78, height: 24, backgroundColor: 'rgba(236,222,180,0.82)', borderWidth: 1, borderColor: 'rgba(200,180,130,0.4)' },
  cassette: {
    width: '100%', maxWidth: 380, aspectRatio: 1.75, backgroundColor: '#2B2A2E', borderRadius: 14, padding: 12, paddingBottom: 0,
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 6,
  },
  screw: { position: 'absolute', top: 6, left: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: '#55535A' },
  label: { flex: 1, backgroundColor: '#F6EBD0', borderRadius: 8, overflow: 'hidden', gap: 6 },
  labelStripe: { height: 10, backgroundColor: '#B3261E', borderBottomWidth: 4, borderBottomColor: '#F2C66D' },
  side: { position: 'absolute', top: 14, right: 10, fontWeight: '800', color: '#B3261E' },
  window: {
    alignSelf: 'center', width: '70%', flex: 1, maxHeight: 76, marginBottom: 10, borderRadius: 40, backgroundColor: '#1E1D20',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8,
  },
  reelSlot: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  reel: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: '#F4F1EA', alignItems: 'center', justifyContent: 'center' },
  spoke: { position: 'absolute', width: 26, height: 4, backgroundColor: '#F4F1EA', borderRadius: 2 },
  hub: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#1E1D20' },
  tapeLine: { position: 'absolute', left: '30%', right: '30%', bottom: 10, height: 3, backgroundColor: '#5A3A22' },
  bottomPlate: {
    alignSelf: 'center', width: '62%', height: 22, marginTop: 6, backgroundColor: '#3A393F', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 18,
  },
  plateHole: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#1E1D20' },
  playBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.red, alignItems: 'center', justifyContent: 'center' },
  triangle: {
    marginLeft: 4, width: 0, height: 0, borderTopWidth: 11, borderBottomWidth: 11, borderLeftWidth: 18,
    borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#fff',
  },
  bar: { width: 6, height: 20, borderRadius: 2, backgroundColor: '#fff' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(43,29,22,0.15)', overflow: 'hidden' },
  trackFill: { height: 6, backgroundColor: c.red },
  tagWrap: { alignItems: 'center' },
  string: { width: 2, height: 22, backgroundColor: '#B8935A', marginBottom: -6, zIndex: 1 },
  tag: {
    width: '100%', backgroundColor: '#D9B98A', borderRadius: 14, borderTopLeftRadius: 40, borderTopRightRadius: 40,
    padding: 16, paddingTop: 30, gap: 14, borderWidth: 2, borderColor: '#B8935A',
    shadowColor: '#5A3A14', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  keep: {
    width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#E6CB9E', borderRadius: 12, borderTopLeftRadius: 26, borderBottomLeftRadius: 26,
    paddingVertical: 10, paddingRight: 16, paddingLeft: 30, borderWidth: 2, borderColor: '#B8935A', borderStyle: 'dashed',
    shadowColor: '#5A3A14', shadowOpacity: 0.22, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  keepBadge: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  tagHole: { position: 'absolute', top: 10, alignSelf: 'center', width: 14, height: 14, borderRadius: 7, backgroundColor: '#FBF4E4', borderWidth: 2, borderColor: '#B8935A' },
  tagLabel: { fontSize: 12, fontWeight: '700', color: '#7A4A1C', textTransform: 'uppercase', letterSpacing: 1 },
  hintBox: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: 'rgba(255,248,232,0.6)', borderRadius: 12, padding: 12 },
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
