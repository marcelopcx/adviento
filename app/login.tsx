import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { Button, Field, c, s } from '@/lib/theme';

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
    <View style={[s.screen, s.pad]}>
      <Field label="Correo" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
      {!!msg && <Text style={{ color: c.red }}>{msg}</Text>}
      <Button title={mode === 'in' ? 'Entrar' : 'Crear cuenta'} onPress={submit} loading={loading}
        disabled={!email || password.length < 6} />
      <Button variant="ghost" title={mode === 'in' ? '¿No tienes cuenta? Crea una' : 'Ya tengo cuenta'}
        onPress={() => setMode(mode === 'in' ? 'up' : 'in')} />
    </View>
  );
}
