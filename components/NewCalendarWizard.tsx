import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { DateRange } from '@/components/DateRange';
import { Icon } from '@/components/Icon';
import { ThemePicker } from '@/components/ThemePicker';
import { addDays, span, today } from '@/lib/dates';
import { go } from '@/lib/nav';
import { defaultThemeFor, seasonForDate, seasonOfTheme } from '@/lib/seasons';
import { supabase, uploadMedia } from '@/lib/supabase';
import { Button, Field, Glass, H2, c, s } from '@/lib/theme';

type Logo = { uri: string; mime: string; file?: Blob };

const STEPS = ['Nombre y logo', 'Fechas', 'Estilo'] as const;

/**
 * Crear un calendario por pasos, para que la pantalla no se vea cargada: nombre, logo (opcional), fechas y estilo.
 * Al terminar se crea el calendario, se sube el logo si se eligió y se pasa a llenarlo.
 */
export function NewCalendarWizard({ onCancel }: { onCancel: () => void }) {
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState(() => seasonForDate().texts.defaultTitle);
  const [recipient, setRecipient] = useState('');
  const [logo, setLogo] = useState<Logo | null>(null);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(() => addDays(today(), 23));
  // El tema se propone según la fecha de inicio (la festividad en curso) hasta que se elige otro
  const [chosenTheme, setChosenTheme] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const themeId = chosenTheme ?? defaultThemeFor(new Date(`${start}T12:00:00`)).id;
  const last = step === STEPS.length - 1;

  /** Si el título sigue siendo el de la festividad anterior, pasa al de la nueva. */
  function pickTheme(id: string) {
    const before = seasonOfTheme(themeId).texts.defaultTitle, after = seasonOfTheme(id).texts.defaultTitle;
    if (title === before) setTitle(after);
    setChosenTheme(id);
  }

  async function pickLogo() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (r.canceled) return;
    const a = r.assets[0];
    setLogo({ uri: a.uri, mime: a.mimeType ?? a.file?.type ?? 'image/png', file: a.file });
  }

  async function create() {
    setError('');
    setBusy(true);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { data, error } = await supabase.from('calendars')
      .insert({ title: title.trim() || seasonOfTheme(themeId).texts.defaultTitle, recipient_name: recipient.trim() || null, start_date: start, days: span(start, end), timezone: tz, theme: themeId })
      .select().single();
    if (error) { setBusy(false); return setError(error.message); }
    // El logo se sube con el calendario ya creado; si falla, el calendario queda y se puede añadir después
    if (logo) {
      try {
        const path = await uploadMedia(data.id, 'cover', logo.uri, logo.mime, logo.file);
        await supabase.from('calendars').update({ logo_path: path }).eq('id', data.id);
      } catch (e: any) {
        console.warn(e?.message);
      }
    }
    setBusy(false);
    go.replace({ pathname: '/creator/[id]', params: { id: data.id, theme: data.theme, title: data.title } });
  }

  function next() {
    if (last) return create();
    setStep(step + 1);
  }

  // La tarjeta mide siempre lo mismo; lo que no cabe se desplaza por dentro y los pasos cortos quedan centrados
  return (
    <Glass style={{ gap: 14, flex: 1, minHeight: 0 }}>
      {/* Dónde vas: título, pasos y avance */}
      <View style={{ gap: 8 }}>
        <Text style={s.label}>Paso {step + 1} de {STEPS.length}</Text>
        <H2>{['¿Cómo se llama?', '¿Cuándo se abre?', '¿Cómo se verá?'][step]}</H2>
        <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="progressbar" accessibilityLabel={`Paso ${step + 1} de ${STEPS.length}: ${STEPS[step]}`}>
          {STEPS.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? c.goldLight : c.glassLine }} />
          ))}
        </View>
      </View>

      {/* Solo el contenido del paso se desplaza; título y botones quedan siempre a la vista */}
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 14, flexGrow: 1, justifyContent: last ? 'flex-start' : 'space-evenly' }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Animated.View key={step} entering={FadeIn.duration(220)} style={{ gap: 14 }}>
        {step === 0 && (
          <>
            <Field label="Título" value={title} onChangeText={setTitle} maxLength={40} style={{ padding: 18, fontSize: 19 }} />
            <Field label="Para quién" value={recipient} onChangeText={setRecipient} placeholder="Nombre (opcional)" maxLength={40} style={{ padding: 18, fontSize: 19 }} />
            {/* Logo opcional, en la misma pantalla: va encima del título */}
            <View style={{ gap: 6 }}>
              <Text style={s.label}>Logo (opcional)</Text>
              <View style={{ alignItems: 'stretch', gap: 10 }}>
                <Pressable onPress={pickLogo} accessibilityRole="button" accessibilityLabel={logo ? 'Cambiar el logo' : 'Elegir un logo'}
                  style={({ pressed }) => [{ width: '100%', height: 128, borderRadius: 22, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
                    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: logo ? c.glassLine : 'rgba(242,198,109,0.5)' },
                    !logo && { borderStyle: 'dashed', backgroundColor: 'rgba(242,198,109,0.06)' }, pressed && { opacity: 0.8 }]}>
                  {logo ? <Image source={{ uri: logo.uri }} style={{ width: '92%', height: '88%' }} contentFit="contain" />
                    : <View style={{ alignItems: 'center', gap: 4 }}><Icon name="photo" size={36} /><Text style={{ color: c.goldLight, fontWeight: '600', fontSize: 15 }}>Elegir</Text></View>}
                </Pressable>
                <Text style={[s.muted, { fontSize: 15, textAlign: 'center' }]}>Va encima del título. Mejor un PNG sin fondo. Se puede cambiar después.</Text>
                {logo && <Button title="Quitar logo" variant="ghost" onPress={() => setLogo(null)} />}
              </View>
            </View>
          </>
        )}

        {step === 1 && <DateRange start={start} end={end} onChange={(a, b) => { setStart(a); setEnd(b); }} />}

        {step === 2 && <ThemePicker value={themeId} onChange={pickTheme} />}
      </Animated.View>
      </ScrollView>

      {!!error && <Text style={{ color: c.danger }}>{error}</Text>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title={step === 0 ? 'Cancelar' : 'Atrás'} variant="ghost" style={{ minWidth: 96 }} onPress={() => (step === 0 ? onCancel() : setStep(step - 1))} />
        <Button title={last ? 'Crear calendario' : 'Siguiente'} style={{ flex: 1 }} loading={busy}
          disabled={step === 0 && !title.trim()} onPress={next} />
      </View>
    </Glass>
  );
}
