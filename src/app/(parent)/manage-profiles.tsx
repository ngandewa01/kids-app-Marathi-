import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useData } from '../../data/store';
import { MAX_PROFILES, avatarColor, canAddProfile, currentAgeMonths, wholeYears } from '../../domain/profile';
import { useStrings } from '../../i18n';
import { Avatar } from '../../ui/components/Avatar';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { colors, space } from '../../ui/theme';
import { AppText } from '../../ui/typography/AppText';

/** Parent area: the list of child profiles, with add and edit. */
export default function ManageProfiles() {
  const router = useRouter();
  const { t } = useStrings();
  const profiles = useData((state) => state.profiles);
  const activeChildId = useData((state) => state.activeChildId);
  const canAdd = canAddProfile(profiles.length);

  return (
    <Screen scroll>
      <AppText variant="title" bold>
        {t('profiles.title')}
      </AppText>

      {profiles.length === 0 ? <AppText color={colors.muted}>{t('profiles.empty')}</AppText> : null}

      {profiles.map((profile) => {
        const years = wholeYears(
          currentAgeMonths(profile.ageMonths, new Date(profile.ageRecordedAt), new Date()),
        );
        return (
          <Card key={profile.id} style={styles.row}>
            <Avatar color={avatarColor(profile.avatarId)} name={profile.nickname} />
            <View style={styles.text}>
              <AppText variant="heading" bold>
                {profile.nickname}
              </AppText>
              <AppText color={colors.muted}>
                {t('profiles.ageYears', { count: years })}
                {profile.id === activeChildId ? ` · ${t('profiles.selected')}` : ''}
              </AppText>
            </View>
            <Button
              label={t('profiles.edit')}
              variant="quiet"
              accessibilityHint={profile.nickname}
              onPress={() => router.push({ pathname: '/profile-edit', params: { id: profile.id } })}
            />
          </Card>
        );
      })}

      <Button label={t('profiles.add')} disabled={!canAdd} onPress={() => router.push('/profile-edit')} />
      {!canAdd ? <AppText color={colors.muted}>{t('profiles.limit', { max: MAX_PROFILES })}</AppText> : null}
      <Button label={t('common.back')} variant="quiet" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1 },
});
