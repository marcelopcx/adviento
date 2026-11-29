import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { Canvas } from '@shopify/react-native-skia';
import { GiftSk } from '@/components/GiftMosaic';
import { Button, NightScreen, c, s } from '@/lib/theme';
import { useSession } from '@/lib/useSession';

export default function Home() {
  const { session, ready, isCreator } = useSession();
  const [joinedFor, setJoinedFor] = useState<{ user: string; cal: string | null } | null>(null);

  // Si es destinataria y ya se unió a un calendario, ir directo a él
  const userId = session && !isCreator ? session.user.id : null;
  useEffect(() => {
    if (!userId) return;
    supabase.from('calendar_members').select('calendar_id').eq('user_id', userId)
      .order('joined_at', { ascending: false }).limit(1)
      .then(({ data }) => setJoinedFor({ user: userId, cal: data?.[0]?.calendar_id ?? null }));
  }, [userId]);
  // undefined = todavía consultando
  const joined = !ready ? undefined : !userId ? null : joinedFor?.user === userId ? joinedFor.cal : undefined;

  if (!ready || joined === undefined) {
    return <View style={{ flex: 1, backgroundColor: c.night, justifyContent: 'center' }}><ActivityIndicator color={c.goldLight} /></View>;
  }
  if (isCreator) return <Redirect href="/creator" />;
  if (joined) return <Redirect href={{ pathname: '/c/[id]', params: { id: joined } }} />;

  return (
    <NightScreen center maxWidth={440}>
      <View style={{ alignItems: 'center' }}>
        <Canvas style={{ width: 160, height: 172 }}>
          <GiftSk w={160} h={160} paper={0} day={24} />
        </Canvas>
      </View>
      <Text style={[s.title, { fontSize: 60 }]}>Adviento</Text>
      <Text style={[s.body, { textAlign: 'center', opacity: 0.85, marginBottom: 16 }]}>
        Una sorpresa cada día hasta Navidad.
      </Text>
      <Button title="Tengo un código" onPress={() => router.push('/join')} />
      <Button title="Quiero crear un calendario" variant="ghost" onPress={() => router.push('/login')} />
    </NightScreen>
  );
}
