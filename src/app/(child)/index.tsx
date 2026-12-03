import { StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useData } from '../../data/store';
import { SPIKES_ENABLED } from '../../dev/spikes/enabled';
import { markShellShown } from '../../dev/spikes/startup';
import { startTiming } from '../../dev/timing';
import { avatarColor } from '../../domain/profile';
import { useStrings } from '../../i18n';
import { Avatar } from '../../ui/components/Avatar';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { colors, space } from '../../ui/theme';
import { AppText } from '../../ui/typography/AppText';

/**
 * The shell the rest of the app grows from. It greets the child who is playing, lets a child
 * pick who is playing, leads to the lessons, and to the parent area (behind the grown-up check).
 * The real Home screen and games arrive in later milestones.
 */
export default function ChildShell() {
  const router = useRouter();
  const { t } = useStrings();
  const profiles = useData((state) => state.profiles);
  const activeChildId = useData((state) => state.activeChildId);
  const active = profiles.find((profile) => profile.id === activeChildId);

  useEffect(() => {
    markShellShown(); // developer timing only; does nothing in a normal build
  }, []);

  return (
    <Screen scroll>
      <View style={styles.header}>
        <AppText variant="display" bold color={colors.brandDark}>
          {t('app.name')}
        </AppText>
        <AppText variant="heading" color={colors.muted}>
          {t('shell.subtitle')}
        </AppText>
      </View>

      {active ? (
        <Card style={styles.greeting}>
          <Avatar color={avatarColor(active.avatarId)} name={active.nickname} size={80} />
          <AppText variant="title" bold style={styles.hello}>
            {t('shell.hello', { name: active.nickname })}
          </AppText>
        </Card>
      ) : null}

      {profiles.length === 0 ? (
        <Card>
          <AppText>{t('shell.noProfiles')}</AppText>
        </Card>
      ) : (
        <Button
          label={active ? t('shell.switchChild') : t('shell.chooseChild')}
          variant={active ? 'quiet' : 'primary'}
          onPress={() => router.push('/profiles')}
        />
      )}

      <Button
        label={t('shell.learn')}
        onPress={() => {
          startTiming('learnToList');
          router.push('/lessons');
        }}
      />

      <Button label={t('shell.openParent')} variant="secondary" onPress={() => router.push('/parent')} />
      {SPIKES_ENABLED ? (
        <Button label="Developer tools" variant="quiet" onPress={() => router.push('/spikes')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs, paddingVertical: space.md },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hello: { flex: 1 },
});
