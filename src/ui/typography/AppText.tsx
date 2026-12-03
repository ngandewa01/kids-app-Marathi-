import { Text, type TextProps } from 'react-native';
import { MAX_FONT_SCALE, colors, typography, type TypographyVariant } from '../theme';
import { fontFamilies } from './fonts';

type Props = TextProps & {
  variant?: TypographyVariant;
  bold?: boolean;
  color?: string;
};

/**
 * The app's text. Uses the bundled Devanagari font and the type scale, and lets the phone's
 * text-size setting enlarge it up to the largest the phone offers (200%). Containers grow with it.
 */
export function AppText({ variant = 'body', bold = false, color = colors.ink, style, ...rest }: Props) {
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[
        typography[variant],
        { color, fontFamily: bold ? fontFamilies.bold : fontFamilies.regular },
        style,
      ]}
    />
  );
}
