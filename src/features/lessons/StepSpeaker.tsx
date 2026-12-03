import { StyleSheet, View } from 'react-native';
import { useStrings } from '../../i18n';
import { SpeakerButton } from '../../ui/components/SpeakerButton';
import type { SpeakerProps } from './useLessonAudio';

/**
 * The one speaker button of a lesson step. It renders NOTHING (no space, no label, no error) unless the step's clips can
 * play, so a step without audio looks exactly as it always did.
 */
export function StepSpeaker({ speaker }: { speaker?: SpeakerProps }) {
  const { t } = useStrings();
  if (!speaker?.visible) return null;
  return (
    <View style={styles.row}>
      <SpeakerButton
        label={t('sound.hearAgain')}
        state={speaker.playing ? 'playing' : 'idle'}
        onPress={speaker.onPress}
        showLabel
      />
    </View>
  );
}

const styles = StyleSheet.create({ row: { alignItems: 'center', alignSelf: 'stretch' } });
