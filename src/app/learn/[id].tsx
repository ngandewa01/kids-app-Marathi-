import { useRef } from 'react';
import { Dimensions, FlatList, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LetterCard } from '../../components/LetterCard';
import { findCategory, loadContent } from '../../content/load';
import type { Item } from '../../content/schema';
import { speechParts } from '../../engine/speech';
import { speakParts } from '../../audio/speak';
import { useApp } from '../../state/store';
import { colors, space } from '../../theme';

const { width } = Dimensions.get('window');

/** Learn one topic by swiping through its cards. Tapping a card says it aloud. */
export default function Learn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const content = loadContent('mr-IN');
  const category = findCategory(content, id);
  const voiceOn = useApp((state) => state.voiceOn);
  const listRef = useRef<FlatList<Item>>(null);

  if (!category) {
    return (
      <SafeAreaView style={styles.screen}>
        <Pressable onPress={() => router.replace('/home')}>
          <Text style={styles.back}>← {content.ui.home}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Pressable accessibilityRole="button" onPress={() => router.back()}>
        <Text style={styles.back}>← {content.ui.back}</Text>
      </Pressable>
      <Text style={styles.title}>{category.title}</Text>
      <FlatList
        ref={listRef}
        data={category.items}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        renderItem={({ item }) => (
          <View style={{ width, padding: space.md, flex: 1 }}>
            <LetterCard
              item={item}
              listenLabel={content.ui.listen}
              onPress={() => speakParts(speechParts(item), content.language, voiceOn)}
            />
          </View>
        )}
      />
      <Text style={styles.hint}>{content.ui.listen}: 👆</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: space.md, gap: space.sm },
  back: { fontSize: 18, color: colors.muted, fontWeight: '700', paddingVertical: space.sm },
  title: { fontSize: 26, fontWeight: '900', color: colors.ink },
  hint: { textAlign: 'center', fontSize: 16, color: colors.muted, paddingBottom: space.md },
});
