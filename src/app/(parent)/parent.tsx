import { useRouter } from 'expo-router';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { AppText } from '../../ui/typography/AppText';

/**
 * The Sound entry appears only when at least one approved production clip exists (decision Q2): until then a switch
 * would control nothing. The audio code is loaded here, when this card draws, never when the app starts.
 */
function SoundEntry() {
  const router = useRouter();
  const { t } = useStrings();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { hasApprovedClips } = require('../../audio/productionCatalogue');
  if (!hasApprovedClips()) return null;
  return <Button label={t('parent.sound')} variant="secondary" onPress={() => router.push('/sound')} />;
}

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
      <SoundEntry />
      <Button label={t('parent.leave')} variant="quiet" onPress={() => router.replace('/')} />
    </Screen>
  );
}
