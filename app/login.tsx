import { Canvas } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { GiftSk } from '@/components/GiftMosaic';
import { useLastSeason } from '@/lib/lastTheme';
import { supabase } from '@/lib/supabase';
import { Button, Field, Glass, NightScreen, Title, c, s } from '@/lib/theme';

/**
 * Entra o crea la cuenta sin perder los calendarios recibidos: quien ya usó un código (sesión anónima)
 * convierte esa misma sesión en cuenta; al entrar en una cuenta existente se vuelve a unir con sus códigos.
 * Devuelve un mensaje si no se pudo continuar.
 */
async function authenticate(mode: 'in' | 'up', email: string, password: string): Promise<string | null> {
  const { data: current } = await supabase.auth.getSession();
  const anon = current.session?.user.is_anonymous ? current.session.user.id : null;

  if (anon && mode === 'up') {
    const { data, error } = await supabase.auth.updateUser({ email, password });
    if (error) return error.message;
    if (data.user.is_anonymous) return 'Te enviamos un correo para confirmar tu cuenta.';
    await supabase.auth.refreshSession();
    return null;
  }

  let codes: string[] = [];
  if (anon) {
    const { data: members } = await supabase.from('calendar_members').select('calendar_id').eq('user_id', anon);
    const ids = (members ?? []).map((m) => m.calendar_id);
    if (ids.length) {
      const { data: cals } = await supabase.from('calendars').select('share_code').in('id', ids);
      codes = (cals ?? []).map((c) => c.share_code);
    }
  }
  const { data, error } = mode === 'in'
    ? await supabase.auth.signInWithPassword({ email, password })
    : await supabase.auth.signUp({ email, password });
  if (error) return error.message;
  if (!data.session) return 'Te enviamos un correo para confirmar tu cuenta.';
  await Promise.all(codes.map((code) => supabase.rpc('join_calendar', { code })));
  return null;
}

export default function Login() {
  const season = useLastSeason();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  async function submit() {
    setLoading(true);
    setMsg('');
    const result = await authenticate(mode, email, password);
    setLoading(false);
    if (result) return setMsg(result);
    router.replace('/creator');
  }

  return (
    <NightScreen center maxWidth={440} title={mode === 'in' ? 'Entrar' : 'Crear cuenta'}>
      <View style={{ alignItems: 'center' }}>
        <Canvas style={{ width: 96, height: 106 }}>
          <GiftSk w={96} h={96} paper={1} day={7} season={season} />
        </Canvas>
      </View>
      <Title>{mode === 'in' ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}</Title>
      <Text style={[s.muted, { textAlign: 'center', marginTop: -8 }]}>
        Con tu cuenta preparas los regalos de cada día y compartes el calendario con un código.
      </Text>
      <Glass style={{ gap: 14 }}>
        <Field label="Correo" value={email} onChangeText={setEmail} autoCapitalize="none"
          keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        {!!msg && <Text style={{ color: c.danger }}>{msg}</Text>}
        <Button title={mode === 'in' ? 'Entrar' : 'Crear cuenta'} onPress={submit} loading={loading}
          disabled={!email || password.length < 6} />
      </Glass>
      <Button variant="ghost" title={mode === 'in' ? '¿No tienes cuenta? Crea una' : 'Ya tengo cuenta'}
        onPress={() => setMode(mode === 'in' ? 'up' : 'in')} />
    </NightScreen>
  );
}
