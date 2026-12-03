import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ProfileError, type ProfileInput } from '../../data/repositories/profiles';
import { useData } from '../../data/store';
import {
  AGE_CHOICES_YEARS,
  AVATARS,
  NICKNAME_MAX_LENGTH,
  avatarColor,
  currentAgeMonths,
  normalizeNickname,
  wholeYears,
  yearsToMonths,
} from '../../domain/profile';
import { useStrings, type StringKey } from '../../i18n';
import { Avatar } from '../../ui/components/Avatar';
import { Button } from '../../ui/components/Button';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { EmptyState } from '../../ui/states/EmptyState';
import { MAX_FONT_SCALE, colors, radius, space, touch } from '../../ui/theme';
import { fontFamilies } from '../../ui/typography/fonts';
import { AppText } from '../../ui/typography/AppText';

const ERROR_TEXT: Record<string, StringKey> = {
  'invalid-nickname': 'profiles.errorNickname',
  'duplicate-nickname': 'profiles.errorDuplicate',
  'limit-reached': 'profiles.errorLimit',
};

/** Parent area: add a child, or change or delete one. Keeps only a nickname, an age and an avatar. */
export default function ProfileEdit() {
  const router = useRouter();
  const { t } = useStrings();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useData((state) => state.profiles.find((p) => p.id === id));
  const { addProfile, editProfile, removeProfile } = useData.getState();

  const editing = Boolean(id);
  const initialYears = existing
    ? wholeYears(currentAgeMonths(existing.ageMonths, new Date(existing.ageRecordedAt), new Date()))
    : 4;

  const [nickname, setNickname] = useState(existing?.nickname ?? '');
  const [years, setYears] = useState(initialYears);
  const [avatarId, setAvatarId] = useState<string>(existing?.avatarId ?? AVATARS[0].id);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  if (editing && !existing) {
    return (
      <EmptyState
        title={t('states.emptyTitle')}
        actionLabel={t('common.back')}
        onAction={() => router.back()}
      />
    );
  }

  const fail = (caught: unknown) => {
    const key = caught instanceof ProfileError ? ERROR_TEXT[caught.code] : undefined;
    setError(key ? t(key, { max: NICKNAME_MAX_LENGTH }) : t('profiles.errorSave'));
  };

  const save = async () => {
    if (busy) return;
    if (!normalizeNickname(nickname).ok) {
      setError(t('profiles.errorNickname', { max: NICKNAME_MAX_LENGTH }));
      return;
    }
    setBusy(true);
    setError(null);
    // Keep the stored age (and its date) when the parent has not changed the year shown.
    const ageMonths = existing && years === initialYears ? existing.ageMonths : yearsToMonths(years);
    const input: ProfileInput = { nickname, ageMonths, avatarId };
    try {
      if (existing) await editProfile(existing.id, input);
      else await addProfile(input);
      router.back();
    } catch (caught) {
      fail(caught);
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy || !existing) return;
    setBusy(true);
    try {
      await removeProfile(existing.id);
      router.back();
    } catch (caught) {
      fail(caught);
      setBusy(false);
    }
  };

  return (
    <Screen scroll>
      <AppText variant="title" bold>
        {editing ? t('profiles.editTitle') : t('profiles.newTitle')}
      </AppText>

      <Card>
        <AppText variant="heading" bold>
          {t('profiles.nickname')}
        </AppText>
        <TextInput
          value={nickname}
          onChangeText={setNickname}
          accessibilityLabel={t('profiles.nickname')}
          placeholder={t('profiles.nickname')}
          placeholderTextColor={colors.muted}
          maxLength={NICKNAME_MAX_LENGTH * 2}
          autoCorrect={false}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={styles.input}
        />
        <AppText variant="caption" color={colors.muted}>
          {t('profiles.nicknameHint')}
        </AppText>
      </Card>

      <Card>
        <AppText variant="heading" bold>
          {t('profiles.age')}
        </AppText>
        <View style={styles.choices}>
          {AGE_CHOICES_YEARS.map((value) => (
            <Button
              key={value}
              label={String(value)}
              variant={value === years ? 'primary' : 'quiet'}
              style={styles.age}
              onPress={() => setYears(value)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <AppText variant="heading" bold>
          {t('profiles.avatar')}
        </AppText>
        <View style={styles.choices}>
          {AVATARS.map((avatar) => (
            <Button
              key={avatar.id}
              label={t(`avatars.${avatar.id}` as StringKey)}
              variant={avatar.id === avatarId ? 'primary' : 'quiet'}
              style={styles.avatar}
              onPress={() => setAvatarId(avatar.id)}
            />
          ))}
        </View>
        <View style={styles.preview}>
          <Avatar color={avatarColor(avatarId)} name={nickname || '?'} size={72} selected />
        </View>
      </Card>

      {error ? (
        <AppText color={colors.danger} accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}

      <Button label={t('common.save')} disabled={busy} onPress={save} />
      <Button label={t('common.cancel')} variant="quiet" onPress={() => router.back()} />

      {existing ? (
        confirmingDelete ? (
          <Card>
            <AppText variant="heading" bold>
              {t('profiles.deleteTitle')}
            </AppText>
            <AppText>{t('profiles.deleteWarning', { name: existing.nickname })}</AppText>
            <Button label={t('profiles.confirmDelete')} disabled={busy} onPress={remove} />
            <Button label={t('common.cancel')} variant="quiet" onPress={() => setConfirmingDelete(false)} />
          </Card>
        ) : (
          <Button label={t('common.delete')} variant="quiet" onPress={() => setConfirmingDelete(true)} />
        )
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: touch.minTarget,
    borderWidth: 2,
    borderColor: colors.muted,
    borderRadius: radius.button,
    paddingHorizontal: space.md,
    fontSize: 20,
    fontFamily: fontFamilies.regular,
    color: colors.ink,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  age: { minWidth: 56 },
  avatar: { minWidth: 96 },
  preview: { alignItems: 'center', paddingTop: space.sm },
});
