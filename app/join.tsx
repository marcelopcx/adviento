import { Canvas } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { GiftSk } from '@/components/GiftMosaic';
import { supabase } from '@/lib/supabase';
import { Button, Field, Glass, NightScreen, c, s } from '@/lib/theme';

export default function Join() {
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
    <NightScreen center maxWidth={440}>
      <View style={{ alignItems: 'center' }}>
        <Canvas style={{ width: 96, height: 106 }}>
          <GiftSk w={96} h={96} paper={4} day={3} />
        </Canvas>
      </View>
      <Text style={s.title}>Alguien te preparó algo</Text>
      <Text style={[s.muted, { textAlign: 'center', marginTop: -8 }]}>Escribe el código de 6 letras que te dieron.</Text>
      <Glass style={{ gap: 14 }}>
        <Field label="Código" value={code} onChangeText={(t) => setCode(t.toUpperCase())}
          autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder="ABC123"
          style={{ fontSize: 28, letterSpacing: 8, textAlign: 'center', color: c.goldLight, fontWeight: '800' }} />
        {!!error && <Text style={{ color: c.danger }}>{error}</Text>}
        <Button title="Abrir calendario" onPress={join} loading={loading} disabled={code.length < 6} />
      </Glass>
    </NightScreen>
  );
}
