import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { ParentGate } from '../../ui/components/ParentGate';
import { Screen } from '../../ui/components/Screen';
import { AppText } from '../../ui/typography/AppText';

/** The parent area. For now it is a placeholder behind the grown-up check; it is built in Milestone 2. */
export default function Parent() {
  const router = useRouter();
  const { t } = useStrings();
  const [unlocked, setUnlocked] = useState(false);

  return (
    <Screen>
      {unlocked ? (
        <Card>
          <AppText variant="title" bold>
            {t('parent.title')}
          </AppText>
          <AppText>{t('parent.placeholder')}</AppText>
          <Button label={t('common.back')} variant="quiet" onPress={() => router.back()} />
        </Card>
      ) : (
        <ParentGate onPass={() => setUnlocked(true)} onCancel={() => router.back()} />
      )}
    </Screen>
  );
}
