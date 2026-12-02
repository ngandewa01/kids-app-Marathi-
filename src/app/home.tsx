import { FlatList, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { loadContent } from '../content/load';
import { BADGE_ICON, badgeFor } from '../engine/progress';
import { useApp } from '../state/store';
import { KidButton } from '../components/KidButton';
import { Stars } from '../components/Stars';
import { colors, paletteFor, radius, space } from '../theme';
import type { Category } from '../content/schema';
import { LinearGradient } from 'expo-linear-gradient';

/** Home: a greeting, a continue card, and the topics as big tiles. */
export default function Home() {
  const router = useRouter();
  const content = loadContent('mr-IN');
  const profile = useApp((state) => state.profile);
  const bestStars = useApp((state) => state.bestStars);
  const total = Object.values(bestStars).reduce((sum, v) => sum + v, 0);
  const badge = BADGE_ICON[badgeFor(bestStars, content.categories.length)];
  const next = content.categories.find((c) => (bestStars[c.id] ?? 0) < 3) ?? content.categories[0];

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>नमस्कार, {profile?.name ?? 'मित्रा'}!</Text>
          <Text style={styles.appName}>{content.appName}</Text>
        </View>
        <View style={styles.pill} accessibilityLabel={`${total} stars`}>
          <Text style={styles.pillText}>{badge} ⭐ {total}</Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/category/${next.id}`)}
        style={styles.continueCard}
      >
        <Text style={styles.continueIcon}>{next.icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.continueLabel}>आजचे शिक्षण पुढे चालू आहे</Text>
          <Text style={styles.continueTitle}>{next.title}</Text>
          <Stars count={bestStars[next.id] ?? 0} size={16} />
        </View>
        <Text style={styles.continueGo}>▶</Text>
      </Pressable>

      <FlatList<Category>
        data={content.categories}
        keyExtractor={(category) => category.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.grid}
        renderItem={({ item, index }) => {
          const [top, bottom] = paletteFor(index);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => router.push(`/category/${item.id}`)}
              style={styles.tileWrap}
            >
              <LinearGradient colors={[top, bottom]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tile}>
                <Text style={styles.tileIcon}>{item.icon}</Text>
                <Text style={styles.tileTitle}>{item.title}</Text>
                <Stars count={bestStars[item.id] ?? 0} size={16} />
              </LinearGradient>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <KidButton
            label="पालक विभाग"
            color={colors.accent}
            onPress={() => router.push('/parent')}
            style={styles.parent}
            accessibilityHint="For grown-ups. Opens after a short check."
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: space.md, gap: space.sm },
  hello: { fontSize: 18, color: colors.muted },
  appName: { fontSize: 24, fontWeight: '900', color: colors.brandDark },
  pill: { backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: space.xs },
  pillText: { fontSize: 18, fontWeight: '800', color: colors.ink },
  continueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginHorizontal: space.md,
    marginBottom: space.md,
    padding: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.card,
  },
  continueIcon: { fontSize: 40 },
  continueLabel: { fontSize: 14, color: colors.muted },
  continueTitle: { fontSize: 22, fontWeight: '800', color: colors.ink },
  continueGo: { fontSize: 28, color: colors.brand },
  grid: { padding: space.md, gap: space.md },
  row: { gap: space.md },
  tileWrap: { flex: 1 },
  tile: { minHeight: 150, borderRadius: radius.card, alignItems: 'center', justifyContent: 'center', padding: space.md, gap: space.xs },
  tileIcon: { fontSize: 48 },
  tileTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  parent: { marginTop: space.lg },
});
