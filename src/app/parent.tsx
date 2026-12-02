import { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ParentGate } from '../components/ParentGate';
import { Stars } from '../components/Stars';
import { loadContent } from '../content/load';
import { useApp } from '../state/store';
import { colors, radius, space } from '../theme';

/** Parent area: behind a grown-up check. Progress, sound and voice, and a safe reset. */
export default function Parent() {
  const router = useRouter();
  const content = loadContent('mr-IN');
  const [unlocked, setUnlocked] = useState(false);
  const bestStars = useApp((state) => state.bestStars);
  const voiceOn = useApp((state) => state.voiceOn);
  const soundOn = useApp((state) => state.soundOn);
  const setSetting = useApp((state) => state.setSetting);
  const resetProgress = useApp((state) => state.resetProgress);

  if (!unlocked) {
    return (
      <SafeAreaView style={styles.screen}>
        <ParentGate onPass={() => setUnlocked(true)} onCancel={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>पालक विभाग</Text>

        {content.categories.map((category) => (
          <View key={category.id} style={styles.row}>
            <Text style={styles.name}>{category.title}</Text>
            <Stars count={bestStars[category.id] ?? 0} size={16} />
          </View>
        ))}

        <View style={styles.row}>
          <Text style={styles.name}>{content.ui.voice}</Text>
          <Switch value={voiceOn} onValueChange={(on) => setSetting('voiceOn', on)} />
        </View>
        <View style={styles.row}>
          <Text style={styles.name}>{content.ui.sound}</Text>
          <Switch value={soundOn} onValueChange={(on) => setSetting('soundOn', on)} />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityHint="Press and hold to reset all stars"
          onLongPress={() => void resetProgress()}
          delayLongPress={800}
          style={styles.reset}
        >
          <Text style={styles.resetText}>🔄 {content.ui.holdToReset}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.md, gap: space.sm },
  heading: { fontSize: 26, fontWeight: '900', color: colors.ink, marginBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, backgroundColor: colors.card, borderRadius: radius.button },
  name: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.ink },
  reset: { marginTop: space.lg, padding: space.lg, backgroundColor: '#FFEBEE', borderRadius: radius.card, alignItems: 'center' },
  resetText: { fontSize: 18, color: colors.bad, fontWeight: '700', textAlign: 'center' },
});
