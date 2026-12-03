import React from 'react';
import {
  View, Text, Pressable, TextInput, StyleSheet, Image, ActivityIndicator,
  Modal, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';

export const C = {
  bg: '#d5dbe0', card: '#ffffff', ink: '#0c0d0e', mute: '#56606a', line: '#c6cdd3',
  soft: '#eef1f3', red: '#e8251a', ok: '#1d7a3b', warn: '#a35a00', dark: '#0c0d0e',
};

export const fmt = (iso) => iso
  ? new Date(iso).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  : '—';
export const ago = (iso) => {
  if (!iso) return '';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  if (m < 1440) return Math.round(m / 60) + ' h ago';
  return Math.round(m / 1440) + ' d ago';
};

export function Card({ children, style }) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function H({ children, size = 22, style }) {
  return <Text style={[{ fontSize: size, fontWeight: '700', color: C.ink, marginBottom: 8 }, style]}>{children}</Text>;
}
export function T({ children, mute, bold, size = 15, style, ...p }) {
  return (
    <Text {...p} style={[{ fontSize: size, color: mute ? C.mute : C.ink, fontWeight: bold ? '700' : '400' }, style]}>
      {children}
    </Text>
  );
}
export function Row({ children, style, wrap = true }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}
export function Btn({ title, onPress, kind = 'default', small, disabled, style }) {
  const bg = kind === 'pri' ? C.dark : kind === 'red' ? C.red : C.card;
  const fg = kind === 'default' ? C.ink : '#fff';
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        s.btn, small && s.btnSm,
        { backgroundColor: bg, borderColor: kind === 'default' ? C.line : bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
      accessibilityRole="button"
    >
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16, textAlign: 'center' }}>{title}</Text>
    </Pressable>
  );
}
export function Field({ label, style, ...p }) {
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={C.mute} style={[s.input, p.multiline && { minHeight: 120, textAlignVertical: 'top' }]} {...p} />
    </View>
  );
}
export function Chips({ options, value, onChange, label }) {
  // options: [{ value, label }]
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Row>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={String(o.value)} onPress={() => onChange(o.value)}
              style={[s.chip, on && { backgroundColor: C.dark, borderColor: C.dark }]}>
              <Text style={{ color: on ? '#fff' : C.ink, fontWeight: '600' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}
export function Pill({ text, kind }) {
  const map = { ok: [C.ok, '#e3f2e8'], low: [C.warn, '#f8ead6'], out: ['#fff', C.red], grey: [C.mute, C.soft] };
  const [fg, bg] = map[kind] || map.grey;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: 12 }}>{text}</Text>
    </View>
  );
}
export function Avatar({ person, size = 44 }) {
  const st = { width: size, height: size, borderRadius: size / 2 };
  if (person && typeof person.photo === 'string' && person.photo.startsWith('data:image/')) {
    return <Image source={{ uri: person.photo }} style={st} />;
  }
  const ini = String(person?.name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <View style={[st, { backgroundColor: '#8a959e', alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.36 }}>{ini}</Text>
    </View>
  );
}
export function Loading({ text = 'Loading…' }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, padding: 20 }}>
      <ActivityIndicator size="large" color={C.dark} />
      <T mute style={{ marginTop: 10 }}>{text}</T>
    </View>
  );
}
export function Empty({ text }) {
  return <T mute style={{ textAlign: 'center', paddingVertical: 24 }}>{text}</T>;
}
export function Sheet({ visible, onClose, title, children }) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
        <View style={s.sheet}>
          <Row wrap={false} style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <H size={20} style={{ flex: 1, marginBottom: 0 }}>{title}</H>
            <Btn small title="Close" onPress={onClose} />
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 30 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Line() {
  return <View style={{ height: 1, backgroundColor: C.line, marginVertical: 8 }} />;
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 14, marginBottom: 12 },
  btn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 16, minHeight: 46, justifyContent: 'center' },
  btnSm: { minHeight: 38, paddingHorizontal: 12 },
  label: { fontSize: 14, fontWeight: '600', color: C.ink, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: C.line, backgroundColor: C.soft, borderRadius: 8, paddingHorizontal: 12, minHeight: 46, fontSize: 16, color: C.ink },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, maxHeight: '92%' },
});
