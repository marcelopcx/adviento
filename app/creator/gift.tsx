import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Text, View } from 'react-native';
import { GiftView } from '@/components/GiftView';
import { supabase, uploadMedia } from '@/lib/supabase';
import { Button, Chip, Field, Glass, NightScreen, c, s } from '@/lib/theme';
import { KIND_LABEL, type Gift, type GiftKind } from '@/lib/types';

type Picked = { uri: string; mime: string; file?: File };

export default function GiftEditor() {
  const { calendarId, day } = useLocalSearchParams<{ calendarId: string; day: string }>();
  const [gift, setGift] = useState<Gift | null>(null);
  const [kind, setKind] = useState<GiftKind>('text');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [coupon, setCoupon] = useState('');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('gifts').select('*').eq('calendar_id', calendarId).eq('day', Number(day)).maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        const g = data as Gift;
        setGift(g); setKind(g.kind); setTitle(g.title ?? ''); setMessage(g.message ?? ''); setCoupon(g.coupon_code ?? '');
      });
  }, [calendarId, day]);

  async function pick() {
    setError('');
    if (kind === 'audio') {
      const r = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
      if (!r.canceled) setPicked({ uri: r.assets[0].uri, mime: r.assets[0].mimeType ?? 'audio/mpeg', file: r.assets[0].file });
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: kind === 'video' ? ['videos'] : ['images'], quality: 0.8 });
    if (!r.canceled) {
      const a = r.assets[0];
      setPicked({ uri: a.uri, mime: a.mimeType ?? a.file?.type ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg'), file: a.file });
    }
  }

  async function save() {
    setSaving(true);
    setError('');
    try {
      const row = { calendar_id: calendarId, day: Number(day), kind, title: title || null, message: message || null, coupon_code: kind === 'coupon' ? coupon : null };
      const { data, error } = await supabase.from('gifts').upsert(row,{ onConflict: 'calendar_id,day' }).select().single();
      if (error) throw error;
      const supportsMedia = kind !== 'text';
      if (supportsMedia && picked) {
        const path = await uploadMedia(calendarId, data.id, picked.uri, picked.mime, picked.file);
        if (gift?.media_path && gift.media_path !== path) await supabase.storage.from('gifts').remove([gift.media_path]);
        const { error: e2 } = await supabase.from('gifts').update({ media_path: path }).eq('id', data.id);
        if (e2) throw e2;
      } else if (gift?.media_path && (!supportsMedia || gift.kind !== kind)) {
        await supabase.storage.from('gifts').remove([gift.media_path]);
        await supabase.from('gifts').update({ media_path: null }).eq('id', data.id);
      }
      router.back();
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  }

  function remove() {
    if (!gift) return;
    const doIt = async () => {
      if (gift.media_path) await supabase.storage.from('gifts').remove([gift.media_path]);
      await supabase.from('gifts').delete().eq('id', gift.id);
      router.back();
    };
    // Alert no muestra nada en la web: allí se usa la confirmación del navegador
    if (Platform.OS === 'web') {
      if (window.confirm(`¿Borrar el regalo del día ${day}? No se puede deshacer.`)) doIt();
      return;
    }
    Alert.alert(`¿Borrar el regalo del día ${day}?`, 'No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: doIt },
    ]);
  }

  const needsMedia = kind === 'photo' || kind === 'video' || kind === 'audio';
  const hasMedia = !!picked || (!!gift?.media_path && gift.kind === kind);

  const kindIcon: Record<GiftKind, string> = { text: '✉️', photo: '📷', video: '🎬', audio: '🎧', coupon: '🎟️' };

  return (
    <NightScreen snow={false}>
      <Stack.Screen options={{ title: `Día ${day}` }} />
      <Glass style={{ gap: 14 }}>
        <Text style={s.label}>Tipo de regalo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(KIND_LABEL) as GiftKind[]).map((k) => (
            <Chip key={k} label={`${kindIcon[k]} ${KIND_LABEL[k]}`} active={k === kind} onPress={() => { setKind(k); setPicked(null); }} />
          ))}
        </View>
        <Field label="Título" value={title} onChangeText={setTitle} placeholder="Opcional" />
        {kind === 'coupon' && <Field label="Vale por" value={coupon} onChangeText={setCoupon} placeholder="Una cena en tu sitio favorito" />}
        {needsMedia && <Button title={hasMedia ? `Cambiar ${KIND_LABEL[kind].toLowerCase()}` : `Elegir ${KIND_LABEL[kind].toLowerCase()}`} variant="ghost" onPress={pick} />}
        {kind === 'coupon' && <Button title={hasMedia ? 'Cambiar foto del cupón' : 'Añadir foto del cupón (opcional)'} variant="ghost" onPress={pick} />}
        <Field label={kind === 'text' ? 'Carta' : 'Mensaje'} value={message} onChangeText={setMessage} multiline placeholder="Escribe algo bonito…" />
      </Glass>

      <Text style={s.label}>Vista previa</Text>
      <View style={[s.paper, { width: '100%', maxWidth: 520, alignSelf: 'center' }]}>
        <GiftView gift={{ kind, title, message, coupon_code: coupon, media_path: gift?.kind === kind ? gift.media_path : null }} localUri={picked?.uri} />
      </View>

      {!!error && <Text style={{ color: c.danger }}>{error}</Text>}
      <Button title="Guardar regalo" onPress={save} loading={saving}
        disabled={(needsMedia && !hasMedia) || (kind === 'coupon' && !coupon) || (kind === 'text' && !message)} />
      {gift && <Button title="Borrar regalo" variant="danger" onPress={remove} />}
    </NightScreen>
  );
}
