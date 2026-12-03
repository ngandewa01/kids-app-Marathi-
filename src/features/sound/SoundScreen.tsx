import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { hasProductionEffects } from '../../audio/productionCatalogue';
import type { SoundSettingName } from '../../audio/settings';
import { useData } from '../../data/store';
import { avatarColor } from '../../domain/profile';
import { useStrings, type StringKey } from '../../i18n';
import { Avatar } from '../../ui/components/Avatar';
import { Card } from '../../ui/components/Card';
import { Screen } from '../../ui/components/Screen';
import { colors, space, touch } from '../../ui/theme';
import { AppText } from '../../ui/typography/AppText';
import { useSoundSettings } from './useSoundSettings';

type Row = { name: SoundSettingName; label: StringKey; help: StringKey };

const ROWS: readonly Row[] = [
  { name: 'enabled', label: 'sound.enabled', help: 'sound.enabledHelp' },
  { name: 'narration', label: 'sound.narration', help: 'sound.narrationHelp' },
  { name: 'characters', label: 'sound.characters', help: 'sound.charactersHelp' },
  { name: 'effects', label: 'sound.effects', help: 'sound.effectsHelp' },
  { name: 'autoNarrate', label: 'sound.autoNarrate', help: 'sound.autoNarrateHelp' },
];

/**
 * The parent's Sound screen: one child at a time (chips at the top), five switches, effects hidden while no production
 * effects exist (D6). No volume control (D8): the phone's own buttons are used. It sits inside the parent area, behind the
 * grown-up check, and its entry is shown only once an approved clip exists (Q2). It plays nothing itself.
 */
export function SoundScreen() {
  const { t } = useStrings();
  const profiles = useData((s) => s.profiles);
  const activeChildId = useData((s) => s.activeChildId);
  const [chosen, setChosen] = useState<string | null>(null);
  // The chosen child, or the active one, or the first: derived, so a deleted child is replaced without an effect.
  const childId = profiles.some((p) => p.id === chosen)
    ? chosen
    : profiles.some((p) => p.id === activeChildId)
      ? activeChildId
      : (profiles[0]?.id ?? null);
  const { settings, status, saveFailed, change } = useSoundSettings(childId);
  const showEffects = hasProductionEffects();

  const rows = ROWS.filter((row) => showEffects || row.name !== 'effects');
  const autoNarrateAvailable = settings.enabled && settings.narration;

  return (
    <Screen scroll>
      <AppText variant="title" bold>
        {t('sound.title')}
      </AppText>

      {profiles.length === 0 ? (
        <AppText color={colors.muted}>{t('sound.noChildren')}</AppText>
      ) : (
        <>
          <AppText variant="heading" bold>
            {t('sound.chooseChild')}
          </AppText>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {profiles.map((profile) => {
              const selected = profile.id === childId;
              return (
                <Pressable
                  key={profile.id}
                  accessibilityRole="radio"
                  accessibilityLabel={profile.nickname}
                  accessibilityState={{ selected }}
                  onPress={() => setChosen(profile.id)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Avatar
                    color={avatarColor(profile.avatarId)}
                    name={profile.nickname}
                    size={36}
                    selected={selected}
                  />
                  <AppText bold color={selected ? colors.onBrand : colors.ink}>
                    {profile.nickname}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <Card>
            {rows.map((row) => {
              const disabled = row.name === 'autoNarrate' && !autoNarrateAvailable;
              const value = settings[row.name];
              return (
                <View key={row.name} style={styles.row}>
                  <View style={styles.text}>
                    <AppText variant="heading" bold>
                      {t(row.label)}
                    </AppText>
                    <AppText color={colors.muted}>
                      {disabled ? t('sound.autoNarrateNeeds') : t(row.help)}
                    </AppText>
                  </View>
                  <Switch
                    accessibilityLabel={t(row.label)}
                    accessibilityState={{ checked: value, disabled }}
                    disabled={disabled || status === 'loading'}
                    value={value}
                    onValueChange={(next) => void change(row.name, next)}
                    trackColor={{ false: colors.muted, true: colors.accent }}
                    thumbColor={colors.surface}
                    style={styles.switch}
                  />
                </View>
              );
            })}
          </Card>

          {saveFailed ? (
            <AppText color={colors.danger} accessibilityLiveRegion="polite">
              {t('sound.saveFailed')}
            </AppText>
          ) : null}
          <AppText color={colors.muted}>{t('sound.volumeNote')}</AppText>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: touch.minTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  chipSelected: { backgroundColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touch.minTarget },
  text: { flex: 1, gap: 2 },
  switch: { minWidth: touch.minTarget, minHeight: touch.minTarget },
});
