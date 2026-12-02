import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Icon } from '@/components/Icon';
import { addDays, MAX_DAYS, niceDate, span, toDate, toIso, today } from '@/lib/dates';
import { c, s } from '@/lib/theme';
import { useTheme } from '@/lib/themes';

const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Elige cuándo empieza y cuándo termina un calendario: se toca el primer día y luego el último. */
export function DateRange({ start, end, onChange }: { start: string; end: string; onChange: (start: string, end: string) => void }) {
  const { accent } = useTheme();
  const [month, setMonth] = useState(() => start.slice(0, 7));
  const [picking, setPicking] = useState<'start' | 'end'>('start');
  const first = toDate(`${month}-01`);
  const blanks = (first.getDay() + 6) % 7;
  const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const monthName = first.toLocaleDateString('es', { month: 'long', year: 'numeric' });
  // Arrastrar el dedo (o el ratón) sobre los días: se mantiene pulsado un instante, se arrastra y se suelta.
  // Un toque corto sigue funcionando (primer día y luego el último) y el desplazamiento de la pantalla no se estorba.
  const [gridWidth, setGridWidth] = useState(0);
  const anchor = useRef<string | null>(null);
  const justDragged = useRef(false); // el toque que llega al soltar tras arrastrar no debe contar como un toque normal
  const ROW = 40;
  /** El día que hay bajo un punto de la cuadrícula (la primera fila son las letras de la semana). */
  function dayAt(x: number, y: number): string | null {
    if (!gridWidth) return null;
    const row = Math.floor(y / ROW), col = Math.floor(x / (gridWidth / 7));
    if (row < 1 || col < 0 || col > 6) return null;
    const day = (row - 1) * 7 + col - blanks + 1;
    return day >= 1 && day <= total ? `${month}-${String(day).padStart(2, '0')}` : null;
  }
  function extend(day: string) {
    const from = anchor.current;
    if (!from) return;
    let [a, b] = day < from ? [day, from] : [from, day];
    // Sin pasar del máximo: se recorta por el lado que se está arrastrando
    if (span(a, b) > MAX_DAYS) { if (day < from) a = addDays(b, -(MAX_DAYS - 1)); else b = addDays(a, MAX_DAYS - 1); }
    onChange(a, b);
  }
  const drag = usePanGesture({
    activateAfterLongPress: 160,
    runOnJS: true,
    onActivate: (e) => {
      const day = dayAt(e.x, e.y);
      if (!day) return;
      anchor.current = day;
      onChange(day, day);
    },
    onUpdate: (e) => { const day = dayAt(e.x, e.y); if (day) extend(day); },
    onFinalize: () => {
      if (!anchor.current) return;
      anchor.current = null;
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; setPicking('start'); }, 300);
    },
  });
  const shift = (n: number) => setMonth(toIso(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7));

  function pick(iso: string) {
    if (justDragged.current) return;
    if (picking === 'start' || iso < start) {
      // Conservar la duración al mover el inicio
      onChange(iso, addDays(iso, span(start, end) - 1));
      setPicking('end');
    } else {
      const limit = addDays(start, MAX_DAYS - 1);
      onChange(start, iso > limit ? limit : iso);
      setPicking('start');
    }
  }

  return (
    <View style={{ gap: 10, width: '100%', maxWidth: 380, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['start', 'end'] as const).map((k) => (
          <Pressable key={k} onPress={() => { setPicking(k); setMonth((k === 'start' ? start : end).slice(0, 7)); }}
            accessibilityRole="button" accessibilityState={{ selected: picking === k }}
            style={[st.end, picking === k && st.endOn]}>
            <Text style={s.label}>{k === 'start' ? 'Empieza' : 'Termina'}</Text>
            <Text style={st.endText}>{niceDate(k === 'start' ? start : end)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={st.head}>
        <Pressable onPress={() => shift(-1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Mes anterior">
          <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="chevron" size={20} /></View>
        </Pressable>
        <Text style={st.month}>{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</Text>
        <Pressable onPress={() => shift(1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Mes siguiente">
          <Icon name="chevron" size={20} />
        </Pressable>
      </View>
      <GestureDetector gesture={drag}>
      <View style={st.grid} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
        {WEEK.map((d) => <Text key={d} style={[st.cell, st.week]}>{d}</Text>)}
        {Array.from({ length: blanks }, (_, i) => <View key={`b${i}`} style={st.cell} />)}
        {Array.from({ length: total }, (_, i) => {
          const day = i + 1;
          const iso = `${month}-${String(day).padStart(2, '0')}`;
          const isStart = iso === start, isEnd = iso === end;
          const edge = isStart || isEnd;
          const inside = iso > start && iso < end;
          const past = iso < today() && !edge && !inside;
          const col = (blanks + i) % 7;
          // Franja de la selección: solo detrás de los días elegidos, con las puntas redondeadas
          // al empezar y terminar el rango y al cambiar de semana o de mes
          const band = inside || (edge && start !== end);
          const capL = isStart || col === 0 || day === 1;
          const capR = isEnd || col === 6 || day === total;
          return (
            <Pressable key={iso} onPress={() => pick(iso)} accessibilityRole="button" accessibilityLabel={niceDate(iso)} style={st.cell}>
              {band && (
                <View style={[st.band, { backgroundColor: accent + '33' },
                  isStart && { left: '50%' }, isEnd && { right: '50%' },
                  capL && !isStart && { borderTopLeftRadius: 17, borderBottomLeftRadius: 17 },
                  capR && !isEnd && { borderTopRightRadius: 17, borderBottomRightRadius: 17 }]} />
              )}
              <View style={[st.dot, edge && { backgroundColor: accent }]}>
                <Text style={{ color: edge ? c.goldInk : c.snow, opacity: past ? 0.38 : 1, fontWeight: edge ? '800' : '500', fontSize: 15 }}>{day}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      </GestureDetector>
      <Text style={[s.muted, { textAlign: 'center', fontSize: 13 }]}>
        {span(start, end)} {span(start, end) === 1 ? 'día' : 'días'} (máximo {MAX_DAYS}). Toca dos días o mantén pulsado y arrastra.
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  end: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: c.glassLine, gap: 2 },
  endOn: { borderColor: c.goldLight, borderWidth: 2 },
  endText: { color: c.snow, fontSize: 16, fontWeight: '600' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  month: { color: c.snow, fontSize: 16, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
  cell: { width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
  week: { color: c.snowMuted, lineHeight: 40, fontWeight: '700', fontSize: 13 },
  band: { position: 'absolute', left: 0, right: 0, top: 3, bottom: 3 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
