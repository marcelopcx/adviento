import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Canvas } from '@shopify/react-native-skia';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { GiftSk } from '@/components/GiftMosaic';
import { GiftView } from '@/components/GiftView';
import { SIZES, layoutFor, type TileSpec } from '@/lib/mosaic';
import { useLastSeason } from '@/lib/lastTheme';
import { seasonOfTheme } from '@/lib/seasons';
import { supabase, uploadMedia } from '@/lib/supabase';
import { Button, Chip, Field, Glass, NightScreen, c, s } from '@/lib/theme';
import { KIND_LABEL, type Calendar, type Gift, type GiftKind } from '@/lib/types';

type Picked = { uri: string; mime: string; file?: File };

export default function GiftEditor() {
  const { calendarId, day } = useLocalSearchParams<{ calendarId: string; day: string }>();
  const [gift, setGift] = useState<Gift | null>(null);
  const [kind, setKind] = useState<GiftKind>('text');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [coupon, setCoupon] = useState('');
  const [hint, setHint] = useState('');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [cal, setCal] = useState<Calendar | null>(null);

  // Calendario (para el aspecto de este regalo en el mosaico: tamaño y papel)
  useEffect(() => {
    supabase.from('calendars').select('*').eq('id', calendarId).single().then(({ data }) => setCal(data as Calendar));
  }, [calendarId]);
  const lastSeason = useLastSeason();
  const season = cal ? seasonOfTheme(cal.theme) : lastSeason;
  const specs = cal ? layoutFor(cal) : [];
  /** Volver al calendario; si no hay historial (recarga o enlace directo en web), ir a él. */
  const leave = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/creator/[id]', params: { id: calendarId } }));
  const mine = specs.find((t) => t.day === Number(day));

  /** Cambia tamaño o papel de este regalo; el calendario pasa a diseño a mano para conservarlo. */
  function setLook(patch: Partial<TileSpec>) {
    if (!cal) return;
    const next = specs.map((t) => (t.day === Number(day) ? { ...t, ...patch } : { ...t }));
    setCal({ ...cal, layout_mode: 'manual', layout: next });
    supabase.from('calendars').update({ layout_mode: 'manual', layout: next }).eq('id', calendarId)
      .then(({ error }) => { if (error) setError(error.message); });
  }

  useEffect(() => {
    supabase.from('gifts').select('*').eq('calendar_id', calendarId).eq('day', Number(day)).maybeSingle()
      .then(({ data }) => {
        setLoaded(true);
        if (!data) return;
        const g = data as Gift;
        setGift(g); setKind(g.kind); setTitle(g.title ?? ''); setMessage(g.message ?? ''); setCoupon(g.coupon_code ?? ''); setHint(g.hint ?? '');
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
      const row = { calendar_id: calendarId, day: Number(day), kind, title: title || null, message: message || null, coupon_code: kind === 'coupon' || kind === 'physical' ? coupon || null : null, hint: kind === 'physical' ? hint || null : null };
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
      leave();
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
      leave();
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

  const kindIcon = { text: 'letter', photo: 'photo', video: 'video', audio: 'audio', coupon: 'coupon', physical: 'gift' } as const;

  return (
    <NightScreen snow={false} loading={!loaded} title={`Día ${day}`}>
      <Glass style={{ gap: 14 }}>
        <Text style={s.label}>Tipo de regalo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(KIND_LABEL) as GiftKind[]).map((k) => (
            <Chip key={k} icon={kindIcon[k]} label={KIND_LABEL[k]} active={k === kind} onPress={() => { setKind(k); setPicked(null); }} />
          ))}
        </View>
        <Field label="Título" value={title} onChangeText={setTitle} placeholder="Opcional" />
        {kind === 'coupon' && <Field label="Vale por" value={coupon} onChangeText={setCoupon} placeholder="Una cena en tu sitio favorito" />}
        {needsMedia && <Button title={hasMedia ? `Cambiar ${KIND_LABEL[kind].toLowerCase()}` : `Elegir ${KIND_LABEL[kind].toLowerCase()}`} variant="ghost" onPress={pick} />}
        {kind === 'coupon' && <Button title={hasMedia ? 'Cambiar foto del cupón' : 'Añadir foto del cupón (opcional)'} variant="ghost" onPress={pick} />}
        {kind === 'physical' && (
          <>
            <Field label="Qué es" value={coupon} onChangeText={setCoupon} placeholder="Una bufanda tejida a mano" />
            <Field label="Dónde encontrarlo o cómo lo recibe" value={hint} onChangeText={setHint} placeholder="Busca debajo de tu almohada" />
            <Button title={hasMedia ? 'Cambiar foto del regalo' : 'Añadir foto del regalo (opcional)'} icon="photo" variant="ghost" onPress={pick} />
          </>
        )}
        <Field label={kind === 'text' ? 'Carta' : 'Mensaje'} value={message} onChangeText={setMessage} multiline placeholder="Escribe algo bonito…" />
      </Glass>

      {mine && (
        <Glass style={{ gap: 12 }}>
          <Text style={s.label}>Aspecto en el calendario</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Canvas style={{ width: 72, height: 80 }}>
              <GiftSk w={72} h={72} paper={mine.paper} day={Number(day)} season={season} shape={mine.shape} />
            </Canvas>
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SIZES.map((z) => (
                <Chip key={z.label} label={z.label} active={mine.w === z.w && mine.h === z.h && !mine.shape} onPress={() => setLook({ w: z.w, h: z.h, shape: undefined })} />
              ))}
              {season.gift.hearts && (
                <>
                  <Chip label="♥ Corazón" active={mine.shape === 'heart' && mine.w === 1} onPress={() => setLook({ w: 1, h: 1, shape: 'heart' })} />
                  <Chip label="♥ Grande" active={mine.shape === 'heart' && mine.w === 2} onPress={() => setLook({ w: 2, h: 2, shape: 'heart' })} />
                </>
              )}
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {season.papers.map((p, i) => (
              <Pressable key={p.name} onPress={() => setLook({ paper: i })} accessibilityRole="button" accessibilityLabel={`Papel ${p.name}`}
                accessibilityState={{ selected: mine.paper === i }}
                style={{ width: 46, height: 46, borderRadius: 8, borderWidth: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
                  backgroundColor: p.base, borderColor: mine.paper === i ? c.goldLight : 'transparent' }}>
                <View style={{ width: 8, height: '100%', backgroundColor: p.ribbon }} />
                <View style={{ position: 'absolute', width: '100%', height: 8, backgroundColor: p.ribbon }} />
                <View style={{ position: 'absolute', top: 6, left: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: p.accent }} />
              </Pressable>
            ))}
          </ScrollView>
        </Glass>
      )}

      <Text style={s.label}>Vista previa</Text>
      <View style={[s.paper, { width: '100%', maxWidth: 520, alignSelf: 'center' }]}>
        <GiftView gift={{ kind, title, message, coupon_code: coupon, hint, media_path: gift?.kind === kind ? gift.media_path : null }} localUri={picked?.uri} />
      </View>

      {!!error && <Text style={{ color: c.danger }}>{error}</Text>}
      <Button title="Guardar regalo" onPress={save} loading={saving}
        disabled={(needsMedia && !hasMedia) || (kind === 'coupon' && !coupon) || (kind === 'physical' && !coupon) || (kind === 'text' && !message)} />
      {gift && <Button title="Borrar regalo" variant="danger" onPress={remove} />}
    </NightScreen>
  );
}
