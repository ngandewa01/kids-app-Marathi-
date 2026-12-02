import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { KidButton } from './KidButton';
import { colors, space } from '../theme';

/**
 * A simple gate for grown-ups: a sum with three answers. It keeps children out of the parent
 * area and out of any purchase or outside link. It is a check of intent, not a security lock.
 */
export function ParentGate({ onPass, onCancel }: { onPass: () => void; onCancel: () => void }) {
  const [a, b] = useMemo(() => [11 + Math.floor(Math.random() * 8), 11 + Math.floor(Math.random() * 8)], []);
  const answer = a + b;
  const choices = useMemo(() => shuffle([answer, answer + 3, answer - 2]), [answer]);
  const [wrong, setWrong] = useState(false);

  return (
    <View style={styles.box} accessibilityLabel="Grown-up check">
      <Text style={styles.question}>पालकांसाठी: {a} + {b} = ?</Text>
      <View style={styles.choices}>
        {choices.map((value) => (
          <KidButton
            key={value}
            label={String(value)}
            color={colors.accent}
            style={styles.choice}
            onPress={() => (value === answer ? onPass() : setWrong(true))}
          />
        ))}
      </View>
      {wrong ? <Text style={styles.wrong}>पुन्हा प्रयत्न करा</Text> : null}
      <KidButton label="मागे" color={colors.muted} onPress={onCancel} />
    </View>
  );
}

function shuffle(values: number[]): number[] {
  return [...values].sort(() => Math.random() - 0.5);
}

const styles = StyleSheet.create({
  box: { gap: space.md, padding: space.lg, backgroundColor: colors.card, borderRadius: 24 },
  question: { fontSize: 22, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  choices: { flexDirection: 'row', gap: space.sm },
  choice: { flex: 1 },
  wrong: { color: colors.bad, fontSize: 16, textAlign: 'center' },
});
