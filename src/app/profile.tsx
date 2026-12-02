import { useState } from 'react';
import { SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { KidButton } from '../components/KidButton';
import { useApp } from '../state/store';
import { colors, radius, space } from '../theme';

const AGES = [2, 3, 4, 5, 6, 7, 8];

/** Child profile: a first name and an age. No account, no email, nothing sent anywhere. */
export default function Profile() {
  const router = useRouter();
  const saveProfile = useApp((state) => state.saveProfile);
  const [name, setName] = useState('');
  const [age, setAge] = useState<number | null>(null);
  const canStart = name.trim().length > 0 && age !== null;

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.heading}>तुमचं नाव?</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="नाव लिहा"
        accessibilityLabel="Child's first name"
        style={styles.input}
        maxLength={20}
      />
      <Text style={styles.heading}>वय किती?</Text>
      <View style={styles.ages}>
        {AGES.map((value) => (
          <KidButton
            key={value}
            label={String(value)}
            color={age === value ? colors.accent : colors.brand}
            onPress={() => setAge(value)}
            style={styles.age}
            accessibilityHint={`Age ${value}`}
          />
        ))}
      </View>
      <KidButton
        label="चला, शिकूया!"
        color={canStart ? colors.good : colors.muted}
        onPress={async () => {
          if (!canStart || age === null) return;
          await saveProfile({ name: name.trim(), age });
          router.replace('/home');
        }}
        style={styles.cta}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: space.lg, gap: space.md },
  heading: { fontSize: 22, fontWeight: '800', color: colors.ink },
  input: {
    fontSize: 22,
    backgroundColor: colors.card,
    borderRadius: radius.button,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    minHeight: 56,
  },
  ages: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  age: { width: 64, minHeight: 56 },
  cta: { marginTop: 'auto' },
});
