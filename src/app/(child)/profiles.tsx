import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useData } from '../../data/store';
import { avatarColor } from '../../domain/profile';
import { useStrings } from '../../i18n';
import { Avatar } from '../../ui/components/Avatar';
import { Screen } from '../../ui/components/Screen';
import { Button } from '../../ui/components/Button';
import { colors, radius, space } from '../../ui/theme';
import { AppText } from '../../ui/typography/AppText';

/** Where a child picks who is playing. Nothing here needs a grown-up. */
export default function ChooseChild() {
  const router = useRouter();
  const { t } = useStrings();
  const profiles = useData((state) => state.profiles);
  const activeChildId = useData((state) => state.activeChildId);
  const chooseChild = useData((state) => state.chooseChild);

  const pick = async (id: string) => {
    await chooseChild(id);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen scroll>
      <AppText variant="title" bold>
        {t('shell.chooseChild')}
      </AppText>
      <View style={styles.grid}>
        {profiles.map((profile) => (
          <Pressable
            key={profile.id}
            accessibilityRole="button"
            accessibilityLabel={profile.nickname}
            accessibilityState={{ selected: profile.id === activeChildId }}
            onPress={() => void pick(profile.id)}
            style={styles.tile}
          >
            <Avatar
              color={avatarColor(profile.avatarId)}
              name={profile.nickname}
              size={88}
              selected={profile.id === activeChildId}
            />
            <AppText variant="heading" bold style={styles.name}>
              {profile.nickname}
            </AppText>
          </Pressable>
        ))}
      </View>
      <Button label={t('common.back')} variant="quiet" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    minWidth: 120,
    alignItems: 'center',
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  name: { textAlign: 'center' },
});
