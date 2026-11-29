import { Canvas } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { GiftSk } from '@/components/GiftMosaic';
import { supabase } from '@/lib/supabase';
import { Button, Field, Glass, NightScreen, c, s } from '@/lib/theme';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  async function submit() {
    setLoading(true);
    setMsg('');
    const { data, error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) return setMsg(error.message);
    if (!data.session) return setMsg('Te enviamos un correo para confirmar tu cuenta.');
    router.replace('/creator');
  }

  return (
    <NightScreen center maxWidth={440}>
      <View style={{ alignItems: 'center' }}>
        <Canvas style={{ width: 96, height: 106 }}>
          <GiftSk w={96} h={96} paper={1} day={7} />
        </Canvas>
      </View>
      <Text style={s.title}>{mode === 'in' ? 'Bienvenido de vuelta' : 'Crea tu cuenta'}</Text>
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
