import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useStrings } from '../../i18n';
import { AppText } from '../typography/AppText';
import { colors, space } from '../theme';
import { Button } from './Button';
import { Card } from './Card';

type Props = {
  onPass: () => void;
  onCancel: () => void;
  /** Fixed numbers for tests. Normally random. */
  numbers?: [number, number];
};

function randomNumber() {
  return 11 + Math.floor(Math.random() * 8);
}

function shuffled(values: number[]): number[] {
  return [...values].sort(() => Math.random() - 0.5);
}

/**
 * A check for grown-ups: a sum with three answers. It keeps children out of the parent area, and
 * later out of purchases and outside links. It checks intent; it is not a security lock.
 */
export function ParentGate({ onPass, onCancel, numbers }: Props) {
  const { t } = useStrings();
  const [a, b] = useMemo<[number, number]>(() => numbers ?? [randomNumber(), randomNumber()], [numbers]);
  const answer = a + b;
  const choices = useMemo(() => shuffled([answer, answer + 3, answer - 2]), [answer]);
  const [wrong, setWrong] = useState(false);

  return (
    <Card>
      <AppText variant="heading" bold>
        {t('parentGate.title')}
      </AppText>
      <AppText variant="title" bold style={styles.question}>
        {t('parentGate.question', { a, b })}
      </AppText>
      <View style={styles.choices}>
        {choices.map((value) => (
          <Button
            key={value}
            label={String(value)}
            variant="secondary"
            style={styles.choice}
            onPress={() => (value === answer ? onPass() : setWrong(true))}
          />
        ))}
      </View>
      {wrong ? <AppText color={colors.danger}>{t('parentGate.wrong')}</AppText> : null}
      <Button label={t('common.back')} variant="quiet" onPress={onCancel} />
    </Card>
  );
}

const styles = StyleSheet.create({
  question: { textAlign: 'center', paddingVertical: space.sm },
  choices: { flexDirection: 'row', gap: space.sm },
  choice: { flex: 1 },
});
