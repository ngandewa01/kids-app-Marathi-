import { useContent } from '../../data/content/useContent';
import { useData } from '../../data/store';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { colors } from '../../ui/theme';
import { AppText } from '../../ui/typography/AppText';

/**
 * The parent's view of the lessons: whether they are ready, and, if not, a plain reason and a way
 * to try again. A child sees only a calm "could not be opened" (see the lesson screens). Shown
 * nothing for a language that has no lessons yet: the language card already says so.
 */
export function ContentStatusCard() {
  const { t } = useStrings();
  const status = useContent((s) => s.status);
  const code = useContent((s) => s.errorCode);
  if (status === 'unavailable') return null;

  return (
    <Card>
      <AppText variant="heading" bold accessibilityRole="header">
        {t('settings.lessonsTitle')}
      </AppText>
      {status === 'error' ? (
        <>
          <AppText accessibilityLiveRegion="polite">
            {t(`settings.lessonsError.${code ?? 'unknown'}`)}
          </AppText>
          <AppText color={colors.muted}>{t('settings.lessonsDetail', { code: code ?? 'unknown' })}</AppText>
          <Button
            label={t('common.retry')}
            onPress={() => void useContent.getState().init(useData.getState().language)}
          />
        </>
      ) : (
        <AppText color={colors.muted}>
          {status === 'ready' ? t('settings.lessonsReady') : t('settings.lessonsLoading')}
        </AppText>
      )}
    </Card>
  );
}
