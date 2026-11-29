import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { c, font } from '@/lib/theme';

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Cuenta regresiva en vivo hasta `target`. Llama a `onDone` al llegar a cero. */
export function Countdown({ target, label, onDone }: { target: string; label: string; onDone?: () => void }) {
  const end = new Date(target).getTime();
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [end]);

  useEffect(() => {
    if (now >= end && !fired.current) { fired.current = true; onDone?.(); }
  }, [now, end, onDone]);

  const p = parts(end - now);
  const units: [number, string][] = [[p.d, p.d === 1 ? 'día' : 'días'], [p.h, 'horas'], [p.m, 'min'], [p.s, 'seg']];
  const shown = p.d > 0 ? units : units.slice(1);

  return (
    <View style={st.wrap} accessibilityRole="timer" accessibilityLabel={`${label}: ${p.d} días, ${p.h} horas, ${p.m} minutos`}>
      <Text style={st.label}>{label}</Text>
      <View style={st.row}>
        {shown.map(([v, u], i) => (
          <View key={u} style={st.row}>
            {i > 0 && <Text style={st.colon}>:</Text>}
            <View style={st.box}>
              <Text style={st.num}>{String(v).padStart(2, '0')}</Text>
              <Text style={st.unit}>{u}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  label: { color: c.snowMuted, fontSize: 14, letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  box: {
    minWidth: 62, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 14, alignItems: 'center',
    backgroundColor: 'rgba(6,22,15,0.78)', borderWidth: 1, borderColor: 'rgba(242,198,109,0.35)',
  },
  num: { fontFamily: font.display, fontSize: 32, lineHeight: 38, color: c.goldLight, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 11, color: c.snowMuted, textTransform: 'uppercase', letterSpacing: 1 },
  colon: { fontFamily: font.display, fontSize: 26, color: c.goldLight, opacity: 0.6 },
});
