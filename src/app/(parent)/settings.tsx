import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LANGUAGE_PACKS, findPack } from '../../content/packs';
import { useData } from '../../data/store';
import { useStrings } from '../../i18n';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { colors, space } from '../../ui/theme';
import { AppText } from '../../ui/typography/AppText';

/** Parent area: settings that apply to the whole family. For now, the app language. */
export default function Settings() {
  const router = useRouter();
  const { t, language } = useStrings();
  const changeLanguage = useData((state) => state.changeLanguage);
  const pack = findPack(language);

  return (
    <Screen scroll>
      <AppText variant="title" bold>
        {t('settings.title')}
      </AppText>

      <Card>
        <AppText variant="heading" bold>
          {t('language.title')}
        </AppText>
        <AppText color={colors.muted}>
          {t('language.current', { name: pack?.nativeName ?? language })}
        </AppText>
        <View style={styles.languages}>
          {LANGUAGE_PACKS.map((option) => (
            <Button
              key={option.tag}
              label={option.nativeName}
              variant={option.tag === language ? 'primary' : 'quiet'}
              style={styles.language}
              onPress={() => void changeLanguage(option.tag)}
            />
          ))}
        </View>
        {pack && !pack.hasContent ? (
          <AppText color={colors.muted}>{t('language.noContentYet')}</AppText>
        ) : null}
      </Card>

      <Card>
        <AppText color={colors.muted}>{t('settings.storage')}</AppText>
      </Card>

      <Button label={t('common.back')} variant="quiet" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  languages: { flexDirection: 'row', gap: space.sm },
  language: { flex: 1 },
});
