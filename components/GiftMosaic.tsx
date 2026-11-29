import {
  BlurMask, Canvas, Group, RoundedRect, Rect, Shader, rect, rrect,
} from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { COLS, PAPERS, hexToRgb, pack, type PlacedTile, type TileSpec } from '@/lib/mosaic';
import { giftShader } from '@/lib/shaders';
import { font } from '@/lib/theme';

export type TileState = 'locked' | 'ready' | 'opened' | 'empty' | 'filled';

const GAP = 10;
const RADIUS = 6;

/** Modo del shader: 0 cerrado desde arriba · 1 frente de caja · 2 tapa con moño · 3 abierto desde arriba */
export type GiftMode = 0 | 1 | 2 | 3;

/** Un regalo dibujado con el shader. Se usa dentro de un <Canvas>. */
export function GiftSk({ x = 0, y = 0, w, h, paper, day, state = 'filled', selected, glow = true, mode, shadow = true }: {
  x?: number; y?: number; w: number; h: number; paper: number; day: number; state?: TileState;
  selected?: boolean; glow?: boolean; mode?: GiftMode; shadow?: boolean;
}) {
  const p = PAPERS[paper % PAPERS.length];
  const m: GiftMode = mode ?? (state === 'opened' ? 3 : 0);
  const frost = state === 'locked' && m === 0 ? 1 : 0;
  const opened = state === 'empty' ? 0.85 : 0;
  const snow = 0.55 + 0.45 * (((day * 7) % 5) / 4);
  // Uniformes fijos: el regalo se dibuja una vez y no se recalcula en cada fotograma
  const uniforms = useMemo(() => ({
    size: [w, h], base: hexToRgb(p.base), accent: hexToRgb(p.accent), ribbon: hexToRgb(p.ribbon),
    pattern: p.pattern, seed: day * 1.7, time: 0, frost, opened, snow, mode: m,
  }), [w, h, p, day, frost, opened, snow, m]);
  const radius = m === 1 || m === 2 ? 2 : RADIUS;

  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      {state === 'ready' && glow && m === 0 && (
        <RoundedRect x={-3} y={-3} width={w + 6} height={h + 6} r={RADIUS + 3} color="#FFCF6B" opacity={0.75}>
          <BlurMask blur={12} style="normal" />
        </RoundedRect>
      )}
      {shadow && m !== 2 && (
        <RoundedRect x={1} y={5} width={w} height={h} r={radius} color="rgba(0,0,0,0.6)">
          <BlurMask blur={6} style="normal" />
        </RoundedRect>
      )}
      <Group clip={rrect(rect(0, 0, w, h), radius, radius)}>
        <Rect x={0} y={0} width={w} height={h}>
          <Shader source={giftShader()} uniforms={uniforms} />
        </Rect>
      </Group>
      {selected && (
        <RoundedRect x={-2} y={-2} width={w + 4} height={h + 4} r={RADIUS + 2} color="#FFD27A" style="stroke" strokeWidth={3} />
      )}
    </Group>
  );
}

/** La etiqueta de papel con el número del día, atada junto al moño (o en la esquina si la caja está abierta). */
function Tag({ day, w, h, state }: { day: number; w: number; h: number; state: TileState }) {
  const minS = Math.min(w, h);
  const bw = Math.max(12, Math.min(44, minS * 0.2));
  const fs = Math.max(15, Math.min(30, minS * 0.24));
  const ink = state === 'opened' ? '#2F5D3A' : state === 'empty' ? '#8A7466' : '#8E1A14';
  const pos = state === 'opened'
    ? { right: 6, bottom: 6 }
    : { left: w / 2 + bw * 0.3, top: h / 2 + bw * 0.25 };
  return (
    <View pointerEvents="none" style={[st.tag, pos, { transform: [{ rotate: `${(day % 3) * 5 - 9}deg` }] }]}>
      <View style={st.tagHole} />
      <Text style={{ fontFamily: font.display, fontSize: fs, color: ink, lineHeight: fs * 1.15 }}>{day}</Text>
      {state === 'empty' && <Text style={st.tagNote}>vacío</Text>}
    </View>
  );
}

type Geo = { left: number; top: number; w: number; h: number };

/** Casilla que se puede tocar y, en modo edición, arrastrar a otra posición (mantener pulsado). */
function DraggableTile({ t, g, state, draggable, onPress, onDragStart, onDrop, label }: {
  t: PlacedTile; g: Geo; state: TileState; draggable: boolean; label: string;
  onPress: (day: number) => void; onDragStart: (day: number) => void; onDrop: (day: number, x: number, y: number) => void;
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const lifted = useSharedValue(0);
  const [dragging, setDragging] = useState(false);

  const pan = usePanGesture({
    enabled: draggable,
    activateAfterLongPress: 220,
    runOnJS: true,
    onActivate: () => {
      lifted.value = withSpring(1);
      setDragging(true);
      onDragStart(t.day);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    },
    onUpdate: (e) => { tx.value = e.translationX; ty.value = e.translationY; },
    onDeactivate: (e) => {
      onDrop(t.day, g.left + g.w / 2 + e.translationX, g.top + g.h / 2 + e.translationY);
    },
    onFinalize: () => {
      tx.value = 0; ty.value = 0; lifted.value = 0;
      setDragging(false);
    },
  });
  const tap = useTapGesture({ runOnJS: true, onActivate: () => onPress(t.day) });
  const gesture = useExclusiveGestures(pan, tap);

  const style = useAnimatedStyle(() => ({
    zIndex: lifted.value > 0 ? 20 : 1,
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: 1 + 0.08 * lifted.value }, { rotate: `${lifted.value * 3}deg` }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View accessibilityRole="button" accessibilityLabel={label}
        style={[{ position: 'absolute', left: g.left, top: g.top, width: g.w, height: g.h }, style]}>
        {dragging && (
          <Canvas style={{ position: 'absolute', left: -8, top: -8, width: g.w + 16, height: g.h + 24 }}>
            <GiftSk x={8} y={8} w={g.w} h={g.h} paper={t.paper} day={t.day} state={state} selected />
          </Canvas>
        )}
        <Tag day={t.day} w={g.w} h={g.h} state={state} />
      </Animated.View>
    </GestureDetector>
  );
}

export function GiftMosaic({ specs, stateOf, onPress, selectedDay, hintOf, draggable = false, onMove }: {
  specs: TileSpec[];
  stateOf: (day: number) => TileState;
  onPress: (day: number) => void;
  selectedDay?: number | null;
  hintOf?: (day: number) => string;
  draggable?: boolean;
  /** Mueve el regalo `from` a la posición que ocupa `to`. */
  onMove?: (from: number, to: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const [dragDay, setDragDay] = useState<number | null>(null);
  const { tiles, rows } = useMemo(() => pack(specs), [specs]);
  const cell = width ? (width - GAP * (COLS - 1)) / COLS : 0;
  const height = rows * cell + (rows - 1) * GAP + 12;
  const geo = (t: { x: number; y: number; w: number; h: number }): Geo => ({
    left: t.x * (cell + GAP), top: t.y * (cell + GAP),
    w: t.w * cell + (t.w - 1) * GAP, h: t.h * cell + (t.h - 1) * GAP,
  });

  function drop(day: number, x: number, y: number) {
    setDragDay(null);
    const target = tiles.find((t) => {
      const g = geo(t);
      return t.day !== day && x >= g.left && x <= g.left + g.w && y >= g.top && y <= g.top + g.h;
    });
    if (target && onMove) {
      Haptics.selectionAsync();
      onMove(day, target.day);
    }
  }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: width ? height : 300 }}>
      {width > 0 && (
        <>
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height }}>
            <Canvas style={{ width, height }}>
              {tiles.map((t) => {
                const g = geo(t);
                if (t.day === dragDay) {
                  return <RoundedRect key={t.day} x={g.left} y={g.top} width={g.w} height={g.h} r={RADIUS}
                    color="rgba(242,198,109,0.5)" style="stroke" strokeWidth={2} />;
                }
                return <GiftSk key={`${t.day}-${t.paper}-${g.w}-${g.h}`} x={g.left} y={g.top} w={g.w} h={g.h} paper={t.paper} day={t.day}
                  state={stateOf(t.day)} selected={selectedDay === t.day} />;
              })}
            </Canvas>
          </View>
          {tiles.map((t) => {
            const g = geo(t);
            const state = stateOf(t.day);
            const label = `Día ${t.day}${hintOf ? `, ${hintOf(t.day)}` : ''}`;
            return draggable ? (
              <DraggableTile key={t.day} t={t} g={g} state={state} draggable label={label}
                onPress={onPress} onDragStart={setDragDay} onDrop={drop} />
            ) : (
              <Pressable key={t.day} onPress={() => onPress(t.day)} accessibilityRole="button" accessibilityLabel={label}
                style={({ pressed }) => [{ position: 'absolute', left: g.left, top: g.top, width: g.w, height: g.h },
                  pressed && { transform: [{ scale: 0.96 }] }]}>
                <Tag day={t.day} w={g.w} h={g.h} state={state} />
              </Pressable>
            );
          })}
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  tag: {
    position: 'absolute', backgroundColor: '#F7EFDD', paddingLeft: 13, paddingRight: 8, paddingVertical: 1,
    borderRadius: 4, borderTopLeftRadius: 10, borderBottomLeftRadius: 10, alignItems: 'center', flexDirection: 'row', gap: 4,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 3, shadowOffset: { width: 1, height: 2 }, elevation: 4,
  },
  tagHole: { position: 'absolute', left: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(60,40,30,0.55)' },
  tagNote: { fontSize: 10, color: '#8A7466' },
});
