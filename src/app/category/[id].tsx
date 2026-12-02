import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KidButton } from '../../components/KidButton';
import { Stars } from '../../components/Stars';
import { loadContent, findCategory } from '../../content/load';
import { useApp } from '../../state/store';
import { colors, radius, space } from '../../theme';

/** One topic: choose to learn it or to play a quiz on it. */
export default function Topic() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const content = loadContent('mr-IN');
  const category = findCategory(content, id);
  const stars = useApp((state) => (id ? state.bestStars[id] ?? 0 : 0));

  if (!category) {
    return (
      <SafeAreaView style={styles.screen}>
        <Text style={styles.heading}>{content.ui.back}</Text>
        <KidButton label={content.ui.home} onPress={() => router.replace('/home')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}>
        <Text style={styles.backText}>← {content.ui.back}</Text>
      </Pressable>
      <View style={styles.hero}>
        <Text style={styles.icon}>{category.icon}</Text>
        <Text style={styles.heading}>{category.title}</Text>
        <Stars count={stars} size={26} />
      </View>
      <KidButton label={`📖 ${content.ui.learn}`} onPress={() => router.push(`/learn/${category.id}`)} style={styles.mode} />
      <KidButton
        label={`🎯 ${content.ui.quiz}`}
        color={colors.accent}
        onPress={() => router.push(`/quiz/${category.id}`)}
        style={styles.mode}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: space.md, gap: space.md },
  back: { paddingVertical: space.sm },
  backText: { fontSize: 18, color: colors.muted, fontWeight: '700' },
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg, backgroundColor: colors.card, borderRadius: radius.card },
  icon: { fontSize: 72 },
  heading: { fontSize: 26, fontWeight: '900', color: colors.ink },
  mode: { minHeight: 80 },
});
