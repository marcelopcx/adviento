import { Pressable, StyleSheet, Text, View } from 'react-native';
import { c } from '@/lib/theme';

export type Cell = { day: number; state: 'locked' | 'ready' | 'opened' | 'empty' | 'filled'; hint?: string };

const COLORS = { locked: '#E9DFD2', ready: c.red, opened: c.green, empty: '#fff', filled: c.green };

export function DayGrid({ cells, onPress }: { cells: Cell[]; onPress: (day: number) => void }) {
  return (
    <View style={st.grid}>
      {cells.map((cell) => {
        const dark = cell.state === 'ready' || cell.state === 'opened' || cell.state === 'filled';
        return (
          <Pressable key={cell.day} onPress={() => onPress(cell.day)}
            accessibilityRole="button" accessibilityLabel={`Día ${cell.day}${cell.hint ? `, ${cell.hint}` : ''}`}
            style={({ pressed }) => [st.cell, { backgroundColor: COLORS[cell.state], transform: [{ scale: pressed ? 0.95 : 1 }] },
              cell.state === 'empty' && { borderWidth: 1, borderStyle: 'dashed', borderColor: c.muted }]}>
            <Text style={[st.num, { color: dark ? '#fff' : c.ink }]}>{cell.day}</Text>
            <Text style={{ fontSize: 14 }}>{cell.state === 'locked' ? '🔒' : cell.state === 'ready' ? '🎁' : cell.state === 'opened' ? '✨' : cell.state === 'filled' ? '✓' : '+'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  cell: { width: '22%', aspectRatio: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 2 },
  num: { fontSize: 24, fontWeight: '700' },
});
