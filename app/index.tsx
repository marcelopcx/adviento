import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { Image } from 'expo-image';
import { useStorm } from '@/components/Scene';
import { Button, NightScreen, Title, s } from '@/lib/theme';
import { useLastSeason } from '@/lib/lastTheme';
import { useSession } from '@/lib/useSession';
import { go } from '@/lib/nav';
import { wasWelcomed } from '@/lib/welcome';

/** Tras abrir el regalo, cada parte del inicio aparece subiendo un poco. Solo cambia opacidad y posición, nunca el espacio que ocupa. */
function Rise({ delay, children, style }: { delay: number; children: ReactNode; style?: object }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) })); }, [delay, p]);
  const st = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: 18 * (1 - p.value) }, { scale: 0.96 + 0.04 * p.value }] }));
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}

export default function Home() {
  const season = useLastSeason();
  const { session, ready, isCreator } = useSession();

  const [welcomed, setWelcomed] = useState<boolean | null>(null);
  useEffect(() => { wasWelcomed().then(setWelcomed); }, []);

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
  // Tormenta (global) solo mientras decide a dónde ir
  useStorm(joined === undefined || welcomed === null, 0);

  // Mientras se decide a dónde ir, mostrar el mismo esqueleto que verá después (sin saltos)
  // Mientras se decide a dónde ir: solo el fondo (es muy rápido; un esqueleto aquí solo parpadearía)
  if (!ready || joined === undefined || welcomed === null) return <View style={{ flex: 1 }} />;
  // La explicación se muestra solo la primera vez
  if (!welcomed && !session) return <Redirect href="/welcome" />;
  if (isCreator) return <Redirect href="/creator" />;
  if (joined) return <Redirect href={{ pathname: '/c/[id]', params: { id: joined } }} />;

  return (
    <NightScreen center maxWidth={440} bar={false}>
      <Rise delay={150} style={{ alignItems: 'center' }}>
        <Image source={season.icon} style={{ width: 160, height: 160 }} contentFit="contain" accessible={false} />
      </Rise>
      <Rise delay={280}>
        <Title style={{ fontSize: 60 }}>{season.texts.defaultTitle}</Title>
      </Rise>
      <Rise delay={400}>
        <Text style={[s.body, { textAlign: 'center', opacity: 0.85, marginBottom: 16 }]}>
          {season.texts.tagline}
        </Text>
      </Rise>
      <Rise delay={520} style={{ gap: 12 }}>
        <Button title="Tengo un código" onPress={() => go.push('/join')} />
        <Button title="Quiero crear un calendario" variant="ghost" onPress={() => go.push('/login')} />
      </Rise>
    </NightScreen>
  );
}
