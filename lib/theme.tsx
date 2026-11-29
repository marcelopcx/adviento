import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

export const c = {
  bg: '#FBF5EC',
  card: '#FFFFFF',
  ink: '#2B1D16',
  muted: '#8A7466',
  red: '#B3261E',
  redDark: '#7F1A15',
  green: '#2F5D3A',
  gold: '#C99A3B',
  line: '#EADFD0',
};

export function Button({ title, onPress, variant = 'primary', loading, disabled, style }: {
  title: string; onPress: () => void; variant?: 'primary' | 'ghost'; loading?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        primary ? { backgroundColor: pressed ? c.redDark : c.red } : { borderWidth: 1, borderColor: c.line },
        (disabled || loading) && { opacity: 0.5 },
        style,
      ]}>
      {loading ? <ActivityIndicator color={primary ? '#fff' : c.ink} /> :
        <Text style={[s.btnText, { color: primary ? '#fff' : c.ink }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={c.muted} {...props} style={[s.input, props.multiline && { minHeight: 120, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.bg },
  pad: { padding: 20, gap: 16 },
  h1: { fontSize: 30, fontWeight: '700', color: c.ink },
  h2: { fontSize: 20, fontWeight: '600', color: c.ink },
  body: { fontSize: 16, color: c.ink, lineHeight: 23 },
  muted: { fontSize: 14, color: c.muted },
  label: { fontSize: 13, fontWeight: '600', color: c.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 12, padding: 14, fontSize: 16, color: c.ink },
  btn: { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: c.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: c.line },
});
