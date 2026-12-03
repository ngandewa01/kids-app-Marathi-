import { StyleSheet, View } from 'react-native';
import { AppText } from '../typography/AppText';
import { colors } from '../theme';

type Props = {
  /** Background colour of the avatar. */
  color: string;
  /** The first letter of this text is drawn on the avatar. */
  name: string;
  size?: number;
  selected?: boolean;
};

/** A round placeholder avatar: a colour with the child's first letter. Approved artwork replaces it later. */
export function Avatar({ color, name, size = 64, selected = false }: Props) {
  const letter = Array.from(name.trim())[0] ?? '';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        selected && styles.selected,
      ]}
    >
      <AppText
        bold
        allowFontScaling={false}
        color={colors.onBrand}
        style={{ fontSize: size * 0.45, lineHeight: size * 0.7 }}
      >
        {letter}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent' },
  selected: { borderColor: colors.ink },
});
