import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from '../../ui/theme';

export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {children}
    </View>
  );
}

export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

export const spikeStyles = StyleSheet.create({
  button: {
    backgroundColor: colors.brand,
    borderRadius: radius.button,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.md, gap: space.sm },
  title: { fontSize: 20, fontWeight: '900', color: colors.ink },
  note: { fontSize: 13, color: colors.muted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  label: { fontSize: 14, color: colors.muted, flex: 1 },
  value: { fontSize: 14, fontWeight: '700', color: colors.ink, flex: 2, textAlign: 'right' },
});
