import { useRouter } from 'expo-router';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { AppText } from '../../ui/typography/AppText';

/** The parent area's home. It is shown only after the grown-up check in the layout. */
export default function Parent() {
  const router = useRouter();
  const { t } = useStrings();

  return (
    <Screen scroll>
      <Card>
        <AppText variant="title" bold>
          {t('parent.title')}
        </AppText>
      </Card>
      <Button label={t('parent.profiles')} onPress={() => router.push('/manage-profiles')} />
      <Button label={t('parent.settings')} variant="secondary" onPress={() => router.push('/settings')} />
      <Button label={t('parent.leave')} variant="quiet" onPress={() => router.replace('/')} />
    </Screen>
  );
}
