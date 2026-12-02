import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { ensureNotificationPermission } from '@/lib/notifications';
import { useLastSeason } from '@/lib/lastTheme';
import { supabase } from '@/lib/supabase';
import { Button, Field, Glass, NightScreen, Title, c, s } from '@/lib/theme';

export default function Join() {
  const season = useLastSeason();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function join() {
    setLoading(true);
    setError('');
    try {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
      }
      const { data, error } = await supabase.rpc('join_calendar', { code });
      if (error) throw error;
      // Primera vez en un calendario: pedir ya el permiso para el aviso diario
      await ensureNotificationPermission().catch(() => false);
      router.replace({ pathname: '/c/[id]', params: { id: data as string } });
    } catch (e: any) {
      setError(e?.message?.includes('invalid_code')
        ? 'Ese código no existe. Revisa que esté bien escrito.'
        : 'No se pudo abrir el calendario. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <NightScreen center maxWidth={420} title="Abrir calendario">
      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <Image source={season.icon} style={{ width: 112, height: 112 }} contentFit="contain" accessible={false} />
      </View>
      <Title style={{ fontSize: 34 }}>Escribe tu código</Title>
      <Glass style={{ gap: 14 }}>
        <Field label="Código de 6 letras" value={code} onChangeText={(t) => setCode(t.toUpperCase())}
          autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder="ABC123"
          style={{ fontSize: 28, letterSpacing: 8, textAlign: 'center', color: c.goldLight, fontWeight: '800' }} />
        {!!error && <Text style={{ color: c.danger }}>{error}</Text>}
        <Button title="Abrir calendario" onPress={join} loading={loading} disabled={code.length < 6} />
      </Glass>
      <Text style={[s.muted, { textAlign: 'center', fontSize: 14 }]}>
        Te lo dio quien preparó el calendario. No necesitas cuenta.
      </Text>
    </NightScreen>
  );
}
