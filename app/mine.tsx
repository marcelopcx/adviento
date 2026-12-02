import { Redirect, router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { loadReceived, ReceivedList, type Received } from '@/components/ReceivedCalendars';
import { go } from '@/lib/nav';
import { SeasonLogo } from '@/components/SeasonLogo';
import { Button, NightScreen, s } from '@/lib/theme';
import { useSession } from '@/lib/useSession';

/** Calendarios en los que entró quien no tiene cuenta (con su código). */
export default function MyCalendars() {
  const { ready, isCreator } = useSession();
  const [rows, setRows] = useState<Received[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(() => { loadReceived().then((r) => { setRows(r); setLoaded(true); }); }, []);
  useFocusEffect(load);

  const navigation = useNavigation();
  function openCalendar(id: string, theme?: string | null) {
    // Si es el calendario del que venimos, simplemente volver (una sola transición)
    const state = navigation.getState();
    const prev = state && state.index > 0 ? state.routes[state.index - 1] : undefined;
    if (prev && prev.name.startsWith('c/[id]') && (prev.params as { id?: string } | undefined)?.id === id) {
      router.back();
      return;
    }
    router.replace({ pathname: '/c/[id]', params: { id, theme: theme ?? undefined } });
  }

  // Con cuenta, todo (propios y recibidos) está en una sola pantalla
  if (ready && isCreator) return <Redirect href="/creator" />;

  return (
    <NightScreen loading={!loaded || !ready} title="Mis calendarios">
      <SeasonLogo />
      <ReceivedList rows={rows} onOpen={(cal) => openCalendar(cal.id, cal.theme)} />
      {rows.length === 0 && (
        <Text style={[s.muted, { textAlign: 'center' }]}>Todavía no has abierto ningún calendario.</Text>
      )}
      <Button title="Tengo un código" icon="gift" variant="gold" onPress={() => go.push('/join')} />
      {/* Sin cuenta: para crear uno se pide registrarse */}
      <Button title="Crear un calendario" icon="plus" variant="ghost" onPress={() => go.push('/login')} />
      <Text style={[s.muted, { textAlign: 'center', fontSize: 13 }]}>Para crear uno necesitas una cuenta.</Text>
    </NightScreen>
  );
}
