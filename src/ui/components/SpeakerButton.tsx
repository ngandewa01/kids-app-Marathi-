import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../typography/AppText';
import { colors, space, touch } from '../theme';

type Props = {
  /** Spoken to screen readers and shown beside the icon, for example "Hear it again". */
  label: string;
  /** `playing` shows the animated-free "sound is on" state; pressing again simply replays. */
  state?: 'idle' | 'playing';
  onPress: () => void;
  /** Show the label next to the icon (the label scales with the phone's text size; the icon does not). */
  showLabel?: boolean;
};

/**
 * The visible, replayable "hear it" control. Purely presentational: it knows nothing about audio. In A2 it is built and
 * tested but NOT placed on any lesson screen (A3 does that, and only for clips that are approved and playable).
 * At least 56 dp, always the same shape, no emoji: the speaker is drawn from simple shapes.
 */
export function SpeakerButton({ label, state = 'idle', onPress, showLabel = false }: Props) {
  const playing = state === 'playing';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: playing }}
      onPress={onPress}
      style={[styles.button, playing && styles.playing]}
    >
      <View style={styles.icon} importantForAccessibility="no-hide-descendants">
        <View style={[styles.body, { backgroundColor: playing ? colors.onBrand : colors.brand }]} />
        <View style={[styles.cone, { borderRightColor: playing ? colors.onBrand : colors.brand }]} />
        <View
          style={[styles.wave, styles.waveSmall, { borderColor: playing ? colors.onBrand : colors.brand }]}
        />
        <View
          style={[styles.wave, styles.waveLarge, { borderColor: playing ? colors.onBrand : colors.brand }]}
        />
      </View>
      {showLabel ? (
        // Never squeezed or cut: the whole label is shown (it wraps to a second line at the largest text size).
        <AppText bold color={playing ? colors.onBrand : colors.ink} style={styles.label}>
          {label}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const SIZE = touch.minTarget;

const styles = StyleSheet.create({
  button: {
    minWidth: SIZE,
    minHeight: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.brand,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    alignSelf: 'center',
  },
  playing: { backgroundColor: colors.brand },
  // A fixed-size drawing (it does not grow with the text size).
  icon: { width: 30, height: 26, flexDirection: 'row', alignItems: 'center' },
  body: { width: 7, height: 10 },
  cone: {
    width: 0,
    height: 0,
    borderTopWidth: 8,
    borderBottomWidth: 8,
    borderRightWidth: 9,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  wave: {
    position: 'absolute',
    borderRadius: 20,
    borderLeftWidth: 0,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderBottomWidth: 2,
  },
  waveSmall: { left: 15, width: 7, height: 12, top: 7 },
  waveLarge: { left: 19, width: 10, height: 20, top: 3 },
  label: { flexShrink: 0, textAlign: 'center' },
});
