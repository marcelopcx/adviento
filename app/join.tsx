import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { Button, Field, c, s } from '@/lib/theme';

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
    <View style={[s.screen, s.pad]}>
      <Text style={s.body}>Escribe el código de 6 letras que te dieron.</Text>
      <Field label="Código" value={code} onChangeText={(t) => setCode(t.toUpperCase())}
        autoCapitalize="characters" autoCorrect={false} maxLength={6} placeholder="ABC123"
        style={{ fontSize: 24, letterSpacing: 6, textAlign: 'center' }} />
      {!!error && <Text style={{ color: c.red }}>{error}</Text>}
      <Button title="Abrir calendario" onPress={join} loading={loading} disabled={code.length < 6} />
    </View>
  );
}
