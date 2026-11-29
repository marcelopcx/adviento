import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { GiftView } from '@/components/GiftView';
import { supabase } from '@/lib/supabase';
import { c, s } from '@/lib/theme';
import type { Gift } from '@/lib/types';

export default function OpenGift() {
  const { id, day } = useLocalSearchParams<{ id: string; day: string }>();
  const [gift, setGift] = useState<Gift | null | undefined>(undefined);

  useEffect(() => {
    supabase.from('gifts').select('*').eq('calendar_id', id).eq('day', Number(day)).maybeSingle()
      .then(async ({ data }) => {
        setGift((data as Gift) ?? null);
        if (data) await supabase.from('gift_opens').upsert({ gift_id: data.id }, { onConflict: 'gift_id,user_id', ignoreDuplicates: true });
      });
  }, [id, day]);

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.pad, { paddingBottom: 48 }]}>
      <Stack.Screen options={{ title: `Día ${day}` }} />
      {gift === undefined && <ActivityIndicator color={c.red} style={{ marginTop: 40 }} />}
      {gift === null && <Text style={[s.body, { textAlign: 'center' }]}>Este regalo aún no está disponible.</Text>}
      {gift && (
        <Animated.View entering={FadeInUp.duration(500)}>
          <View style={{ alignItems: 'center', marginBottom: 8 }}><Text style={{ fontSize: 56 }}>🎁</Text></View>
          <GiftView gift={gift} />
        </Animated.View>
      )}
    </ScrollView>
  );
}
