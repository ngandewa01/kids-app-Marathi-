import { useEffect } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useContent } from '../../data/content/useContent';
import { useData } from '../../data/store';
import { endTimingAfterPaint, startTiming } from '../../dev/timing';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { ItemVisual } from '../../ui/components/ItemVisual';
import { Screen } from '../../ui/components/Screen';
import { Stars } from '../../ui/components/Stars';
import { EmptyState } from '../../ui/states/EmptyState';
import { ErrorState } from '../../ui/states/ErrorState';
import { LoadingState } from '../../ui/states/LoadingState';
import { AppText } from '../../ui/typography/AppText';
import { radius, space, touch } from '../../ui/theme';

/** From this text-size setting up, a lesson card stacks vertically. */
export const STACK_AT_FONT_SCALE = 1.5;

/**
 * The lessons a child can open, by topic. Only AVAILABLE lessons are listed: a lesson whose
 * artwork is not ready is hidden completely, never shown locked or marked. Every listed lesson is
 * open, in any order.
 */
export function LessonListScreen() {
  const router = useRouter();
  const { t } = useStrings();
  const status = useContent((s) => s.status);
  const curriculum = useContent((s) => s.curriculum);
  const availability = useContent((s) => s.availability);
  const profiles = useData((s) => s.profiles);
  const activeChildId = useData((s) => s.activeChildId);
  const progress = useData((s) => s.progress);

  const listShown = status === 'ready' && curriculum !== null;
  useEffect(() => {
    if (listShown) endTimingAfterPaint('learnToList'); // developer timing only
  }, [listShown]);

  // At large text sizes a lesson card stacks its pictures above its title, so the title keeps its width.
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= STACK_AT_FONT_SCALE;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const backButton = <Button label={t('common.back')} variant="quiet" onPress={back} />;

  if (status === 'idle' || status === 'loading') return <LoadingState label={t('common.loading')} />;

  if (status === 'unavailable') {
    return (
      <Screen>
        <EmptyState title={t('language.noContentYet')} />
        {backButton}
      </Screen>
    );
  }
  if (status === 'error' || !curriculum) {
    return (
      <Screen>
        <ErrorState
          title={t('lessons.errorTitle')}
          message={t('lessons.errorMessage')}
          onAction={() => void useContent.getState().init(useData.getState().language)}
        />
        {backButton}
      </Screen>
    );
  }
  if (profiles.length === 0) {
    return (
      <Screen>
        <Card>
          <AppText>{t('shell.noProfiles')}</AppText>
        </Card>
        {backButton}
      </Screen>
    );
  }
  if (!activeChildId) {
    return (
      <Screen>
        <EmptyState
          title={t('lessons.choosePlayer')}
          actionLabel={t('shell.chooseChild')}
          onAction={() => router.push('/profiles')}
        />
        {backButton}
      </Screen>
    );
  }

  const items = new Map(curriculum.items.map((item) => [item.id, item]));
  const groups = curriculum.categories
    .map((category) => ({
      category,
      lessons: curriculum.lessons.filter(
        (l) => l.categoryId === category.id && availability.get(l.id)?.available,
      ),
    }))
    .filter((group) => group.lessons.length > 0);

  return (
    <Screen scroll>
      <AppText variant="title" bold>
        {t('lessons.title')}
      </AppText>
      {groups.length === 0 ? (
        <Card>
          <AppText>{t('lessons.none')}</AppText>
        </Card>
      ) : null}
      {groups.map(({ category, lessons }) => (
        <View key={category.id} style={styles.group}>
          <AppText variant="heading" bold accessibilityRole="header">
            {category.title}
          </AppText>
          {lessons.map((lesson) => {
            const stars = progress[lesson.id]?.bestStars ?? 0;
            return (
              <Pressable
                key={lesson.id}
                testID={`lesson-${lesson.id}`}
                accessibilityRole="button"
                accessibilityLabel={
                  stars > 0 ? `${lesson.title}, ${t('a11y.stars', { count: stars })}` : lesson.title
                }
                onPress={() => {
                  startTiming('lessonOpen');
                  router.push(`/lessons/${lesson.id}`);
                }}
                style={[styles.lesson, stacked && styles.lessonStacked]}
              >
                <View style={styles.preview}>
                  {lesson.itemIds.slice(0, 3).map((id) => (
                    <ItemVisual key={id} visual={items.get(id)!.visual} size={44} />
                  ))}
                </View>
                <View style={[styles.titleBox, stacked && styles.titleBoxStacked]}>
                  <AppText variant="heading" bold>
                    {lesson.title}
                  </AppText>
                  {stars > 0 ? <Stars count={stars} size={22} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      {backButton}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  lesson: {
    minHeight: touch.minTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.card,
    backgroundColor: '#FFFFFF',
  },
  lessonStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  preview: { flexDirection: 'row', gap: space.xs },
  titleBox: { flex: 1, gap: space.xs },
  titleBoxStacked: { flex: 0, alignSelf: 'stretch' },
});
