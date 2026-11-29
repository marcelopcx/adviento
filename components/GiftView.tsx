import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { signedUrl } from '@/lib/supabase';
import { Button, c, s } from '@/lib/theme';
import type { Gift } from '@/lib/types';

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={{ width: '100%', aspectRatio: 9 / 16, borderRadius: 16 }} nativeControls contentFit="contain" />;
}

function Audio({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  return (
    <View style={[s.card, { alignItems: 'center', gap: 12 }]}>
      <Text style={{ fontSize: 48 }}>🎧</Text>
      <Button title={status.playing ? 'Pausar' : 'Escuchar'} onPress={() => {
        if (status.playing) player.pause();
        else { if (status.didJustFinish || status.currentTime >= status.duration) player.seekTo(0); player.play(); }
      }} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

/** Muestra el contenido de un regalo. `localUri` permite previsualizar antes de subir. */
export function GiftView({ gift, localUri }: { gift: Pick<Gift, 'kind' | 'title' | 'message' | 'media_path' | 'coupon_code'>; localUri?: string }) {
  const [uri, setUri] = useState<string | undefined>(localUri);

  useEffect(() => {
    if (localUri) return setUri(localUri);
    if (gift.media_path) signedUrl(gift.media_path).then(setUri).catch(() => setUri(undefined));
  }, [gift.media_path, localUri]);

  const needsMedia = gift.kind === 'photo' || gift.kind === 'video' || gift.kind === 'audio';

  return (
    <View style={{ gap: 16 }}>
      {!!gift.title && <Text style={[s.h1, { textAlign: 'center' }]}>{gift.title}</Text>}
      {needsMedia && !uri && gift.media_path && <ActivityIndicator color={c.red} />}
      {gift.kind === 'photo' && uri && (
        <Image source={{ uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 16 }} contentFit="cover" />
      )}
      {gift.kind === 'video' && uri && <Video uri={uri} />}
      {gift.kind === 'audio' && uri && <Audio uri={uri} />}
      {gift.kind === 'coupon' && (
        <View style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: c.gold, borderRadius: 18, padding: 24, backgroundColor: '#FFF8E8', alignItems: 'center', gap: 6 }}>
          <Text style={s.label}>Vale por</Text>
          <Text style={[s.h2, { textAlign: 'center', fontSize: 24 }]}>{gift.coupon_code || '…'}</Text>
        </View>
      )}
      {!!gift.message && <Text style={[s.body, { fontSize: 18, lineHeight: 27 }]}>{gift.message}</Text>}
    </View>
  );
}
