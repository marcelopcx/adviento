import { Canvas, Fill, Shader } from '@shopify/react-native-skia';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GiftSk, type TileState } from '@/components/GiftMosaic';
import { Icon } from '@/components/Icon';
import { COLS, pack, randomLayout } from '@/lib/mosaic';
import { backdropShader } from '@/lib/shaders';
import { SEASONS, seasonForDate, seasonOfTheme, type Season, type Theme } from '@/lib/seasons';
import { themeOf, themeSwatch } from '@/lib/themes';
import { c, s as c0 } from '@/lib/theme';

const W = 130, H = 74;
const BIG_W = 138, BIG_H = 204;

/** Posiciones fijas (en % de la vista previa) de las partículas de muestra. */
const SPECKS = [[14, 20], [78, 12], [60, 38], [88, 56], [22, 62], [48, 8], [70, 76]] as const;

/** Un regalito de muestra: el papel de la temporada con su cinta en cruz. */
function MiniGift({ season, paper }: { season: Season; paper: number }) {
  const p = season.papers[paper % season.papers.length];
  return (
    <View style={{ width: 38, height: 38, borderRadius: 7, backgroundColor: p.base, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
      shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } }}>
      <View style={{ position: 'absolute', width: 6, height: '100%', backgroundColor: p.ribbon }} />
      <View style={{ position: 'absolute', height: 6, width: '100%', backgroundColor: p.ribbon }} />
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.accent, opacity: 0.9 }} />
    </View>
  );
}

/** Tarjeta grande de una temporada: fondo, título con la tipografía de la festividad, regalos y partículas. */
function SeasonCard({ theme, season, caption, active, now, onPress }: { theme: Theme; season: Season; caption: string; active: boolean; now: boolean; onPress: () => void }) {
  const sw = themeSwatch(theme);
  const { shape, colors } = season.particles;
  const papers = useMemo(() => theme.papers.slice(0, 4), [theme]);
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: active }}
      accessibilityLabel={caption}
      style={({ pressed }) => [st.bigCard, { borderColor: active ? theme.accent : c.glassLine, borderWidth: active ? 2.5 : 1 }, pressed && { opacity: 0.85 }]}>
      {/* Fondo: los dos tonos del degradado y el resplandor del acento */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: sw.bottom }]} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '62%', backgroundColor: sw.top, opacity: 0.9 }} />
      <View style={{ position: 'absolute', alignSelf: 'center', top: -30, width: 150, height: 90, borderRadius: 75, backgroundColor: theme.accent, opacity: 0.12 }} />

      {/* Partículas de la festividad */}
      {SPECKS.map(([x, y], i) => shape === 'dot' || shape === 'confetti' || shape === 'star' || shape === 'leaf' ? (
        <View key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: i % 3 === 0 ? 5 : 3, height: i % 3 === 0 ? 5 : 3,
          borderRadius: shape === 'confetti' ? 1 : 3, backgroundColor: colors[i % colors.length], opacity: 0.8 }} />
      ) : (
        <Text key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, fontSize: i % 3 === 0 ? 12 : 8, color: colors[i % colors.length], opacity: 0.85 }}>♥</Text>
      ))}

      <Text style={{ fontFamily: season.fonts.display, fontSize: 21, lineHeight: 26, color: theme.accent, textAlign: 'center', marginTop: 34, paddingHorizontal: 6 }}
        numberOfLines={1} adjustsFontSizeToFit>{season.texts.defaultTitle}</Text>

      <View style={st.bigGifts}>
        {papers.map((p, i) => <MiniGift key={i} season={season} paper={p} />)}
      </View>

      <View style={st.bigLabel}>
        <Text style={st.bigLabelName} numberOfLines={1}>{caption}</Text>
      </View>

      {now && <View style={[st.bigBadge, { backgroundColor: theme.accent }]}><Text style={st.bigBadgeText}>En curso</Text></View>}
      {active && <View style={[st.bigCheck, { backgroundColor: theme.accent }]}><Icon name="check" size={13} color="#2A1A00" /></View>}
    </Pressable>
  );
}

/** Tarjeta compacta: los colores del tema, su nombre y tres papeles de muestra (el resultado completo está en la vista previa). */
function ThemeCard({ theme, season, caption, serif, active, now, onPress }: {
  theme: Theme; season: Season; caption: string; serif?: boolean; active: boolean; now: boolean; onPress: () => void;
}) {
  const sw = themeSwatch(theme);
  const papers = useMemo(() => theme.papers.slice(0, 3).map((i) => season.papers[i % season.papers.length]), [theme, season]);
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: active }} accessibilityLabel={caption}
      style={({ pressed }) => [st.card, { borderColor: active ? theme.accent : c.glassLine, borderWidth: active ? 2.5 : 1 }, pressed && { opacity: 0.85 }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: sw.bottom }]} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '60%', backgroundColor: sw.top, opacity: 0.9 }} />
      <Text style={[serif ? { fontFamily: season.fonts.display, fontSize: 20, lineHeight: 24 } : { fontSize: 14, fontWeight: '700', lineHeight: 26 },
        { color: theme.accent, textAlign: 'center', marginTop: 17, paddingHorizontal: 4 }]} numberOfLines={1} adjustsFontSizeToFit>{caption}</Text>
      <View style={st.dots}>
        {papers.map((p, i) => <View key={i} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: p.base, borderWidth: 2, borderColor: p.ribbon }} />)}
      </View>
      {now && <View style={[st.badge, { backgroundColor: theme.accent }]}><Text style={st.badgeText}>En curso</Text></View>}
      {active && <View style={[st.check, { backgroundColor: theme.accent }]}><Icon name="check" size={10} color="#2A1A00" /></View>}
    </Pressable>
  );
}

/** El calendario tal como se verá con la temporada y el tema elegidos: mismo fondo, regalos y tipografía. */
function CalendarPreview({ themeId }: { themeId: string }) {
  const theme = themeOf(themeId);
  const season = seasonOfTheme(themeId);
  const [w, setW] = useState(0);
  const PAD = 8, GAP = 4, TITLE = 32;
  // Siempre 3 filas de casillas cuadradas: misma altura en todas las temporadas y nada se deforma
  const ROWS = 3;
  const { tiles } = useMemo(() => {
    let found = pack(randomLayout(7, 7, theme.papers, !!season.gift.hearts));
    for (let seed = 8; found.rows !== ROWS && seed < 80; seed++) found = pack(randomLayout(7, seed, theme.papers, !!season.gift.hearts));
    return found;
  }, [theme, season]);
  // El contenedor ocupa todo el ancho; los mosaicos conservan su tamaño y quedan centrados
  const gridW = Math.min(w, 280);
  const ox = (w - gridW) / 2;
  const cell = w ? (gridW - PAD * 2 - GAP * (COLS - 1)) / COLS : 0;
  const ch = cell;
  const h = TITLE + ROWS * cell + (ROWS - 1) * GAP + PAD * 2;
  const uniforms = useMemo(() => ({
    size: [Math.max(1, w), Math.max(1, h)], time: 3, top: theme.top, bottom: theme.bottom, glowTint: theme.glow,
    lightA: season.backdrop.lights[0], lightB: season.backdrop.lights[1], lightC: season.backdrop.lights[2],
    frost: season.backdrop.frost, frostColor: season.gift.frostColor,
  }), [w, h, theme, season]);
  // Días de muestra: los dos primeros ya abiertos, el tercero listo y el resto esperando su fecha
  const stateOf = (day: number): TileState => (day <= 2 ? 'opened' : day === 3 ? 'ready' : 'locked');
  const { shape, colors } = season.particles;
  return (
    <View style={{ gap: 6, marginTop: 8 }}>
      <Text style={c0.label}>Vista previa</Text>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}
        style={{ width: '100%', height: w ? h : 200, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: c.glassLine }}
        accessibilityLabel={`Vista previa del calendario: ${season.label}, ${theme.label}`}>
        {w > 0 && (
          <Canvas style={StyleSheet.absoluteFill}>
            <Fill><Shader source={backdropShader()} uniforms={uniforms} /></Fill>
            {tiles.map((t) => (
              <GiftSk key={`${t.day}-${t.paper}-${t.shape ?? ''}-${themeId}`} x={ox + PAD + t.x * (cell + GAP)} y={TITLE + PAD * 0.5 + t.y * (ch + GAP)}
                w={t.w * cell + (t.w - 1) * GAP} h={t.h * ch + (t.h - 1) * GAP} paper={t.paper} day={t.day}
                state={stateOf(t.day)} glow={t.shape === 'heart'} season={season} shape={t.shape} />
            ))}
          </Canvas>
        )}
        <Text style={{ fontFamily: season.fonts.display, fontSize: 22, lineHeight: 26, color: theme.accent, textAlign: 'center', marginTop: 8 }}
          numberOfLines={1} adjustsFontSizeToFit>{season.texts.defaultTitle}</Text>
        {SPECKS.map(([x, y], i) => (
          <Text key={i} pointerEvents="none" style={{ position: 'absolute', left: `${x}%`, top: `${y * 0.9}%`, color: colors[i % colors.length], opacity: 0.8,
            fontSize: shape === 'heart' ? (i % 3 === 0 ? 13 : 9) : (i % 3 === 0 ? 7 : 4), lineHeight: shape === 'heart' ? undefined : 7 }}>
            {shape === 'heart' ? '♥' : '●'}
          </Text>
        ))}
      </View>
    </View>
  );
}

const Row = ({ children, step }: { children: ReactNode; step: number }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}
    style={{ marginHorizontal: -16 }} snapToInterval={step} decelerationRate="fast">
    <View style={{ width: 4 }} />
    {children}
    <View style={{ width: 4 }} />
  </ScrollView>
);

/**
 * Elige cómo se verá un calendario en dos pasos, cada uno con su carrusel de vistas previas:
 * la temporada (la festividad: la que está en curso va primero) y el tema (los colores de esa temporada).
 * Todo se desliza de lado, así que caben todas las temporadas y temas que se añadan.
 */
export function ThemePicker({ value, onChange }: { value: string; onChange: (themeId: string) => void }) {
  const current = seasonForDate();
  const ordered = useMemo(() => [current, ...SEASONS.filter((s) => s.id !== current.id)], [current]);
  const active = seasonOfTheme(value);
  return (
    <View style={{ gap: 6 }}>
      <Text style={c0.label}>Temporada</Text>
      <Row step={BIG_W + 12}>
        {ordered.map((season) => (
          <SeasonCard key={season.id} season={season} theme={season.themes.find((t) => t.id === value) ?? season.themes[0]}
            caption={season.label} active={season.id === active.id} now={season.id === current.id}
            onPress={() => { if (season.id !== active.id) onChange(season.themes[0].id); }} />
        ))}
      </Row>
      <Text style={[c0.label, { marginTop: 8 }]}>Tema</Text>
      <Row step={W + 8}>
        {active.themes.map((theme) => (
          <ThemeCard key={theme.id} season={active} theme={theme} caption={theme.label} active={theme.id === value} now={false}
            onPress={() => onChange(theme.id)} />
        ))}
      </Row>
      <CalendarPreview themeId={value} />
    </View>
  );
}

const st = StyleSheet.create({
  bigCard: { width: BIG_W, height: BIG_H, borderRadius: 18, overflow: 'hidden', alignItems: 'center' },
  bigGifts: { flexDirection: 'row', flexWrap: 'wrap', width: 84, gap: 8, marginTop: 10, justifyContent: 'center' },
  bigLabel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 8, paddingHorizontal: 10, backgroundColor: 'rgba(0,0,0,0.38)' },
  bigLabelName: { color: c.snow, fontSize: 14, fontWeight: '700' },
  bigBadge: { position: 'absolute', left: 8, top: 8, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  bigBadgeText: { color: '#2A1A00', fontSize: 10, fontWeight: '800' },
  bigCheck: { position: 'absolute', right: 8, top: 8, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  row: { gap: 8, paddingHorizontal: 16, paddingVertical: 3 },
  card: { width: W, height: H, borderRadius: 14, overflow: 'hidden', alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 5, position: 'absolute', bottom: 6 },
  badge: { position: 'absolute', left: 5, top: 5, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 },
  badgeText: { color: '#2A1A00', fontSize: 9, fontWeight: '800' },
  check: { position: 'absolute', right: 5, top: 5, width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
