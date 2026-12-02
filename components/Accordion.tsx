import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Icon } from '@/components/Icon';
import { c, s } from '@/lib/theme';

/** Una sección plegable: muestra el título y un resumen, y al tocarla despliega su contenido. Va dentro de un Glass. */
export function Accordion({ title, summary, first, children }: { title: string; summary?: string; first?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={!first && { borderTopWidth: 1, borderTopColor: c.glassLine }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 }, pressed && { opacity: 0.75 }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[s.body, { fontWeight: '600' }]}>{title}</Text>
          {!!summary && !open && <Text style={[s.muted, { fontSize: 13 }]} numberOfLines={1}>{summary}</Text>}
        </View>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name="chevron" size={16} color={c.goldLight} />
        </View>
      </Pressable>
      {open && <Animated.View entering={FadeIn.duration(180)} style={{ gap: 14, paddingBottom: 16 }}>{children}</Animated.View>}
    </View>
  );
}
