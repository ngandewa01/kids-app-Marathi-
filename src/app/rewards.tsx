import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { KidButton } from '../components/KidButton';
import { Stars } from '../components/Stars';
import { loadContent } from '../content/load';
import { BADGE_ICON, badgeFor, maxStars, totalStars } from '../engine/progress';
import { useApp } from '../state/store';
import { colors, radius, space } from '../theme';

/** Rewards: the badge earned so far, and the stars on every topic. */
export default function Rewards() {
  const router = useRouter();
  const content = loadContent('mr-IN');
  const bestStars = useApp((state) => state.bestStars);
  const total = totalStars(bestStars);
  const max = maxStars(content.categories.length);
  const badge = badgeFor(bestStars, content.categories.length);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.badgeBox}>
          <Text style={styles.badge}>{BADGE_ICON[badge]}</Text>
          <Text style={styles.total}>⭐ {total} / {max}</Text>
        </View>
        {content.categories.map((category) => (
          <View key={category.id} style={styles.row}>
            <Text style={styles.icon}>{category.icon}</Text>
            <Text style={styles.name}>{category.title}</Text>
            <Stars count={bestStars[category.id] ?? 0} size={18} />
          </View>
        ))}
        <KidButton label={content.ui.back} color={colors.accent} onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.md, gap: space.sm },
  badgeBox: { alignItems: 'center', padding: space.lg, backgroundColor: colors.card, borderRadius: radius.card, gap: space.xs },
  badge: { fontSize: 72 },
  total: { fontSize: 24, fontWeight: '900', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, backgroundColor: colors.card, borderRadius: radius.button },
  icon: { fontSize: 28 },
  name: { flex: 1, fontSize: 20, fontWeight: '800', color: colors.ink },
});
