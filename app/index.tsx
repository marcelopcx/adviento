import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { Button, c, s } from '@/lib/theme';
import { useSession } from '@/lib/useSession';

export default function Home() {
  const { session, ready, isCreator } = useSession();
  const [joined, setJoined] = useState<string | null | undefined>(undefined);

  // Si es destinataria y ya se unió a un calendario, ir directo a él
  useEffect(() => {
    if (!ready) return;
    if (!session || isCreator) return setJoined(null);
    supabase.from('calendar_members').select('calendar_id').eq('user_id', session.user.id)
      .order('joined_at', { ascending: false }).limit(1)
      .then(({ data }) => setJoined(data?.[0]?.calendar_id ?? null));
  }, [ready, session, isCreator]);

  if (!ready || joined === undefined) {
    return <View style={[s.screen, { justifyContent: 'center' }]}><ActivityIndicator color={c.red} /></View>;
  }
  if (isCreator) return <Redirect href="/creator" />;
  if (joined) return <Redirect href={{ pathname: '/c/[id]', params: { id: joined } }} />;

  return (
    <SafeAreaView style={[s.screen, s.pad, { justifyContent: 'center' }]}>
      <Text style={{ fontSize: 64, textAlign: 'center' }}>🎁</Text>
      <Text style={[s.h1, { textAlign: 'center' }]}>Adviento</Text>
      <Text style={[s.body, { textAlign: 'center', color: c.muted, marginBottom: 24 }]}>
        Una sorpresa cada día hasta Navidad.
      </Text>
      <Button title="Tengo un código" onPress={() => router.push('/join')} />
      <Button title="Quiero crear un calendario" variant="ghost" onPress={() => router.push('/login')} />
    </SafeAreaView>
  );
}
