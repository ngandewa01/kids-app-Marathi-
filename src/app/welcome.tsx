import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { KidButton } from '../components/KidButton';
import { loadContent } from '../content/load';
import { SPIKES_ENABLED } from '../spikes/enabled';
import { colors, space } from '../theme';

export default function Welcome() {
  const router = useRouter();
  const content = loadContent('mr-IN');
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Text style={styles.emoji} accessibilityElementsHidden>🐘</Text>
        <Text style={styles.title}>{content.appName}</Text>
        <Text style={styles.subtitle}>{content.ui.welcome}</Text>
      </View>
      {SPIKES_ENABLED ? (
        <KidButton label="Developer: Milestone 0 checks" color={colors.muted} onPress={() => router.push('/spikes')} />
      ) : null}
      <KidButton label="सुरू करूया" onPress={() => router.push('/profile')} style={styles.cta} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: space.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  emoji: { fontSize: 96 },
  title: { fontSize: 32, fontWeight: '900', color: colors.brandDark, textAlign: 'center' },
  subtitle: { fontSize: 20, color: colors.muted, textAlign: 'center' },
  cta: { marginBottom: space.lg },
});
