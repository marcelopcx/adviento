import * as Haptics from 'expo-haptics';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { GiftMosaic, type TileState } from '@/components/GiftMosaic';
import { Icon } from '@/components/Icon';
import { layoutFor, type TileSpec } from '@/lib/mosaic';
import { setLastTheme } from '@/lib/lastTheme';
import { seasonOfTheme } from '@/lib/seasons';
import { Accordion } from '@/components/Accordion';
import { ThemePicker } from '@/components/ThemePicker';
import { themeOf } from '@/lib/themes';
import * as ImagePicker from 'expo-image-picker';
import { sendTestReminder } from '@/lib/notifications';
import { signedUrl, supabase, uploadMedia } from '@/lib/supabase';
import { Button, Chip, Field, Glass, NightScreen, c, s } from '@/lib/theme';
import type { Calendar, Gift } from '@/lib/types';
import { go } from '@/lib/nav';
import { DateRange } from '@/components/DateRange';
import { addDays, niceDate, span } from '@/lib/dates';
import { scrolledRecently } from '@/lib/scrollGuard';

export default function CreatorCalendar() {
  // `theme` y `title` llegan desde la lista para pintar el fondo y la barra al instante
  const { id, theme: themeParam, title: titleParam } = useLocalSearchParams<{ id: string; theme?: string; title?: string }>();
  const [cal, setCal] = useState<Calendar | null>(null);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [opens, setOpens] = useState<Set<string>>(new Set());
  const [giftsLoaded, setGiftsLoaded] = useState(false);
  const [draft, setDraft] = useState<{ title: string; recipient: string } | null>(null);
  // Recordar el tema de este calendario para los menús y las cargas
  useEffect(() => { if (cal) setLastTheme(cal.theme); }, [cal?.theme]); // eslint-disable-line react-hooks/exhaustive-deps
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [testMsg, setTestMsg] = useState('');
  // Vista previa del logo ya guardado
  useEffect(() => {
    if (!cal?.logo_path || logoPreview) return;
    signedUrl(cal.logo_path).then(setLogoPreview).catch(() => {});
  }, [cal?.logo_path]); // eslint-disable-line react-hooks/exhaustive-deps
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    supabase.from('calendars').select('*').eq('id', id).single().then(({ data }) => setCal(data as Calendar));
    supabase.from('gifts').select('*').eq('calendar_id', id).then(({ data }) => {
      const g = (data as Gift[]) ?? [];
      if (!g.length) { setGifts(g); setGiftsLoaded(true); return; }
      supabase.from('gift_opens').select('gift_id').in('gift_id', g.map((x) => x.id)).then(({ data }) => {
        setOpens(new Set((data ?? []).map((o) => o.gift_id)));
        setGifts(g);
        setGiftsLoaded(true);
      });
    });
  }, [id]);
  useFocusEffect(load);

  // Guardar cambios de diseño con un pequeño retraso para no escribir en cada toque
  const pending = useRef<Partial<Calendar>>({});
  const persist = useCallback((patch: Partial<Calendar>) => {
    pending.current = { ...pending.current, ...patch };
    setCal((prev) => (prev ? { ...prev, ...patch } : prev));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const changes = pending.current;
      pending.current = {};
      supabase.from('calendars').update(changes).eq('id', id).then(({ error }) => { if (error) console.warn(error.message); });
    }, 500);
  }, [id]);
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  const specs = useMemo(() => (cal ? layoutFor(cal) : []), [cal]);
  const byDay = useMemo(() => new Map(gifts.map((g) => [g.day, g])), [gifts]);
  const stateOf = useCallback((day: number): TileState => {
    const g = byDay.get(day);
    if (!g) return 'empty';
    return opens.has(g.id) ? 'opened' : 'filled';
  }, [byDay, opens]);

  if (!cal || !giftsLoaded) {
    return <NightScreen snow={false} loading title={titleParam ?? ' '} theme={themeParam ? themeOf(themeParam) : undefined} />;
  }

  const titleDraft = draft?.title ?? cal.title;
  const recipientDraft = draft?.recipient ?? cal.recipient_name ?? '';
  const setTitleDraft = (t: string) => setDraft({ title: t, recipient: recipientDraft });
  const setRecipientDraft = (r: string) => setDraft({ title: titleDraft, recipient: r });

  async function pickLogo() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (r.canceled) return;
    const a = r.assets[0];
    setLogoBusy(true);
    try {
      const mime = a.mimeType ?? a.file?.type ?? 'image/png';
      const path = await uploadMedia(id, 'cover', a.uri, mime, a.file);
      if (cal!.logo_path) await supabase.storage.from('gifts').remove([cal!.logo_path]);
      await supabase.from('calendars').update({ logo_path: path }).eq('id', id);
      setCal((prev) => (prev ? { ...prev, logo_path: path } : prev));
      setLogoPreview(a.uri);
    } catch (e: any) {
      console.warn(e?.message);
    } finally {
      setLogoBusy(false);
    }
  }

  async function removeLogo() {
    if (!cal!.logo_path) return;
    await supabase.storage.from('gifts').remove([cal!.logo_path]);
    await supabase.from('calendars').update({ logo_path: null }).eq('id', id);
    setCal((prev) => (prev ? { ...prev, logo_path: null } : prev));
    setLogoPreview(null);
  }

  /** Guarda el título y el nombre (al salir del campo o pulsar «listo»). */
  function saveNames() {
    if (!draft) return;
    const title = draft.title.trim() || seasonOfTheme(cal?.theme).texts.defaultTitle;
    const recipient = draft.recipient.trim() || null;
    setDraft(null);
    if (title !== cal!.title || recipient !== cal!.recipient_name) persist({ title, recipient_name: recipient });
  }
  const setManual = (next: TileSpec[]) => persist({ layout_mode: 'manual', layout: next });

  /** Cambia el tema. Si es de otra temporada, los regalos conservan su lugar y tamaño y toman los papeles de la nueva. */
  function chooseTheme(id: string) {
    if (!cal || id === cal.theme) return;
    const next = themeOf(id);
    const patch: Partial<Calendar> = { theme: id };
    if (seasonOfTheme(cal.theme).id !== next.season.id && cal.layout_mode === 'manual' && cal.layout) {
      patch.layout = cal.layout.map((t, i) => ({ ...t, paper: next.papers[i % next.papers.length] }));
    }
    persist(patch);
  }

  function onTile(day: number) {
    go.push({ pathname: '/creator/gift', params: { calendarId: id, day: String(day) } });
  }

  /** Mover un regalo a la posición de otro (los demás se desplazan). */
  function move(from: number, to: number) {
    const next = specs.map((t) => ({ ...t }));
    const a = next.findIndex((t) => t.day === from);
    const b = next.findIndex((t) => t.day === to);
    const [item] = next.splice(a, 1);
    next.splice(b, 0, item);
    setManual(next);
  }

  function sortByDay() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setManual([...specs].sort((a, b) => a.day - b.day));
  }


  const total = cal.days;
  const withGift = gifts.filter((g) => g.day <= total).length;
  const endDate = addDays(cal.start_date, total - 1);
  const season = seasonOfTheme(cal.theme);

  return (
    <NightScreen snow={false} title={cal.title} theme={themeOf(cal.theme)} enterDelay={300} enterDuration={600}>
      {/* Lo principal: el código para compartir y los regalos */}
      <Glass style={{ gap: 12 }}>
        <View style={st.codeRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.label}>Código para compartir</Text>
            <Text style={{ fontSize: 32, fontWeight: '800', letterSpacing: 7, color: c.goldLight }}>{cal.share_code}</Text>
            <Text style={[s.muted, { fontSize: 13 }]}>{withGift} de {total} días con regalo · {opens.size} abiertos</Text>
          </View>
        </View>
        <View style={st.row}>
          <Button title="Compartir" icon="share" variant="gold" style={{ flex: 1, minWidth: 140 }} onPress={() => Share.share({
            message: season.texts.shareMessage(cal.share_code),
          })} />
          <Button title="Vista previa" icon="gift" variant="ghost" style={{ flex: 1, minWidth: 140 }} onPress={() => {
            if (scrolledRecently()) return;
            go.push({ pathname: '/c/[id]', params: { id, theme: cal.theme ?? undefined, preview: '1' } });
          }} />
        </View>
      </Glass>

      {/* Personalizar: una sola fila plegada; al abrirla salen el nombre, las fechas, la temporada y el aviso */}
      <Glass style={{ gap: 0, paddingVertical: 2 }}>
        <Accordion first title="Personalizar" summary="Nombre y logo, fechas, temporada y tema">
          <View style={{ borderTopWidth: 1, borderTopColor: c.glassLine, marginTop: -2 }}>
        <Accordion first title="Nombre y logo" summary={`${cal.title}${cal.recipient_name ? ` · para ${cal.recipient_name}` : ''}${cal.logo_path ? ' · con logo' : ''}`}>
        <View style={st.logoRow}>
          <Pressable onPress={pickLogo} disabled={logoBusy} accessibilityRole="button"
            accessibilityLabel={cal.logo_path ? 'Cambiar logo o imagen' : 'Añadir logo o imagen'}
            style={({ pressed }) => [st.logoBox, !cal.logo_path && st.logoEmpty, pressed && { opacity: 0.8 }]}>
            {logoBusy ? <ActivityIndicator color={c.goldLight} />
              : logoPreview ? <Image source={{ uri: logoPreview }} style={{ width: '86%', height: '86%' }} contentFit="contain" />
              : <Icon name="plus" size={26} />}
          </Pressable>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: c.snow, fontSize: 16, fontWeight: '600' }}>Logo o imagen</Text>
            <Text style={[s.muted, { fontSize: 13 }]}>Va encima del título. Mejor PNG sin fondo.</Text>
            {cal.logo_path ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                <Pressable onPress={pickLogo} style={st.smallBtn} accessibilityRole="button">
                  <Icon name="edit" size={15} />
                  <Text style={st.smallBtnText}>Cambiar</Text>
                </Pressable>
                <Pressable onPress={removeLogo} style={[st.smallBtn, { borderColor: 'rgba(255,156,143,0.45)' }]} accessibilityRole="button">
                  <Icon name="close" size={14} color={c.danger} />
                  <Text style={[st.smallBtnText, { color: c.danger }]}>Quitar</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
        <Field label="Título del calendario" value={titleDraft} onChangeText={setTitleDraft} placeholder={seasonOfTheme(cal.theme).texts.defaultTitle}
          onBlur={saveNames} onSubmitEditing={saveNames} returnKeyType="done" maxLength={40} />
        <Field label="Para quién" value={recipientDraft} onChangeText={setRecipientDraft} placeholder="Nombre (opcional)"
          onBlur={saveNames} onSubmitEditing={saveNames} returnKeyType="done" maxLength={40} />
        </Accordion>
        <Accordion title="Fechas" summary={`${niceDate(cal.start_date)} al ${niceDate(endDate)} · ${total} días`}>
        <DateRange start={cal.start_date} end={addDays(cal.start_date, cal.days - 1)}
          onChange={(a, b) => persist({ start_date: a, days: span(a, b) })} />
        {gifts.some((g) => g.day > cal.days) && (
          <Text style={[s.muted, { fontSize: 13, color: c.danger }]}>
            Hay regalos en días que quedaron fuera. Se conservan y vuelven si alargas el calendario.
          </Text>
        )}
        </Accordion>
        <Accordion title="Temporada y tema" summary={`${season.label} · ${themeOf(cal.theme).label}`}>
          <ThemePicker value={themeOf(cal.theme).id} onChange={chooseTheme} />
        </Accordion>
        <Accordion title="Aviso diario" summary="Prueba la notificación que recibe quien abre el calendario">
          <Button title={testMsg || 'Probar notificación'} icon="sparkle" variant="ghost" onPress={async () => {
            const r = await sendTestReminder(id, cal.title, 1);
            setTestMsg(r === 'ok' ? 'Llega en 5 s (bloquea el teléfono)' : r === 'denied' ? 'Activa las notificaciones en Ajustes' : 'Solo funciona en el teléfono');
            setTimeout(() => setTestMsg(''), 6000);
          }} />
        </Accordion>
          </View>
        </Accordion>
      </Glass>

      <View style={[st.row, { alignItems: 'center', justifyContent: 'space-between' }]}>
        <View style={st.row}>
          <Chip icon="dice" label="Aleatorio" active={cal.layout_mode === 'random'}
            onPress={() => persist({ layout_mode: 'random', layout_seed: Math.floor(Math.random() * 1e6) })} />
          <Chip icon="sort" label="Por día" onPress={sortByDay} />
        </View>
        <Text style={[s.muted, { fontSize: 13 }]}>Mantén pulsado para mover</Text>
      </View>

      <GiftMosaic specs={specs} stateOf={stateOf} onPress={onTile}
        draggable onMove={move} hintOf={(d) => (byDay.has(d) ? 'con regalo' : 'vacío')} />

    </NightScreen>
  );
}

const st = StyleSheet.create({
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logoBox: {
    width: 84, height: 84, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: c.glassLine,
  },
  logoEmpty: { borderStyle: 'dashed', borderColor: 'rgba(242,198,109,0.5)', backgroundColor: 'rgba(242,198,109,0.06)' },
  smallBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 999, borderWidth: 1, borderColor: c.glassLine, backgroundColor: c.glass,
  },
  smallBtnText: { color: c.goldLight, fontWeight: '600', fontSize: 13 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 46, height: 46, borderRadius: 8, borderWidth: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  swatchDot: { position: 'absolute', top: 6, left: 6, width: 8, height: 8, borderRadius: 4 },
});
