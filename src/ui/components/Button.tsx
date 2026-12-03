import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { AppText } from '../typography/AppText';
import { colors, radius, space, touch } from '../theme';

type Variant = 'primary' | 'secondary' | 'quiet';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

const background: Record<Variant, string> = {
  primary: colors.brand,
  secondary: colors.accent,
  quiet: colors.surface,
};

/** A large, springy button. It shrinks slightly while pressed, so a tap feels real. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  style,
  accessibilityHint,
}: Props) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[animated, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPressIn={() => {
          scale.set(withSpring(0.95, { damping: 12 }));
        }}
        onPressOut={() => {
          scale.set(withSpring(1, { damping: 8 }));
        }}
        onPress={onPress}
        style={[styles.button, { backgroundColor: background[variant] }, disabled && styles.disabled]}
      >
        <AppText
          variant="heading"
          bold
          color={variant === 'quiet' ? colors.ink : colors.onBrand}
          style={styles.label}
        >
          {label}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touch.minTarget,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  disabled: { opacity: 0.5 },
  // The label's box is as wide as the button, not measured from its text, so a label can never be
  // clipped to part of its text by a stale measurement.
  label: { textAlign: 'center', alignSelf: 'stretch' },
});
