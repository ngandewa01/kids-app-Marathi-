import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { findPack } from '../../content/packs';
import { SPIKES_ENABLED } from '../../dev/spikes/enabled';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { colors, space } from '../../ui/theme';
import { AppText } from '../../ui/typography/AppText';

/**
 * The shell the rest of the app grows from. For now it shows that the language layer works and
 * leads to the parent area. Lessons, the real Home screen and games arrive in later milestones.
 */
export default function ChildShell() {
  const router = useRouter();
  const { t, language, setLanguage, languages } = useStrings();
  const pack = findPack(language);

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

      <Card>
        <AppText variant="heading" bold>
          {t('language.title')}
        </AppText>
        <AppText color={colors.muted}>
          {t('language.current', { name: pack?.nativeName ?? language })}
        </AppText>
        <View style={styles.languages}>
          {languages.map((option) => (
            <Button
              key={option.tag}
              label={option.nativeName}
              variant={option.tag === language ? 'primary' : 'quiet'}
              style={styles.language}
              onPress={() => setLanguage(option.tag)}
            />
          ))}
        </View>
        {pack && !pack.hasContent ? (
          <AppText color={colors.muted}>{t('language.noContentYet')}</AppText>
        ) : null}
      </Card>

      <Card>
        <AppText>{t('shell.foundationNote')}</AppText>
      </Card>

      <Button label={t('shell.openParent')} variant="secondary" onPress={() => router.push('/parent')} />
      {SPIKES_ENABLED ? (
        <Button label="Developer tools" variant="quiet" onPress={() => router.push('/spikes')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs, paddingVertical: space.md },
  languages: { flexDirection: 'row', gap: space.sm },
  language: { flex: 1 },
});
